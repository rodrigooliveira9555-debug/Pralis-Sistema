/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/produto/importacao.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-produto.mjs
 * Importação dos produtos do app (backup XLSX) e o casamento de grupo e local por nome.
 */
(function (root) {
  'use strict';
"use strict";
var regras = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // servidor/shared/src/produto/importacao.ts
  var importacao_exports = {};
  __export(importacao_exports, {
    EXEMPLOS: () => EXEMPLOS,
    LOJA: () => LOJA,
    UNIDADES_DE_ESTOQUE: () => UNIDADES_DE_ESTOQUE,
    alertasDeVinculo: () => alertasDeVinculo,
    casarGrupo: () => casarGrupo,
    casarLocal: () => casarLocal,
    conflitosDeCodigo: () => conflitosDeCodigo,
    limpar: () => limpar,
    limparNome: () => limparNome,
    montarProdutos: () => montarProdutos,
    nosDaArvore: () => nosDaArvore,
    separarGrupo: () => separarGrupo,
    tirarExemplos: () => tirarExemplos,
    unidadeDeEstoque: () => unidadeDeEstoque
  });
  var EXEMPLOS = [
    "p-coca2l",
    "p-guarana2l",
    "p-cerveja",
    "p-suco",
    "p-mussarela",
    "p-presunto",
    "p-manteiga",
    "p-requeijao",
    "p-farinha",
    "p-fermento",
    "p-acucar",
    "p-oleo",
    "p-cafe",
    "p-saco-pao",
    "p-sacola",
    "p-chocolate",
    "p-bala",
    "p-agua",
    "p-inativo"
  ];
  var UNIDADES_DE_ESTOQUE = ["UN", "KG", "LT"];
  function unidadeDeEstoque(medidaCompra, medida) {
    const compra = String(medidaCompra ?? "").toUpperCase();
    if (UNIDADES_DE_ESTOQUE.includes(compra)) return compra;
    const conteudo = String(medida ?? "").toUpperCase();
    return conteudo === "KG" || conteudo === "LT" ? conteudo : "UN";
  }
  var LOJA = "TNP";
  var FAIXA_PRODUTO = 7e5;
  var FORMATO = /[\u00AD\u200B-‏\u2060-⁤\uFEFF]/g;
  function limparNome(s) {
    return String(s ?? "").replace(FORMATO, "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toUpperCase();
  }
  var limpar = limparNome;
  function separarGrupo(texto2) {
    const t = limparNome(texto2).replace(/^MER\.?\s+/, "");
    if (!t) return null;
    const i = t.indexOf(" - ");
    return i >= 0 ? { grupo: t.slice(0, i).trim(), sub: t.slice(i + 3).trim() } : { grupo: t, sub: "" };
  }
  var NOME_NO_S2 = { "FAB. PROPRIA": "FAB. PROPRIA PROD FINAL", "FAB. PROPRIA BASE": "FAB. PROPRIA PROD BASE" };
  function casarGrupo(texto2, grupos) {
    const g = separarGrupo(texto2);
    if (!g) return null;
    const lista = grupos ?? [];
    const novo = NOME_NO_S2[g.grupo];
    const G = lista.find((x) => limparNome(x.nome) === g.grupo) ?? (novo ? lista.find((x) => limparNome(x.nome) === novo) : void 0);
    if (!G) return null;
    if (!g.sub) return { grupoId: G.id, subgrupoId: null };
    const S = (G.subgrupos ?? []).find((x) => limparNome(x.nome) === g.sub);
    return S ? { grupoId: G.id, subgrupoId: S.id } : null;
  }
  function nosDaArvore(arvore) {
    const nos = [];
    const andar = (lista, caminho) => {
      for (const n of Array.isArray(lista) ? lista : []) {
        if (!n || !n.name) continue;
        const c = caminho.concat(String(n.name));
        nos.push({ id: n.id, nome: String(n.name), caminho: c, nivel: c.length });
        andar(n.children, c);
      }
    };
    andar(Array.isArray(arvore) ? arvore : arvore?.tree ?? [], []);
    return nos;
  }
  var VAZIOS = /* @__PURE__ */ new Set(["", "-", "."]);
  function casarLocal(textos, nos) {
    for (const bruto of textos ?? []) {
      const t = limparNome(bruto);
      if (VAZIOS.has(t)) continue;
      const achados = (nos ?? []).filter((n) => limparNome(n.nome) === t || limparNome(n.caminho.join(" - ")) === t);
      if (achados.length === 1) return achados[0].id;
    }
    return null;
  }
  var textosDeLocal = (o) => [o.setorEstoque, o.localVenda1, o.setorVenda1, o.localVenda2, o.setorVenda2].filter((t) => !VAZIOS.has(limparNome(t)));
  var texto = (v) => v == null ? "" : String(v).trim();
  var numero = (v) => {
    if (v === "" || v == null) return null;
    const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
    return Number.isFinite(n) ? n : null;
  };
  var booleano = (v) => v === true || String(v).toUpperCase() === "TRUE";
  var semVazios = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== "" && v != null));
  var MOTIVO_PADRAO = "zerado-na-carga";
  function fiscalDe(b) {
    const f = semVazios({
      ncm: texto(b["ncm"]),
      cest: texto(b["cest"]),
      categoriaFiscal: texto(b["categoria"]),
      cstPisCofins: texto(b["cst_pis_cofins"]),
      aliquotaCheia: numero(b["aliquota_cheia"]),
      aliquotaFcp: numero(b["aliquota_fcp"]),
      aliquotaPis: numero(b["aliquota_pis"]),
      aliquotaCofins: numero(b["aliquota_cofins"]),
      reducaoIcms: numero(b["reducao_icms"]),
      icms: numero(b["icms"]),
      tributacaoSimples: texto(b["tributacao_simples"]),
      aliquotaSimples: numero(b["aliquota_simples"]),
      icmsRe: numero(b["icms_re"]),
      baseFiscal: texto(b["base_fiscal"]),
      codigoFiscal: texto(b["codigo_fiscal"]),
      produtoFiscal: texto(b["produto_fiscal"]),
      cstReforma: texto(b["cst_reforma"]),
      cClassTrib: texto(b["cclass_trib"]),
      aliquotaIbs: numero(b["aliquota_ibs"]),
      aliquotaCbs: numero(b["aliquota_cbs"]),
      origemFiscal: texto(b["origem_fiscal"]),
      aliquotaEcf: texto(b["aliquota_ecf"]),
      aliquotaEcfId: texto(b["aliquota_ecf_id"]),
      estado: texto(b["estado_fiscal"]),
      motivo: texto(b["estado_fiscal"]) === MOTIVO_PADRAO ? "" : texto(b["motivo_fiscal"]),
      pctNcm: numero(b["pct_ncm"])
    });
    return Object.keys(f).length ? f : null;
  }
  function promocaoDe(r) {
    const dias = texto(r["dias"]);
    return {
      tipo: texto(r["tipo"]) === "desconto" ? "desconto" : "valor",
      valor: numero(r["valor"]),
      descontoFracao: numero(r["desconto_pct"]),
      horaInicio: texto(r["hora_inicio"]),
      horaFim: texto(r["hora_fim"]),
      dias: dias.length === 7 ? [...dias].map((c) => c.toUpperCase() === "S") : [true, true, true, true, true, true, true],
      validaAte: texto(r["desconto_ate"]) || null
    };
  }
  function montarProdutos(linhas, promocoes, { grupos, arvore } = {}) {
    const nos = nosDaArvore(arvore);
    const base = /* @__PURE__ */ new Map();
    let maiorCodigoApp = 0;
    const contagem = { total: 0, porLoja: {}, tnpInativos: 0, tnpSemBase: 0 };
    for (const r of linhas) {
      contagem.total++;
      const loja = texto(r["loja"]);
      contagem.porLoja[loja] = (contagem.porLoja[loja] || 0) + 1;
      if (loja === "BASE") base.set(texto(r["id"]), r);
      const n = Number(texto(r["codigo_interno"]));
      if (Number.isFinite(n) && n < FAIXA_PRODUTO && n > maiorCodigoApp) maiorCodigoApp = n;
    }
    const promosPorProduto = /* @__PURE__ */ new Map();
    for (const r of promocoes ?? []) {
      if (texto(r["loja"]) !== LOJA) continue;
      const id = texto(r["produto_id"]);
      if (!promosPorProduto.has(id)) promosPorProduto.set(id, []);
      promosPorProduto.get(id).push(r);
    }
    const produtos = [];
    const inativos = [];
    for (const t of linhas) {
      if (texto(t["loja"]) !== LOJA) continue;
      const ativo = texto(t["status"]) === "ativo";
      const b = base.get(texto(t["base_product_id"]));
      if (!b) contagem.tnpSemBase++;
      const o = b || t;
      const tipo = texto(o["tipo"]) === "transformacao" ? "transformacao" : "revenda";
      const locais = { setorEstoque: texto(t["setor_estoque"]), localVenda1: texto(t["local_venda_1"]), localVenda2: texto(t["local_venda_2"]), setorVenda1: texto(t["setor_venda_1"]), setorVenda2: texto(t["setor_venda_2"]) };
      const grupoApp = texto(o["grupo"]).replace(FORMATO, "");
      const g = casarGrupo(grupoApp, grupos);
      const unidade = texto(o["medida_base"]) || "UN";
      const medidaCompra = texto(o["medida_compra"]);
      const promos = (promosPorProduto.get(texto(t["id"])) ?? []).sort((a, z) => (numero(a["indice"]) ?? 0) - (numero(z["indice"]) ?? 0)).map(promocaoDe);
      (ativo ? produtos : inativos).push(semVazios({
        appId: texto(o["id"]),
        appLojaId: texto(t["id"]),
        appCodigo: texto(o["codigo"]),
        codigoInterno: texto(o["codigo_interno"]),
        codigoBarras: texto(o["codigo_barras"]) || null,
        nomeCatalogo: texto(o["nome"]),
        descricao: texto(o["nome"]),
        marca: texto(o["marca"]),
        tipo,
        status: ativo ? "ativo" : "inativo",
        grupoId: g ? g.grupoId : null,
        subgrupoId: g ? g.subgrupoId : null,
        // P-76: a medida base do app é o conteúdo (350 ML); a unidade de estoque é UN, KG ou LT.
        quantidadeIndividual: numero(o["quantidade"]) || 0,
        unidadeIndividual: unidade,
        unidade: unidadeDeEstoque(medidaCompra, unidade),
        embalagem: texto(o["embalagem"]),
        cDe: texto(o["c_de"]) || "DE",
        qtdEmbalagem: numero(o["qt_cad"]) || 1,
        medidaCompra,
        compraAproximada: booleano(o["compra_aproximada"]),
        habilitarAjuda: booleano(o["habilitar_ajuda"]),
        fotoUrl: texto(o["foto_url"]) || null,
        estoqueMin: numero(t["estoque_min"]),
        estoqueMax: numero(t["estoque_max"]),
        ...locais,
        localId: casarLocal(textosDeLocal(locais), nos),
        custo: numero(t["custo"]),
        margem: numero(t["margem_pontual"]),
        precoVenda: numero(t["venda_pontual"]),
        auto: booleano(t["calculo_automatico"]),
        transformacao: tipo === "transformacao" ? semVazios({ precisao: texto(o["transformacao_precisao"]), quantidade: numero(o["transformacao_qtd"]), unidade: texto(o["transformacao_unidade"]), produtoReceituario: texto(o["produto_receituario"]), refReceituario: texto(o["ref_receituario"]) }) : null,
        fiscal: fiscalDe(o),
        promocoes: promos,
        criadoEm: texto(o["cadastrado_em"]) || null,
        origemApp: semVazios({ grupo: grupoApp, locais: textosDeLocal(locais).join(" | ") })
      }));
    }
    contagem.tnpInativos = inativos.length;
    return { produtos, inativos, maiorCodigoApp, contagem };
  }
  function conflitosDeCodigo(produtos) {
    const repetidos = (campo) => {
      const vistos = /* @__PURE__ */ new Map();
      produtos.forEach((p) => {
        const v = p[campo];
        if (v) vistos.set(v, (vistos.get(v) || 0) + 1);
      });
      return [...vistos].filter(([, n]) => n > 1).map(([v]) => v);
    };
    return {
      internoRepetido: repetidos("codigoInterno"),
      barrasRepetido: repetidos("codigoBarras"),
      internoForaDaFaixa: produtos.filter((p) => Number(p["codigoInterno"]) >= FAIXA_PRODUTO).length,
      semCodigoInterno: produtos.filter((p) => !p["codigoInterno"]).length
    };
  }
  function alertasDeVinculo(p, grupos, nos) {
    const g = p.grupoId ? (grupos ?? []).find((x) => x.id === p.grupoId) : void 0;
    const semGrupo = !g || Boolean(p.subgrupoId && !g.subgrupos.some((s) => s.id === p.subgrupoId));
    const semLocal = !p.localId || !(nos ?? []).some((n) => n.id === p.localId);
    return { semGrupo, semLocal };
  }
  var ehExemplo = (id) => EXEMPLOS.includes(String(id));
  var citaExemplo = (r) => {
    const t = JSON.stringify(r);
    return EXEMPLOS.some((id) => t.includes('"' + id + '"'));
  };
  function tirarExemplos(d) {
    let saiu = 0;
    for (const [colecao, lista] of Object.entries(d)) {
      if (!Array.isArray(lista)) continue;
      const fica = colecao === "produtos" ? lista.filter((p) => !ehExemplo(p.id)) : lista.filter((r) => !citaExemplo(r));
      saiu += lista.length - fica.length;
      d[colecao] = fica;
    }
    return saiu;
  }
  return __toCommonJS(importacao_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzProdutoImportacao = regras;
})(typeof window !== 'undefined' ? window : globalThis);
