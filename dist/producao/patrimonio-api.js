/*
 * Patrimônio no servidor (passo 2 do plano da Ficha do Produto, docs/ficha-produto/PLANO_PASSOS_1_A_3.md): a ÚNICA porta
 * entre o armazém do Patrimônio (producao/dados.js) e a API /api/patrimonio. Mesmo padrão de Produtos (compras/produtos-api.js).
 *
 * - Modo servidor: quando o documento cicluz-patrimonio-v1 tem a marca "bensNoServidor" (gravada ao concluir a transferência e
 *   levada a todos os aparelhos pela sincronização). Antes dela, tudo segue como era.
 * - Leitura: no modo servidor, S.patrimonio.dados.bens vem do resumo da API, guardado no aparelho em cicluz-patrimonio-resumo-v1
 *   (não sincronizado), para ver os bens sem internet. As telas que leem bens não mudam.
 * - Gravação: toda mudança passa pela transação do armazém, que entrega aqui os bens de antes e de depois. Cada bem que mudou
 *   entra numa fila e é enviado um por vez (criar, editar com a versão do servidor, excluir). Sem conexão, o armazém recusa
 *   a gravação (o Patrimônio só grava conectado no modo servidor). Se o servidor recusar, a tela volta ao que está no servidor.
 * - Transferência: o primeiro aparelho de ADMINISTRADOR conectado leva os bens do documento para a tabela (mesmo id; o servidor
 *   nunca sobrescreve). Só quando TODOS chegaram a marca é gravada. O documento antigo continua guardado como estava.
 * Conversão tela ↔ API num lugar só (deApi / paraApi).
 */
