/*
 * DES - Tipos de Ocorrência no servidor (DP bloco 08c, 08/12/2026). A tela continua a mesma; o catálogo (tipo + grupo + categoria +
 * subcategoria + nível + documento + revisões) e a escada por reincidência moram em /api/dp/ocorrencias-catalogo (contrato em
 * servidor/shared/src/dp/ocorrencias.ts). Aqui: a conversão entre o formato da tela (o mesmo que o lançamento e a matriz leem) e o da
 * API, a cópia em memória que as telas leem na hora, e a transferência única do que ficou no aparelho (cicluz-ocorrencias-catalogo-v1),
 * que só o administrador faz. As regras disciplinares antigas (contagem de advertências/suspensões, dias permitidos) deram lugar à
 * escada da especificação: o original inteiro fica numa cópia de segurança deste navegador, nada some.
 */
(function () {
  'use strict';
  const CHAVE_LOCAL = 'cicluz-ocorrencias-catalogo-v1';
  const CHAVE_RESERVA = 'cicluz-ocorrencias-catalogo-v1-copia-de-seguranca';
  const SEM_CONEXAO = 'Sem conexão com o servidor. Nada foi gravado.';
  const FALHOU = 'Não foi possível gravar no servidor. Confira a internet e tente de novo.';
  const MENSAGEM = {
    CATALOGO_VERSAO: 'Alguém alterou este cadastro agora. A lista foi atualizada: abra de novo e refaça a alteração.',
    CATALOGO_REPETIDO: 'Já existe um cadastro ativo deste tipo para esta categoria e subcategoria. Edite o existente.',
  };
  const R = () => window.CicluzOcorrenciasRegras;
  const K = () => window.CicluzOcorrenciasCatalogo;

  async function pedir(metodo, caminho, corpo) {
    try {
      const r = await fetch('/api/dp/ocorrencias-catalogo' + caminho, { method: metodo, credentials: 'same-origin', headers: { 'content-type': 'application/json' }, ...(corpo ? { body: JSON.stringify(corpo) } : {}) });
      let j = null; try { j = await r.json(); } catch (e) { /* resposta sem corpo */ }
      if (r.ok) return { ok: true, data: j && j.data };
      const codigo = (j && j.code) || '';
      const campos = codigo === 'VALIDATION_ERROR' && Array.isArray(j.details) ? j.details.map((d) => d.mensagem).filter(Boolean).join(' ') : '';
      return { ok: false, status: r.status, codigo, erro: MENSAGEM[codigo] || campos || (j && j.title) || FALHOU };
    } catch (e) { return { ok: false, status: 0, codigo: '', erro: SEM_CONEXAO }; }
  }

  // ---------- Servidor → tela ----------
  function linhaDoServidor(l) {
    return {
      id: l.id, versao: l.versao, tipo: l.tipo, type: R().TIPO_ROTULO[l.tipo] || l.tipo, grupo: l.grupo, nivel: l.nivel,
      name: l.categoriaNome, subcategory: l.subcategoriaNome || '', catId: l.categoriaId, subId: l.subcategoriaId || '',
      docCatId: l.documentoId || 'none', active: !!l.ativo, atualizadoEm: l.atualizadoEm,
      config: { severity: l.nivel ? K().NIVEL_ROTULO[l.nivel] : '', needsDP: !!l.exigeDp, needsLegal: !!l.exigeJuridico, guidance: l.orientacao || '' },
    };
  }
  const estadoDoServidor = (d) => ({
    linhas: d.linhas.map(linhaDoServidor), escala: d.escala, periodos: d.periodos, imediatidadeDias: d.imediatidadeDias, hoje: d.hoje,
    podeEditar: !!d.podeEditar, podeEditarEscala: !!d.podeEditarEscala,
  });

  // ---------- Tela → servidor ----------
  const texto = (v, n) => String(v || '').trim().slice(0, n) || null;
  // f: { type, grupo, nivel, catId, name, subId, subcategory, docCatId, needsDP, needsLegal, guidance, active, versao }
  const envio = (f) => ({
    tipo: R().tipoDoRotulo(f.type), grupo: f.grupo, nivel: f.nivel || null, categoriaId: f.catId, categoriaNome: f.name,
    subcategoriaId: texto(f.subId, 64), subcategoriaNome: texto(f.subcategory, 200), documentoId: f.docCatId && f.docCatId !== 'none' ? f.docCatId : null,
    exigeDp: !!f.needsDP, exigeJuridico: !!f.needsLegal, orientacao: texto(f.guidance, 1000), ativo: !!f.active,
  });

  // ---------- Cópia em memória (as telas leem na hora) ----------
  let atual = null, lendo = null;
  function guardar(d) { atual = estadoDoServidor(d); window.dispatchEvent(new CustomEvent('cicluz-ocorrencias-catalogo-atualizado')); return atual; }
  const resultado = (r) => (r.ok ? { estado: guardar(r.data), id: r.data.id } : { erro: r.erro, status: r.status, codigo: r.codigo });
  async function ler() {
    const r = await pedir('GET', '');
    return r.ok ? { estado: guardar(r.data) } : { erro: r.status === 403 ? 'Sua conta não tem acesso aos tipos de ocorrência. Peça a liberação de Pessoas em Configurações › Usuários.' : r.erro, status: r.status };
  }
  const gravar = async (id, f) => resultado(await pedir(id ? 'PUT' : 'POST', id ? '/' + encodeURIComponent(id) : '', { ...envio(f), versao: id ? f.versao : null }));
  const gravarEscala = async (nivel, versao, passos) => resultado(await pedir('PUT', '/escala/' + encodeURIComponent(nivel), { versao, passos }));

  // ---------- Transferência do aparelho (uma vez) ----------
  // Cada cadastro antigo vira uma linha: o grupo vem da categoria (as 4 da matriz viram A–D; declaração e falta justificada, E) e
  // "Moderado" vira Médio. O que não tem grupo conhecido (categoria criada pela empresa) fica de fora e é contado.
  function localParaServidor(local) {
    const linhas = [];
    let ignorados = 0;
    for (const c of (local && Array.isArray(local.categories) ? local.categories : [])) {
      const tipo = c && R().tipoDoRotulo(c.type), grupo = tipo && K().grupoSugerido(tipo, c.name);
      if (!c || !c.id || String(c.id).length > 64 || !tipo || !grupo || !c.catId || !String(c.name || '').trim()) { ignorados++; continue; }
      const cf = c.config || {}, nivel = grupo === 'E' ? null : K().nivelDoAparelho(cf.severity);
      linhas.push({ id: String(c.id), ...envio({ type: c.type, grupo, nivel, catId: String(c.catId).slice(0, 64), name: String(c.name).trim().slice(0, 200), subId: c.subId, subcategory: c.subcategory, docCatId: c.docCatId, needsDP: cf.needsDP, needsLegal: cf.needsLegal, guidance: cf.guidance, active: c.active !== false }) });
    }
    return { linhas, ignorados };
  }
  // Carga inicial de antes (uma vez): sem catálogo no servidor e sem nada no aparelho, as categorias e subcategorias ativas da matriz
  // ganham Advertência, Suspensão e Justa causa, mais as duas faltas de "Cumprimento de Horários e Disciplina". Nível e documento vazios.
  function cargaInicial() {
    const M = window.CicluzMatrix, fold = window.CicluzUniformUI && window.CicluzUniformUI.fold;
    if (!M || !fold) return [];
    const cats = M.activeCats(), out = [], id = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
    const add = (type, c, s) => out.push({ id: id(), type, name: c.name, catId: c.id, subId: s.id, subcategory: s.name, docCatId: 'none', active: true, config: {} });
    for (const type of ['ADVERTÊNCIA', 'SUSPENSÃO', 'JUSTA CAUSA']) for (const c of cats) for (const s of c.subs.filter((x) => x.active)) add(type, c, s);
    const c1 = cats.find((c) => fold(c.name) === fold('Cumprimento de Horários e Disciplina'));
    if (c1) for (const [type, nome] of [['FALTA INJUSTIFICADA', 'Falta injustificada'], ['FALTA JUSTIFICADA', 'Falta justificada']]) { const s = c1.subs.find((x) => fold(x.name) === fold(nome)); if (s) add(type, c1, s); }
    return out;
  }
  function fecharLocal(bruto) {
    // Sem conseguir guardar a cópia de segurança, a chave original fica (a próxima transferência ignora o que já existe).
    try { if (!localStorage.getItem(CHAVE_RESERVA)) localStorage.setItem(CHAVE_RESERVA, bruto); localStorage.removeItem(CHAVE_LOCAL); } catch (e) { /* fica */ }
  }
  // null = nada a transferir; { erro } = falhou (a chave local fica); { estado, recebidos, jaExistiam, fora } = foi ao servidor.
  async function transferirDoAparelho(vazioNoServidor) {
    let bruto = null;
    try { bruto = localStorage.getItem(CHAVE_LOCAL); } catch (e) { return null; }
    let local = null, inicial = false;
    if (bruto) { try { local = JSON.parse(bruto); } catch (e) { return { erro: 'Os tipos de ocorrência guardados neste navegador estão ilegíveis. Nada foi transferido.' }; } }
    else if (vazioNoServidor) { local = { categories: cargaInicial() }; inicial = true; }
    else return null;
    const { linhas, ignorados } = localParaServidor(local);
    if (!linhas.length) { if (bruto) fecharLocal(bruto); return ignorados ? { fora: ignorados } : null; }
    const r = await pedir('POST', '/importacao', { linhas });
    if (!r.ok) return inicial && r.status === 403 ? null : { erro: r.status === 403 ? 'Há tipos de ocorrência guardados só neste navegador. Entre aqui com o administrador para transferi-los ao servidor.' : r.erro };
    if (bruto) fecharLocal(bruto);
    return { estado: guardar(r.data), recebidos: r.data.recebidos, jaExistiam: r.data.jaExistiam, fora: ignorados + r.data.recusados, inicial };
  }

  // Abre a tela: transfere o que estiver no aparelho (uma vez) e lê. Uma leitura por vez; as telas esperam a mesma.
  function carregar() {
    if (lendo) return lendo;
    lendo = (async () => {
      const r = await ler();
      if (r.erro) return { erro: r.erro };
      const t = await transferirDoAparelho(!r.estado.linhas.length);
      return { transferencia: t };
    })().finally(() => { lendo = null; });
    return lendo;
  }

  window.CicluzOcorrenciasCatalogoApi = { carregar, ler, gravar, gravarEscala, estado: () => atual, lendo: () => !!lendo, transferirDoAparelho, localParaServidor, envio };
})();
