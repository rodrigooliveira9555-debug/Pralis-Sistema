/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/salario-minimo.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-salario-minimo.mjs
 * Salário Mínimo Vigente: validar, o vigente do dia, o alerta do fim previsto e percentual ↔ valor, escritos uma vez; usados pelo contrato do site antigo e pela tela nova.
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

  // servidor/shared/src/salario-minimo.ts
  var salario_minimo_exports = {};
  __export(salario_minimo_exports, {
    alerta: () => alerta,
    contador: () => contador,
    daLista: () => daLista,
    dataIsoValida: () => dataIsoValida,
    hojeNoNegocio: () => hojeNoNegocio,
    ordenados: () => ordenados,
    percentualDoValor: () => percentualDoValor,
    resposta: () => resposta,
    situacao: () => situacao,
    validar: () => validar,
    valorDoPercentual: () => valorDoPercentual,
    vigente: () => vigente
  });
  var dataIsoValida = (v) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof v === "string" ? v : "");
    if (!m) return false;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
  };
  function hojeNoNegocio(agora = /* @__PURE__ */ new Date()) {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
  }
  function validar(item, lista) {
    if (!item || !(Number.isInteger(item.valorCentavos) && item.valorCentavos > 0)) return "Informe o valor do salário mínimo.";
    if (!dataIsoValida(item.inicio)) return "Informe a data de início da vigência: use DD/MM/AA.";
    const outros = (lista || []).filter((x) => x.id !== item.id);
    if (outros.some((x) => x.inicio === item.inicio)) return "Já existe um valor com esta data de início.";
    if (item.ano != null) {
      if (!(Number.isInteger(item.ano) && item.ano >= 2e3 && item.ano <= 2100)) return "Informe o ano de referência com quatro números.";
      if (outros.some((x) => x.ano === item.ano)) return "Já existe um valor para o ano de " + item.ano + ".";
    }
    if (item.fim) {
      if (!dataIsoValida(item.fim)) return "Confira a data de fim da vigência: use DD/MM/AA.";
      if (item.fim < item.inicio) return "O fim da vigência não pode ser antes do início.";
    }
    return "";
  }
  function vigente(lista, hojeIso) {
    const validos = (lista || []).filter(
      (x) => x && Number.isInteger(x.valorCentavos) && x.valorCentavos > 0 && dataIsoValida(x.inicio) && x.inicio <= hojeIso
    );
    return [...validos].sort((a, b) => a.inicio < b.inicio ? 1 : -1)[0] || null;
  }
  function alerta(lista, hojeIso) {
    const v = vigente(lista, hojeIso);
    if (!v || !dataIsoValida(v.fim) || v.fim >= hojeIso) return "";
    return "A vigência do salário mínimo" + (v.ano ? " de " + v.ano : "") + " terminou em " + v.fim.slice(8, 10) + "/" + v.fim.slice(5, 7) + "/" + v.fim.slice(0, 4) + ". Cadastre o novo valor: até lá, o sistema continua usando o anterior.";
  }
  function situacao(item, vig, hojeIso) {
    return vig && vig.id === item.id ? "Vigente" : item.inicio > hojeIso ? "Futuro" : "Anterior";
  }
  var ordenados = (lista) => [...lista].sort((a, b) => a.inicio < b.inicio ? 1 : -1);
  function valorDoPercentual(salarioCentavos, percentual) {
    if (!(Number.isInteger(salarioCentavos) && salarioCentavos > 0) || !(typeof percentual === "number" && percentual > 0))
      return null;
    return Math.round(salarioCentavos * percentual / 100);
  }
  function percentualDoValor(valorCentavos, salarioCentavos) {
    if (!(Number.isInteger(salarioCentavos) && salarioCentavos > 0) || !(Number.isInteger(valorCentavos) && valorCentavos > 0))
      return null;
    return Math.round(valorCentavos / salarioCentavos * 1e4) / 100;
  }
  var contador = (n) => n + (n === 1 ? " valor cadastrado" : " valores cadastrados");
  function daLista(bruto) {
    if (!Array.isArray(bruto)) return [];
    return bruto.filter(
      (x) => !!x && typeof x === "object" && typeof x.id === "string" && typeof x.inicio === "string"
    );
  }
  function resposta(bruto, hojeIso, podeEditar) {
    const lista = daLista(bruto);
    const vig = vigente(lista, hojeIso);
    return {
      hoje: hojeIso,
      itens: ordenados(lista).map((x) => ({ ...x, situacao: situacao(x, vig, hojeIso) })),
      vigente: vig,
      alerta: alerta(lista, hojeIso),
      podeEditar
    };
  }
  return __toCommonJS(salario_minimo_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzSalarioMinimoDominio = regras;
})(typeof window !== 'undefined' ? window : globalThis);