(function () {
  'use strict';
  const CHAVE_RESUMO = 'cicluz-patrimonio-resumo-v1';
  const MARCA = 'bensNoServidor';
  const LOTE = 200;
  const SITUACOES = ['ativo', 'inativo', 'manutencao', 'estoque', 'emprestado', 'baixado'];
  // Colunas da API (ou controle desta porta): o resto do bem vai em `dados`, no formato da tela.
  const FORA_DE_DADOS = ['id', 'numeroPatrimonio', 'nome', 'categoria', 'situacaoPatrimonial', 'localId', 'processoIds', 'utensiliosIds', 'versaoServidor'];

  const perfil = () => window.CicluzSessao && window.CicluzSessao.perfil;
  const conectado = () => { const p = perfil(); return Boolean(p && p.usuarioId && p.usuarioId !== 'local' && window.CicluzSync && window.CicluzSync.api); };
  const api = (caminho, opcoes) => window.CicluzSync.api('/patrimonio' + caminho, opcoes);
  const avisar = (msg) => { if (window.CicluzComprasUI && window.CicluzComprasUI.avisar) window.CicluzComprasUI.avisar(msg); else console.warn(msg); };
  const texto = (v) => String(v == null ? '' : v).trim();
  const clonar = (v) => JSON.parse(JSON.stringify(v));

  // cache: { em, bens (formato da tela), tiposProcesso, versoes: { id: versão no servidor }, pendentes: [ids ainda não enviados] }.
  // versoes e pendentes ficam guardados: uma mudança feita quando a rede caiu é enviada depois, mesmo se a página for recarregada.
  let cache = null;
  try { cache = JSON.parse(localStorage.getItem(CHAVE_RESUMO) || 'null'); } catch (e) { cache = null; }
  const completarCache = (c) => {
    const x = c && Array.isArray(c.bens) ? c : { em: null, bens: [], tiposProcesso: [] };
    if (!x.versoes || typeof x.versoes !== 'object') x.versoes = Object.fromEntries(x.bens.filter((b) => b.versaoServidor != null).map((b) => [b.id, b.versaoServidor]));
    if (!Array.isArray(x.pendentes)) x.pendentes = [];
    return x;
  };
  cache = completarCache(cache);
  function gravarCache() { try { localStorage.setItem(CHAVE_RESUMO, JSON.stringify(cache)); } catch (e) { /* segue em memória */ } }

  /* ---------- Conversão ---------- */
  function deApi(r) {
    return {
      ...(r.dados || {}), id: r.id, numeroPatrimonio: r.numero || '', nome: r.nome, categoria: r.categoria || '',
      situacaoPatrimonial: r.situacao, localId: r.localId || '', processoIds: r.processoIds || [], utensiliosIds: r.utensilioIds || [],
      versaoServidor: r.versao,
    };
  }
  function paraApi(b) {
    const dados = {};
    for (const [k, v] of Object.entries(b)) if (!FORA_DE_DADOS.includes(k) && v !== undefined) dados[k] = v;
    // Bem antigo sem situação patrimonial: vale o "ativo" da Produção (como a tela já fazia).
    const situacao = SITUACOES.includes(b.situacaoPatrimonial) ? b.situacaoPatrimonial : b.ativo === false ? 'inativo' : 'ativo';
    return {
      numero: texto(b.numeroPatrimonio) || null, nome: texto(b.nome) || 'SEM NOME', categoria: texto(b.categoria) || null, situacao,
      localId: texto(b.localId) || null, processoIds: Array.isArray(b.processoIds) ? b.processoIds : [],
      utensilioIds: Array.isArray(b.utensiliosIds) ? b.utensiliosIds : [], dados,
    };
  }
  const igual = (a, b) => JSON.stringify(paraApi(a)) === JSON.stringify(paraApi(b));

  /* ---------- Ligação com o armazém (producao/dados.js) ---------- */
  let aoMudar = () => {};
  let docAtual = () => null;
  const ativo = (doc) => Boolean(doc && doc[MARCA]);
  let motivo = '';

  /**
   * Busca o resumo no servidor e guarda no aparelho. Sem conexão, fica o que já estava guardado. Com mudança ainda na fila,
   * primeiro tenta enviá-la (o resumo não pode apagar o que a pessoa fez e ainda não chegou ao servidor).
   */
  async function atualizar() {
    if (!conectado()) return cache;
    if (cache.pendentes.length) { await enviarFila(); if (cache.pendentes.length) return cache; }
    const r = await api('/resumo');
    const bens = (r.bens || []).map(deApi);
    cache = { em: new Date().toISOString(), bens, tiposProcesso: r.tiposProcesso || [], versoes: Object.fromEntries(bens.map((b) => [b.id, b.versaoServidor])), pendentes: [] };
    gravarCache();
    aoMudar();
    return cache;
  }

  /*
   * Fila: cada id que mudou é enviado uma vez, com o estado MAIS RECENTE do cache e a versão do servidor daquele momento.
   * - Rede fora (status 0): a mudança fica na fila (guardada no aparelho) e volta a ser enviada quando a conexão voltar.
   * - O servidor recusou (versão velha, número repetido, utensílio em uso...): a fila é descartada e a tela volta ao que
   *   está no servidor, com o aviso do motivo.
   */
  let enviando = null;
  // Bem que mudou de novo enquanto o envio anterior dele estava a caminho: continua na fila depois da resposta.
  let emEnvio = null;
  const mudouNoEnvio = new Set();
  let avisouRede = false;
  function enviarFila() {
    if (!enviando) enviando = enviarTudo().finally(() => { enviando = null; });
    return enviando;
  }
  async function enviarTudo() {
    while (cache.pendentes.length && conectado()) {
      const id = cache.pendentes[0];
      emEnvio = id;
      const b = cache.bens.find((x) => x.id === id);
      const servidor = cache.versoes[id];
      try {
        let r = null;
        if (b && servidor == null) r = await api('/bens', { metodo: 'POST', corpo: { id, ...paraApi(b) } });
        else if (b) r = await api('/bens/' + encodeURIComponent(id), { metodo: 'PUT', corpo: { ...paraApi(b), versao: servidor } });
        else if (servidor != null) { await api('/bens/' + encodeURIComponent(id) + '?versao=' + servidor, { metodo: 'DELETE' }); delete cache.versoes[id]; }
        if (r) {
          cache.versoes[id] = r.versao;
          const atual = cache.bens.find((x) => x.id === id);
          // Só a versão do servidor e os vínculos conferidos: o resto pode ter mudado de novo na tela (vai no próximo envio).
          if (atual) { atual.versaoServidor = r.versao; atual.processoIds = r.processoIds; atual.utensiliosIds = r.utensilioIds; }
        }
        emEnvio = null;
        if (mudouNoEnvio.has(id)) mudouNoEnvio.delete(id);
        else cache.pendentes = cache.pendentes.filter((x) => x !== id);
        gravarCache();
        avisouRede = false;
      } catch (e) {
        emEnvio = null;
        mudouNoEnvio.clear();
        if (e && e.status === 0) {
          if (!avisouRede) avisar('Sem conexão: a mudança no Patrimônio ficou guardada neste aparelho e vai para o servidor quando a conexão voltar.');
          avisouRede = true;
          return;
        }
        cache.pendentes = [];
        gravarCache();
        avisar('O Patrimônio não foi salvo no servidor: ' + (e && e.message ? e.message : 'erro desconhecido') + ' A tela voltou ao que está no servidor.');
        await atualizar().catch(() => undefined);
        return;
      }
    }
  }
  // Conexão de volta, ou de tempos em tempos enquanto houver fila: tenta de novo.
  window.addEventListener('online', () => { if (cache.pendentes.length) enviarFila(); });
  setInterval(() => { if (cache.pendentes.length && !enviando) enviarFila(); }, 30000);

  const externo = {
    colecao: 'bens',
    ativo,
    /** Cópia dos bens do resumo: a transação mexe nela e devolve aqui o resultado (gravar). */
    lista: () => clonar(cache.bens),
    /** No modo servidor só grava conectado (o servidor é a fonte). */
    podeGravar() {
      motivo = '';
      if (!conectado()) { motivo = 'Sem conexão com o servidor: o Patrimônio só salva conectado.'; return false; }
      return true;
    },
    get motivo() { return motivo; },
    gravar(antes, depois) {
      const porIdAntes = new Map((antes || []).map((b) => [b.id, b]));
      const porIdDepois = new Map((depois || []).map((b) => [b.id, b]));
      const mudaram = [];
      for (const [id, b] of porIdDepois) if (!porIdAntes.has(id) || !igual(porIdAntes.get(id), b)) mudaram.push(id);
      for (const id of porIdAntes.keys()) if (!porIdDepois.has(id)) mudaram.push(id);
      for (const id of mudaram) if (id === emEnvio) mudouNoEnvio.add(id);
      cache.pendentes = [...new Set([...cache.pendentes, ...mudaram])];
      cache.bens = clonar(depois || []);
      gravarCache();
      enviarFila();
    },
    ligar(fnMudou, fnDoc) {
      aoMudar = fnMudou; docAtual = fnDoc;
      setTimeout(iniciar, 0);
    },
  };

  // Outra aba atualizou o resumo: esta também passa a usar.
  window.addEventListener('storage', (e) => {
    if (e.key !== CHAVE_RESUMO || !e.newValue) return;
    try { const novo = JSON.parse(e.newValue); if (novo && Array.isArray(novo.bens)) { cache = completarCache(novo); aoMudar(); } } catch (err) { /* ignora */ }
  });

  /* ---------- Transferência dos bens do aparelho (uma vez por empresa) ---------- */
  /** Leva os bens do documento para o servidor. Só se TODOS chegaram devolve concluida: true (e aí a marca é gravada). */
  async function transferir(bens, aoAndar) {
    const faltando = [];
    for (let i = 0; i < bens.length || i === 0; i += LOTE) {
      const lote = bens.slice(i, i + LOTE).map((b) => ({ id: b.id, ...paraApi(b) }));
      if (!lote.length) break;
      const r = await api('/transferencia', { metodo: 'POST', corpo: { bens: lote } });
      faltando.push(...r.faltando);
      if (aoAndar) aoAndar(Math.min(i + LOTE, bens.length), bens.length);
    }
    if (faltando.length) return { faltando, total: bens.length };
    // Conclusão: monta os vínculos com utensílios (todos os bens já estão lá).
    await api('/transferencia', { metodo: 'POST', corpo: { bens: [], concluir: true } });
    await atualizar();
    return { faltando: [], total: bens.length, concluida: true };
  }

  async function iniciar() {
    if (!conectado()) return;
    const doc = docAtual();
    try {
      if (ativo(doc)) { await atualizar(); return; }
      const p = perfil();
      if (!p || p.papel !== 'administrador' || !doc) return;
      const bens = Array.isArray(doc.bens) ? doc.bens : [];
      const r = await transferir(bens);
      if (!r.concluida) {
        const lista = r.faltando.slice(0, 8).map((x) => x.numero || x.nome || x.id).join(', ');
        console.warn('Bens que não foram para o servidor', r.faltando);
        avisar(r.faltando.length + ' bem(ns) do Patrimônio não foram para o servidor (' + lista + '…). Tudo continua neste aparelho como antes; confira os números de patrimônio repetidos.');
        return;
      }
      // Todos chegaram: a marca vai no documento (e daí para os outros aparelhos). O documento antigo fica como estava.
      const S = window.CicluzProducaoDados;
      if (S && S.patrimonio) S.patrimonio.transacao((d) => { d[MARCA] = new Date().toISOString(); });
      if (bens.length) avisar(bens.length + ' bens do Patrimônio foram para o servidor.');
    } catch (e) {
      console.warn('Patrimônio: servidor indisponível; segue com o que está no aparelho', e);
    }
  }

  /** Tipos de processo ("como fica pronto"), do último resumo. */
  const tiposProcesso = () => (cache.tiposProcesso || []).slice();

  window.CicluzPatrimonioApi = { CHAVE_RESUMO, MARCA, externo, conectado, atualizar, transferir, deApi, paraApi, tiposProcesso };
})();
