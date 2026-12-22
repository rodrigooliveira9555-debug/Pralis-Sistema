/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/feriados.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-feriados.mjs
 * Feriados da empresa: data real, ativos, o do dia, validação e a separação das escalas, escritos uma vez; usados pelo Caixa, Cadastros e a tela nova.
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

  // servidor/shared/src/feriados.ts
  var feriados_exports = {};
  __export(feriados_exports, {
    ativos: () => ativos,
    contador: () => contador,
    dataValida: () => dataValida,
    isoDe: () => isoDe,
    noDia: () => noDia,
    ordenados: () => ordenados,
    planoDeSeparacao: () => planoDeSeparacao,
    porAno: () => porAno,
    validar: () => validar
  });
  var DATA = /^(\d{4})-(\d{2})-(\d{2})$/;
  function dataValida(iso) {
    const m = DATA.exec(String(iso || ""));
    if (!m) return false;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]);
  }
  var ativos = (lista) => (Array.isArray(lista) ? lista : []).filter((h) => Boolean(h && !h.cancelledAt));
  var ordenados = (lista) => ativos(lista).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  var noDia = (lista, iso) => ativos(lista).find((h) => h.date === iso) || null;
  var isoDe = (data) => data.getFullYear() + "-" + String(data.getMonth() + 1).padStart(2, "0") + "-" + String(data.getDate()).padStart(2, "0");
  function validar(h, lista, ignorarId) {
    const nome = String(h && h.name || "").trim();
    if (!dataValida(h && h.date)) return "Informe a data do feriado (DD/MM/AA).";
    if (nome.length < 2) return "Informe o nome do feriado.";
    if (nome.length > 60) return "O nome do feriado tem no máximo 60 letras.";
    const outro = ativos(lista).find((x) => x.date === h.date && x.id !== ignorarId);
    if (outro) return "Já existe um feriado nesta data: " + outro.name + ".";
    return "";
  }
  function planoDeSeparacao(doDes, daEmpresa) {
    const ids = new Set((Array.isArray(daEmpresa) ? daEmpresa : []).filter(Boolean).map((h) => h.id));
    const datasAtivas = new Set(ativos(daEmpresa).map((h) => h.date));
    const copiar = [];
    (Array.isArray(doDes) ? doDes : []).filter((h) => h && h.id && h.date).forEach((h) => {
      if (ids.has(h.id)) return;
      if (!h.cancelledAt) {
        if (datasAtivas.has(h.date)) return;
        datasAtivas.add(h.date);
      }
      ids.add(h.id);
      copiar.push({ ...h });
    });
    const retirarIds = (Array.isArray(doDes) ? doDes : []).filter((h) => h && h.id && String(h.origem || "").startsWith("carga-")).map((h) => h.id);
    return { copiar, retirarIds };
  }
  function porAno(lista) {
    const m = /* @__PURE__ */ new Map();
    ordenados(lista).forEach((x) => {
      const ano = String(x.date).slice(0, 4);
      m.set(ano, [...m.get(ano) ?? [], x]);
    });
    return [...m.entries()];
  }
  var contador = (n, ano) => n + (n === 1 ? " feriado" : " feriados") + (ano ? " em " + ano : " cadastrados");
  return __toCommonJS(feriados_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzFeriadosDominio = regras;
})(typeof window !== 'undefined' ? window : globalThis);
