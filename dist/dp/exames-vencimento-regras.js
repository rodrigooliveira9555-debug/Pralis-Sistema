/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/dp/exames-vencimento.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-dp.mjs
 * Exames ocupacionais: vencimento do periódico (ASO ou periodicidade do cargo) e situação do aviso.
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

  // servidor/shared/src/dp/exames-vencimento.ts
  var exames_vencimento_exports = {};
  __export(exames_vencimento_exports, {
    ROTULO_VENCIMENTO: () => ROTULO_VENCIMENTO,
    examesQueValem: () => examesQueValem,
    situacaoVencimento: () => situacaoVencimento,
    somarMeses: () => somarMeses,
    venceEm: () => venceEm
  });
  function somarMeses(iso, meses) {
    const [a, m, d] = iso.split("-").map(Number);
    const total = a * 12 + (m - 1) + meses;
    const ano = Math.floor(total / 12);
    const mes = total % 12 + 1;
    const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
    return `${ano}-${String(mes).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
  }
  function venceEm(exame, periodicidadeMeses) {
    if (exame.tipo === "demissional" || exame.resultado !== "apto") return null;
    if (exame.proximoPeriodico) return exame.proximoPeriodico;
    if (!exame.data || !periodicidadeMeses) return null;
    return somarMeses(exame.data, periodicidadeMeses);
  }
  function situacaoVencimento(vence, hoje, antecedenciaDias) {
    if (vence < hoje) return "vencido";
    const [a, m, d] = hoje.split("-").map(Number);
    const limite = new Date(Date.UTC(a, m - 1, d + antecedenciaDias)).toISOString().slice(0, 10);
    return vence <= limite ? "a_vencer" : "em_dia";
  }
  var ROTULO_VENCIMENTO = {
    vencido: "Vencido",
    a_vencer: "A vencer",
    em_dia: "Em dia"
  };
  function examesQueValem(doCargo, daVaga, cargoDoPosto) {
    return daVaga && cargoDoPosto && daVaga.cargoChave === cargoDoPosto ? daVaga : doCargo ?? null;
  }
  return __toCommonJS(exames_vencimento_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzExamesVencimentoRegras = regras;
})(typeof window !== 'undefined' ? window : globalThis);
