/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/produto/fiscal.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-produto.mjs
 * Fiscal do produto puxado pelo grupo (porte do fiscal-motor do S1).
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

  // servidor/shared/src/produto/fiscal.ts
  var fiscal_exports = {};
  __export(fiscal_exports, {
    CAMPOS_FISCAIS: () => CAMPOS_FISCAIS,
    ESTADOS: () => ESTADOS,
    FISCAIS_MANUAIS: () => FISCAIS_MANUAIS,
    TABELAS_EXEMPLO: () => TABELAS_EXEMPLO,
    aplicarResultadoFiscal: () => aplicarResultadoFiscal,
    candidatosDeCodigo: () => candidatosDeCodigo,
    chaveNomeEcf: () => chaveNomeEcf,
    classificarFiscal: () => classificarFiscal,
    classificarPorGrupo: () => classificarPorGrupo,
    fiscalDoProduto: () => fiscalDoProduto,
    grupoParaFiscal: () => grupoParaFiscal,
    margemPadraoDoGrupo: () => margemPadraoDoGrupo,
    ncmFiscal: () => ncmFiscal,
    normalizarGrupoFiscal: () => normalizarGrupoFiscal,
    regraDoGrupo: () => regraDoGrupo
  });
  function normalizarGrupoFiscal(valor) {
    return String(valor ?? "").normalize("NFKC").replace(/[\u2060\u200B-\u200D\uFEFF]/g, "").replace(/\s+/g, " ").trim().toUpperCase();
  }
  var chaveDeCodigo = (v) => String(v ?? "").replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  var ncmFiscal = (v) => {
    const d = String(v ?? "").replace(/\D/g, "");
    return d ? d.padStart(8, "0") : "";
  };
  function candidatosDeCodigo(codigoBarras) {
    const c = chaveDeCodigo(codigoBarras);
    if (!c) return [];
    const lista = [c];
    if (c.length === 13 && c.startsWith("2")) lista.push(chaveDeCodigo(c.slice(1, 6)));
    return lista;
  }
  var chaveNomeEcf = (v) => String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
  function regraDoGrupo(tabelas, grupo) {
    const chave = normalizarGrupoFiscal(grupo);
    return tabelas.grupos.find((r) => normalizarGrupoFiscal(r.grupo) === chave) || null;
  }
  function classificarPorGrupo(tabelas, grupo, codigoBarras, nome) {
    const regra2 = regraDoGrupo(tabelas, grupo);
    if (!regra2) return null;
    const cand = candidatosDeCodigo(codigoBarras);
    const indice = cand.findIndex((c) => tabelas.produtos.has(c));
    const produto = indice >= 0 ? tabelas.produtos.get(cand[indice]) ?? null : null;
    const cst = produto && produto.cst || regra2.cstPisCofins;
    const regraCst = tabelas.cst.get(cst);
    const reforma = produto && produto.ncm ? tabelas.reforma.get(produto.ncm) : null;
    const ecf2 = nome && tabelas.ecf ? tabelas.ecf.porNome.get(chaveNomeEcf(nome)) || null : null;
    return {
      ...regra2,
      cstPisCofins: cst,
      icmsRe: produto ? produto.icmsRe : regra2.icmsRe,
      tributacaoSimples: regraCst && regraCst.tributacao || regra2.tributacaoSimples,
      aliquotaSimples: regraCst ? regraCst.aliquota : regra2.aliquotaSimples,
      ncm: produto ? produto.ncm : null,
      codigoFiscal: produto ? produto.codigo : null,
      produtoFiscal: produto ? produto.nome : null,
      cstReforma: reforma && reforma.cst || null,
      cClassTrib: reforma && reforma.cClassTrib || null,
      aliquotaIbs: reforma ? reforma.ibs : null,
      aliquotaCbs: reforma ? reforma.cbs : null,
      origem: produto ? indice === 0 ? "produto" : "plu_balanca" : "grupo",
      ecf: ecf2
    };
  }
  function classificarFiscal(tabelas, { nome, codigoBarras, grupo }) {
    const g = String(grupo ?? "").trim();
    if (!g) return { estado: "pendente_grupo_invalido", motivo: "Produto sem grupo de mercadorias: não há regra fiscal para aplicar.", classificacao: null, conflitos: [] };
    if (!tabelas) return { estado: "fonte_indisponivel", motivo: "Não consegui ler a tabela fiscal agora. O cadastro foi salvo; o fiscal será completado sozinho.", classificacao: null, conflitos: [] };
    const classificacao = classificarPorGrupo(tabelas, g, codigoBarras, nome);
    if (!classificacao) return { estado: "pendente_grupo_invalido", motivo: 'O grupo "' + g + '" não está entre as regras fiscais oficiais. Corrija o grupo.', classificacao: null, conflitos: [] };
    const chave = nome ? chaveNomeEcf(nome) : "";
    if (!chave && !classificacao.ecf) return { estado: "parcial", motivo: "Sem nome para consultar o cadastro de ECF: só a regra do grupo foi aplicada.", classificacao, conflitos: [] };
    if (!classificacao.ecf && tabelas.ecf.ambiguos.has(chave)) return { estado: "pendente_ambiguo", motivo: "Há mais de um registro de ECF com este nome. Escolher um seria sortear imposto.", classificacao, conflitos: [] };
    if (!classificacao.ecf) return { estado: "parcial", motivo: "Este produto não existe no cadastro de ECF: alíquota e código de ECF ficam em branco até serem cadastrados lá.", classificacao, conflitos: [] };
    const cstEcf = classificacao.ecf.cstEcf;
    if (cstEcf && cstEcf !== "99" && cstEcf !== classificacao.cstPisCofins) {
      return {
        estado: "pendente_conflito",
        motivo: "O grupo diz CST " + classificacao.cstPisCofins + " e o cadastro de ECF diz CST " + cstEcf + ". Nenhum dos dois foi escolhido sozinho: precisa de decisão fiscal.",
        classificacao,
        conflitos: [{ campo: "cstPisCofins", doGrupo: classificacao.cstPisCofins, doEcf: cstEcf }]
      };
    }
    return { estado: "completo", motivo: "Fiscal completo.", classificacao, conflitos: [] };
  }
  var CAMPOS_FISCAIS = [
    ["ncm", "NCM"],
    ["cest", "CEST"],
    ["categoriaFiscal", "Categoria fiscal"],
    ["cstPisCofins", "CST PIS/COFINS"],
    ["aliquotaCheia", "Alíquota cheia (%)"],
    ["aliquotaFcp", "Alíquota FCP (%)"],
    ["aliquotaPis", "Alíquota PIS (%)"],
    ["aliquotaCofins", "Alíquota COFINS (%)"],
    ["reducaoIcms", "Redução ICMS (%)"],
    ["icms", "ICMS (%)"],
    ["tributacaoSimples", "Tributação Simples"],
    ["aliquotaSimples", "Alíquota Simples (%)"],
    ["icmsRe", "ICMS RE (%)"],
    ["baseFiscal", "Base fiscal"],
    ["codigoFiscal", "Código fiscal"],
    ["produtoFiscal", "Produto fiscal"],
    ["cstReforma", "CST reforma"],
    ["cClassTrib", "cClassTrib"],
    ["aliquotaIbs", "Alíquota IBS (%)"],
    ["aliquotaCbs", "Alíquota CBS (%)"],
    ["origemFiscal", "Origem do fiscal"],
    ["aliquotaEcf", "Alíquota ECF"],
    ["aliquotaEcfId", "ID da alíquota ECF"],
    ["estado", "Estado do fiscal"],
    ["motivo", "Motivo"],
    ["conferidoEm", "Conferido em"],
    ["pctNcm", "% NCM"]
  ];
  var FISCAIS_MANUAIS = ["ncm", "cest", "categoriaFiscal", "aliquotaCheia", "aliquotaFcp", "aliquotaPis", "aliquotaCofins", "reducaoIcms", "icms"];
  var ESTADOS = {
    nao_classificado: "Não classificado",
    completo: "Completo",
    parcial: "Parcial",
    pendente_grupo_invalido: "Grupo sem regra",
    pendente_sem_correspondencia: "Sem correspondência",
    pendente_ambiguo: "Ambíguo",
    pendente_conflito: "Conflito",
    pendente_fonte_da_loja: "Sem fonte da loja",
    fonte_indisponivel: "Fonte indisponível"
  };
  function aplicarResultadoFiscal(anterior, resultado) {
    const fiscal = { ...anterior || {} };
    if (!resultado.classificacao) return { ...fiscal, estado: resultado.estado, motivo: resultado.motivo };
    const r = resultado.classificacao;
    const e = r.ecf;
    const pick = (campo) => e && e[campo] != null ? e[campo] : fiscal[campo] ?? null;
    return {
      ...fiscal,
      ncm: r.ncm ?? fiscal["ncm"] ?? null,
      cstPisCofins: r.cstPisCofins,
      reducaoIcms: pick("reducaoIcms"),
      aliquotaCheia: pick("aliquotaCheia"),
      aliquotaFcp: pick("aliquotaFcp"),
      aliquotaPis: pick("aliquotaPis"),
      aliquotaCofins: pick("aliquotaCofins"),
      aliquotaEcf: e ? e["aliquotaEcf"] ?? null : null,
      aliquotaEcfId: e ? e["aliquotaEcfId"] ?? null : null,
      categoriaFiscal: e && e["categoria"] != null ? e["categoria"] : fiscal["categoriaFiscal"] ?? null,
      icms: pick("icms"),
      cest: pick("cest"),
      pctNcm: pick("pctNcm"),
      tributacaoSimples: r.tributacaoSimples,
      aliquotaSimples: r.aliquotaSimples,
      icmsRe: r.icmsRe,
      baseFiscal: r.baseFiscal,
      codigoFiscal: r.codigoFiscal,
      produtoFiscal: r.produtoFiscal,
      cstReforma: r.cstReforma,
      cClassTrib: r.cClassTrib,
      aliquotaIbs: r.aliquotaIbs,
      aliquotaCbs: r.aliquotaCbs,
      origemFiscal: r.origem,
      estado: resultado.estado,
      motivo: resultado.motivo
    };
  }
  function grupoParaFiscal(tabelas, nomeGrupo, nomeSubgrupo) {
    if (nomeGrupo && nomeSubgrupo) {
      const comSub = nomeGrupo + " - " + nomeSubgrupo;
      if (regraDoGrupo(tabelas, comSub)) return comSub;
    }
    return nomeGrupo || "";
  }
  function margemPadraoDoGrupo(tabelas, grupo) {
    const r = grupo ? regraDoGrupo(tabelas, grupo) : null;
    return r && r.margemPadrao != null ? r.margemPadrao : null;
  }
  var regra = (grupo, cstPisCofins, tributacaoSimples, aliquotaSimples, icmsRe, baseFiscal, margemPadrao) => ({
    grupo,
    cstPisCofins,
    tributacaoSimples,
    aliquotaSimples,
    icmsRe,
    baseFiscal,
    margemPadrao
  });
  var ecf = (categoria, ncm, cest, aliquotaCheia, aliquotaEcf, cstEcf) => ({
    reducaoIcms: 0,
    aliquotaCheia,
    aliquotaFcp: 2,
    aliquotaPis: 1.65,
    aliquotaCofins: 7.6,
    aliquotaEcf,
    aliquotaEcfId: aliquotaEcf ? "T" + String(aliquotaCheia).replace(".", "") : null,
    categoria,
    icms: aliquotaCheia,
    cest,
    ncm,
    cstEcf,
    pctNcm: 30.2
  });
  var TABELAS_EXEMPLO = {
    grupos: [
      regra("BEBIDAS", "04", "ST", 0, 18, "MONOFÁSICO", 0.35),
      regra("BEBIDAS - CERVEJAS", "04", "ST", 0, 25, "MONOFÁSICO", 0.4),
      regra("BEBIDAS - SUCOS", "01", "TRIBUTADO", 4.5, 18, "NORMAL", 0.35),
      regra("FRIOS", "01", "TRIBUTADO", 4.5, 12, "NORMAL", 0.3),
      regra("LATICÍNIOS", "01", "TRIBUTADO", 4.5, 12, "NORMAL", 0.3),
      regra("MERCEARIA", "01", "TRIBUTADO", 4.5, 18, "NORMAL", 0.25),
      regra("MAT. PRIMA", "06", "ISENTO", 0, 0, "ISENTO", 0.2),
      regra("EMBALAGENS", "49", "USO E CONSUMO", 0, 18, "NORMAL", null),
      regra("BOMBONIERI", "01", "TRIBUTADO", 4.5, 18, "NORMAL", 0.4),
      regra("CIGARROS", "04", "ST", 0, 25, "MONOFÁSICO", 0.15),
      regra("SORVETES", "01", "TRIBUTADO", 4.5, 18, "NORMAL", 0.45),
      regra("BISCOITOS", "01", "TRIBUTADO", 4.5, 18, "NORMAL", 0.35),
      regra("CONGELADOS", "01", "TRIBUTADO", 4.5, 18, "NORMAL", 0.4),
      regra("POLPA DE FRUTA", "01", "TRIBUTADO", 4.5, 18, "NORMAL", 0.5),
      regra("FAB. PRÓPRIA PROD FINAL", "01", "TRIBUTADO", 4.5, 7, "NORMAL", 0.7),
      regra("FAB. PRÓPRIA PROD BASE", "06", "ISENTO", 0, 0, "ISENTO", null),
      regra("MATERIAL LIMPEZA", "49", "USO E CONSUMO", 0, 18, "NORMAL", null)
    ],
    produtos: /* @__PURE__ */ new Map([
      ["7891000000001", { codigo: "F-001", ncm: "22021000", cst: "04", icmsRe: 18, nome: "REFRIGERANTE" }],
      ["7891000039594", { codigo: "F-002", ncm: "22030000", cst: "04", icmsRe: 25, nome: "CERVEJA" }]
    ]),
    reforma: /* @__PURE__ */ new Map([
      ["22021000", { cst: "000", cClassTrib: "000001", ibs: 0.1, cbs: 0.9 }],
      ["22030000", { cst: "000", cClassTrib: "000001", ibs: 0.1, cbs: 0.9 }]
    ]),
    cst: /* @__PURE__ */ new Map([["01", { tributacao: "TRIBUTADO", aliquota: 4.5 }], ["04", { tributacao: "MONOFÁSICO", aliquota: 0 }], ["06", { tributacao: "ALÍQUOTA ZERO", aliquota: 0 }]]),
    ecf: {
      porNome: /* @__PURE__ */ new Map([
        [chaveNomeEcf("REFRIGERANTE COLA"), ecf("BEBIDAS", "22021000", "0300700", 18, "F", "04")],
        [chaveNomeEcf("CERVEJA LATA"), ecf("BEBIDAS", "22030000", "0302100", 25, "F", "04")],
        [chaveNomeEcf("MUSSARELA PECA"), ecf("FRIOS", "04061010", null, 12, "T12", "01")],
        [chaveNomeEcf("CAFE TORRADO E MOIDO"), ecf("MERCEARIA", "09012100", null, 7, "T07", "01")],
        [chaveNomeEcf("SUCO UVA INTEGRAL"), ecf("BEBIDAS", "20096100", "1701000", 18, "T18", "04")]
      ]),
      ambiguos: /* @__PURE__ */ new Set([chaveNomeEcf("CHOCOLATE AO LEITE")]),
      indisponivel: false
    }
  };
  function fiscalDoProduto({
    anterior,
    nome,
    codigoBarras,
    nomeGrupo,
    nomeSubgrupo,
    tabelas = TABELAS_EXEMPLO
  }) {
    const grupo = grupoParaFiscal(tabelas, nomeGrupo, nomeSubgrupo);
    const resultado = classificarFiscal(tabelas, { nome, codigoBarras, grupo });
    return { fiscal: aplicarResultadoFiscal(anterior, resultado), resultado, grupo, margemPadrao: margemPadraoDoGrupo(tabelas, grupo) };
  }
  return __toCommonJS(fiscal_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzProdutoFiscal = regras;
})(typeof window !== 'undefined' ? window : globalThis);
