/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/dp/experiencia-regras.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-dp.mjs
 * Contrato de experiência: prazos (1ª etapa e prorrogação, até 90 dias), situação e aviso de vencimento (P-89).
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

  // servidor/shared/src/dp/experiencia-regras.ts
  var experiencia_regras_exports = {};
  __export(experiencia_regras_exports, {
    DURACOES_EXPERIENCIA: () => DURACOES_EXPERIENCIA,
    LIMITE_EXPERIENCIA_DIAS: () => LIMITE_EXPERIENCIA_DIAS,
    diasAte: () => diasAte,
    errosDaExperiencia: () => errosDaExperiencia,
    prazosDaExperiencia: () => prazosDaExperiencia,
    situacaoDaExperiencia: () => situacaoDaExperiencia,
    somarDias: () => somarDias
  });
  var LIMITE_EXPERIENCIA_DIAS = 90;
  var DURACOES_EXPERIENCIA = [
    { dias: 90, primeira: 45, texto: "45 + 45 dias" },
    { dias: 60, primeira: 30, texto: "30 + 30 dias" },
    { dias: 30, primeira: 30, texto: "30 dias, sem prorrogação" }
  ];
  var dia = (iso2) => Date.UTC(Number(iso2.slice(0, 4)), Number(iso2.slice(5, 7)) - 1, Number(iso2.slice(8, 10)));
  var iso = (ms) => new Date(ms).toISOString().slice(0, 10);
  var somarDias = (data, dias) => iso(dia(data) + dias * 864e5);
  var diasAte = (a, b) => Math.round((dia(b) - dia(a)) / 864e5);
  function prazosDaExperiencia(x) {
    const fimPrimeira = somarDias(x.inicio, x.primeiraEtapaDias - 1);
    const inicioProrrogacao = x.prorrogacaoDias > 0 ? somarDias(fimPrimeira, 1) : null;
    const fimProrrogacao = x.prorrogacaoDias > 0 ? somarDias(fimPrimeira, x.prorrogacaoDias) : null;
    return {
      fimPrimeira,
      inicioProrrogacao,
      fimProrrogacao,
      fim: fimProrrogacao ?? fimPrimeira,
      totalDias: x.primeiraEtapaDias + x.prorrogacaoDias
    };
  }
  function errosDaExperiencia(x) {
    const erros = [];
    if (!Number.isInteger(x.primeiraEtapaDias) || x.primeiraEtapaDias < 1) {
      erros.push("Informe a 1ª etapa em dias inteiros, a partir de 1.");
    }
    if (!Number.isInteger(x.prorrogacaoDias) || x.prorrogacaoDias < 0) {
      erros.push("A prorrogação precisa ser um número inteiro de dias (0 = sem prorrogação).");
    }
    if (!erros.length && x.primeiraEtapaDias + x.prorrogacaoDias > LIMITE_EXPERIENCIA_DIAS) {
      erros.push(
        `A soma das etapas (${x.primeiraEtapaDias + x.prorrogacaoDias} dias) passa do limite legal de ${LIMITE_EXPERIENCIA_DIAS} dias.`
      );
    }
    return erros;
  }
  var dataBR = (d) => d.slice(8, 10) + "/" + d.slice(5, 7) + "/" + d.slice(0, 4);
  var emDias = (n) => n === 0 ? "vence hoje" : n === 1 ? "falta 1 dia" : `faltam ${n} dias`;
  function situacaoDaExperiencia(x, hoje, avisoDias) {
    const p = prazosDaExperiencia(x);
    if (hoje < x.inicio) {
      return { ...p, etapa: "aguardando", venceEm: null, faltam: null, aviso: false, texto: "Começa em " + dataBR(x.inicio) + "." };
    }
    if (hoje <= p.fimPrimeira) {
      const faltam = diasAte(hoje, p.fimPrimeira);
      return {
        ...p,
        etapa: "primeira",
        venceEm: p.fimPrimeira,
        faltam,
        aviso: faltam < avisoDias,
        texto: "1ª etapa até " + dataBR(p.fimPrimeira) + " (" + emDias(faltam) + ")" + (p.fimProrrogacao ? "; prorrogação prevista até " + dataBR(p.fimProrrogacao) + "." : "; sem prorrogação.")
      };
    }
    if (p.fimProrrogacao && hoje <= p.fimProrrogacao) {
      const faltam = diasAte(hoje, p.fimProrrogacao);
      return {
        ...p,
        etapa: "prorrogacao",
        venceEm: p.fimProrrogacao,
        faltam,
        aviso: faltam < avisoDias,
        texto: "Prorrogação até " + dataBR(p.fimProrrogacao) + " (" + emDias(faltam) + ")."
      };
    }
    return { ...p, etapa: "encerrada", venceEm: null, faltam: null, aviso: false, texto: "Experiência encerrada em " + dataBR(p.fim) + "." };
  }
  return __toCommonJS(experiencia_regras_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzExperienciaRegras = regras;
})(typeof window !== 'undefined' ? window : globalThis);
