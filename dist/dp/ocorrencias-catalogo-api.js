/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/telas-site/src/pontes/ocorrencias-catalogo-api.ts
 * Gerar de novo: node servidor/scripts/gerar-pecas-dp.mjs
 * Tipos de Ocorrência: o catálogo e a escada em /api/dp/ocorrencias-catalogo, a cópia em memória e a transferência do aparelho (bloco 08c).
 * Publica window.CicluzOcorrenciasCatalogoApi.
 */
"use strict";
(() => {
  // servidor/telas-site/src/pontes/ocorrencias-catalogo-api.ts
  var w = window;
  var CHAVE_LOCAL = "cicluz-ocorrencias-catalogo-v1";
  var CHAVE_RESERVA = "cicluz-ocorrencias-catalogo-v1-copia-de-seguranca";
  var SEM_CONEXAO = "Sem conexão com o servidor. Nada foi gravado.";
  var FALHOU = "Não foi possível gravar no servidor. Confira a internet e tente de novo.";
  var MENSAGEM = {
    CATALOGO_VERSAO: "Alguém alterou este cadastro agora. A lista foi atualizada: abra de novo e refaça a alteração.",
    CATALOGO_REPETIDO: "Já existe um cadastro ativo deste tipo para esta categoria e subcategoria. Edite o existente."
  };
  var R = () => w.CicluzOcorrenciasRegras;
  var K = () => w.CicluzOcorrenciasCatalogo;
  async function pedir(metodo, caminho, corpo) {
    try {
      const r = await fetch("/api/dp/ocorrencias-catalogo" + caminho, {
        method: metodo,
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        ...corpo ? { body: JSON.stringify(corpo) } : {}
      });
      let j = null;
      try {
        j = await r.json();
      } catch {
      }
      if (r.ok) return { ok: true, data: j && j.data };
      const codigo = j && j.code || "";
      const campos = codigo === "VALIDATION_ERROR" && Array.isArray(j?.details) ? j.details.map((d) => d.mensagem).filter(Boolean).join(" ") : "";
      return { ok: false, status: r.status, codigo, erro: MENSAGEM[codigo] || campos || j && j.title || FALHOU };
    } catch {
      return { ok: false, status: 0, codigo: "", erro: SEM_CONEXAO };
    }
  }
  function linhaDoServidor(l) {
    return {
      id: l.id,
      versao: l.versao,
      tipo: l.tipo,
      type: R().TIPO_ROTULO[l.tipo] || l.tipo,
      grupo: l.grupo,
      nivel: l.nivel,
      name: l.categoriaNome,
      subcategory: l.subcategoriaNome || "",
      catId: l.categoriaId,
      subId: l.subcategoriaId || "",
      docCatId: l.documentoId || "none",
      active: !!l.ativo,
      atualizadoEm: l.atualizadoEm,
      config: {
        severity: l.nivel ? K().NIVEL_ROTULO[l.nivel] : "",
        needsDP: !!l.exigeDp,
        needsLegal: !!l.exigeJuridico,
        guidance: l.orientacao || ""
      }
    };
  }
  var estadoDoServidor = (d) => ({
    linhas: d.linhas.map(linhaDoServidor),
    escala: d.escala,
    periodos: d.periodos,
    imediatidadeDias: d.imediatidadeDias,
    avisoFaltaMin: d.avisoFaltaMin,
    atestadoPrazoH: d.atestadoPrazoH,
    hoje: d.hoje,
    podeEditar: !!d.podeEditar,
    podeEditarEscala: !!d.podeEditarEscala
  });
  var texto = (v, n) => String(v || "").trim().slice(0, n) || null;
  var envio = (f) => ({
    tipo: R().tipoDoRotulo(f.type),
    grupo: f.grupo,
    nivel: f.nivel || null,
    categoriaId: f.catId,
    categoriaNome: f.name,
    subcategoriaId: texto(f.subId, 64),
    subcategoriaNome: texto(f.subcategory, 200),
    documentoId: f.docCatId && f.docCatId !== "none" ? f.docCatId : null,
    exigeDp: !!f.needsDP,
    exigeJuridico: !!f.needsLegal,
    orientacao: texto(f.guidance, 1e3),
    ativo: !!f.active
  });
  var atual = null;
  var lendo = null;
  function guardar(d) {
    atual = estadoDoServidor(d);
    window.dispatchEvent(new CustomEvent("cicluz-ocorrencias-catalogo-atualizado"));
    return atual;
  }
  var resultado = (r) => r.ok ? { estado: guardar(r.data), id: r.data.id } : { erro: r.erro, status: r.status, codigo: r.codigo };
  async function ler() {
    const r = await pedir("GET", "");
    return r.ok ? { estado: guardar(r.data) } : {
      erro: r.status === 403 ? "Sua conta não tem acesso aos tipos de ocorrência. Peça a liberação de Pessoas em Configurações › Usuários." : r.erro,
      status: r.status
    };
  }
  var gravar = async (id, f) => resultado(
    await pedir(id ? "PUT" : "POST", id ? "/" + encodeURIComponent(id) : "", {
      ...envio(f),
      versao: id ? f.versao : null
    })
  );
  var gravarEscala = async (nivel, versao, passos) => resultado(await pedir("PUT", "/escala/" + encodeURIComponent(nivel), { versao, passos }));
  function localParaServidor(local) {
    const linhas = [];
    let ignorados = 0;
    for (const c of local && Array.isArray(local.categories) ? local.categories : []) {
      const tipo = c && R().tipoDoRotulo(c.type), grupo = tipo && K().grupoSugerido(tipo, c.name);
      if (!c || !c.id || String(c.id).length > 64 || !tipo || !grupo || !c.catId || !String(c.name || "").trim()) {
        ignorados++;
        continue;
      }
      const cf = c.config || {}, nivel = grupo === "E" ? null : K().nivelDoAparelho(cf.severity);
      linhas.push({
        id: String(c.id),
        ...envio({
          type: c.type,
          grupo,
          nivel,
          catId: String(c.catId).slice(0, 64),
          name: String(c.name).trim().slice(0, 200),
          subId: c.subId,
          subcategory: c.subcategory,
          docCatId: c.docCatId,
          needsDP: cf.needsDP,
          needsLegal: cf.needsLegal,
          guidance: cf.guidance,
          active: c.active !== false
        })
      });
    }
    return { linhas, ignorados };
  }
  function cargaInicial() {
    const M = w.CicluzMatrix, fold = w.CicluzUniformUI && w.CicluzUniformUI.fold;
    if (!M || !fold) return [];
    const cats = M.activeCats(), out = [], id = () => crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);
    const add = (type, c, s) => out.push({
      id: id(),
      type,
      name: c.name,
      catId: c.id,
      subId: s.id,
      subcategory: s.name,
      docCatId: "none",
      active: true,
      config: {}
    });
    for (const type of ["ADVERTÊNCIA", "SUSPENSÃO", "JUSTA CAUSA"])
      for (const c of cats) for (const s of c.subs.filter((x) => x.active)) add(type, c, s);
    const c1 = cats.find((c) => fold(c.name) === fold("Cumprimento de Horários e Disciplina"));
    if (c1)
      for (const [type, nome] of [
        ["FALTA INJUSTIFICADA", "Falta injustificada"],
        ["FALTA JUSTIFICADA", "Falta justificada"]
      ]) {
        const s = c1.subs.find((x) => fold(x.name) === fold(nome));
        if (s) add(type, c1, s);
      }
    return out;
  }
  function fecharLocal(bruto) {
    try {
      let copias = [];
      try {
        copias = JSON.parse(localStorage.getItem(CHAVE_RESERVA) || "[]");
      } catch {
        copias = [];
      }
      if (!Array.isArray(copias)) copias = [copias];
      copias.push({ em: (/* @__PURE__ */ new Date()).toISOString(), original: bruto });
      localStorage.setItem(CHAVE_RESERVA, JSON.stringify(copias));
      localStorage.removeItem(CHAVE_LOCAL);
    } catch {
    }
  }
  async function transferirDoAparelho() {
    let bruto = null;
    try {
      bruto = localStorage.getItem(CHAVE_LOCAL);
    } catch {
      return null;
    }
    if (!bruto) return null;
    let local = null;
    try {
      local = JSON.parse(bruto);
    } catch {
      return { erro: "Os tipos de ocorrência guardados neste navegador estão ilegíveis. Nada foi transferido." };
    }
    const { linhas, ignorados } = localParaServidor(local);
    const r = await pedir("POST", "/importacao", { linhas });
    if (!r.ok)
      return {
        erro: r.status === 403 ? "Há tipos de ocorrência guardados só neste navegador. Entre aqui com o administrador para transferi-los ao servidor." : r.erro
      };
    fecharLocal(bruto);
    return {
      estado: guardar(r.data),
      recebidos: r.data.recebidos,
      jaExistiam: r.data.jaExistiam,
      semGrupo: ignorados,
      recusados: r.data.recusados
    };
  }
  async function criarCargaInicial() {
    const { linhas } = localParaServidor({ categories: cargaInicial() });
    if (!linhas.length) return { erro: "Não há categorias ativas na matriz para montar a carga inicial." };
    const r = await pedir("POST", "/importacao", { linhas });
    if (!r.ok) return { erro: r.status === 403 ? "A carga inicial é do administrador." : r.erro };
    return { estado: guardar(r.data), recebidos: r.data.recebidos };
  }
  function carregar() {
    if (lendo) return lendo;
    lendo = (async () => {
      const r = await ler();
      if (r.erro) return { erro: r.erro };
      return { transferencia: await transferirDoAparelho() };
    })().finally(() => {
      lendo = null;
    });
    return lendo;
  }
  var api = {
    carregar,
    ler,
    gravar,
    gravarEscala,
    criarCargaInicial,
    estado: () => atual,
    lendo: () => !!lendo,
    transferirDoAparelho,
    localParaServidor,
    envio
  };
  w.CicluzOcorrenciasCatalogoApi = api;
})();
