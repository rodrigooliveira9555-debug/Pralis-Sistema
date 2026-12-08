/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/dp/uniformes-epi.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-dp.mjs
 * Uniformes: EPI com nº e validade do CA, situação do CA na data e o aviso da entrega (bloco 07d; vencido só avisa).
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

  // servidor/shared/src/dp/uniformes-epi.ts
  var uniformes_epi_exports = {};
  __export(uniformes_epi_exports, {
    CATEGORIA_EPI: () => CATEGORIA_EPI,
    CA_REGEX: () => CA_REGEX,
    DIAS_AVISO: () => DIAS_AVISO,
    MSG_JUNTOS: () => MSG_JUNTOS,
    MSG_NUMERO: () => MSG_NUMERO,
    avisoDaEntrega: () => avisoDaEntrega,
    dataBr: () => dataBr,
    ehEpi: () => ehEpi,
    errosDoCa: () => errosDoCa,
    linhaDoComprovante: () => linhaDoComprovante,
    situacaoDoCa: () => situacaoDoCa,
    textoDoCa: () => textoDoCa
  });
  var CATEGORIA_EPI = "EPI";
  var CA_REGEX = /^[0-9]{1,6}$/;
  var DIAS_AVISO = 30;
  var ehEpi = (categoria) => categoria === CATEGORIA_EPI;
  var dia = (iso) => {
    const [a = 0, m = 1, d = 1] = iso.split("-").map(Number);
    return Date.UTC(a, m - 1, d) / 864e5;
  };
  var dataBr = (iso) => iso.split("-").reverse().join("/");
  var MSG_NUMERO = "O nº do CA tem só números, até 6 dígitos.";
  var MSG_JUNTOS = "Informe o nº do CA e a validade juntos, ou deixe os dois vazios.";
  function errosDoCa(ca) {
    const erros = [];
    if (ca.caNumero !== null && !CA_REGEX.test(ca.caNumero)) erros.push(MSG_NUMERO);
    if (ca.caNumero === null !== (ca.caValidade === null)) erros.push(MSG_JUNTOS);
    return erros;
  }
  function situacaoDoCa(ca, data) {
    if (!ca?.caNumero || !ca.caValidade) return "sem_ca";
    const faltam = dia(ca.caValidade) - dia(data);
    if (faltam < 0) return "vencido";
    return faltam <= DIAS_AVISO ? "vence_em_breve" : "valido";
  }
  function textoDoCa(ca, data) {
    const s = situacaoDoCa(ca, data);
    if (s === "sem_ca" || !ca?.caNumero || !ca.caValidade) return "Sem CA cadastrado";
    const validade = dataBr(ca.caValidade);
    if (s === "vencido") return `CA ${ca.caNumero} · vencido em ${validade}`;
    if (s === "vence_em_breve") return `CA ${ca.caNumero} · vence em ${validade}`;
    return `CA ${ca.caNumero} · válido até ${validade}`;
  }
  function avisoDaEntrega(nome, ca, data) {
    const s = situacaoDoCa(ca, data);
    if (s === "sem_ca") return `${nome} é EPI e está sem CA cadastrado. Falta cadastrar o nº e a validade em Controle de estoque.`;
    if (s === "vencido") return `${nome}: o CA ${ca.caNumero} venceu em ${dataBr(ca.caValidade)}. A entrega não é bloqueada; confira se a peça foi comprada com o CA válido.`;
    if (s === "vence_em_breve") return `${nome}: o CA ${ca.caNumero} vence em ${dataBr(ca.caValidade)}.`;
    return null;
  }
  var linhaDoComprovante = (ca) => ca?.caNumero ? `◦ EPI · CA nº ${ca.caNumero} (cadastro atual da peça)` : "◦ EPI · sem CA cadastrado";
  return __toCommonJS(uniformes_epi_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzUniformEpi = regras;
})(typeof window !== 'undefined' ? window : globalThis);
