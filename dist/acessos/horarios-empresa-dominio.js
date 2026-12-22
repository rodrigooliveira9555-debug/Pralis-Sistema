/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/horarios-empresa.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-horarios-empresa.mjs
 * Horários Empresa: o quadro dos dias × turnos (normalizar, validar, copiar, texto), escrito uma vez; usado pelo Caixa, Horários dos Caixas, Organograma e Feriados.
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

  // servidor/shared/src/horarios-empresa.ts
  var horarios_empresa_exports = {};
  __export(horarios_empresa_exports, {
    DIAS: () => DIAS,
    HORA: () => HORA,
    TURNOS: () => TURNOS,
    copiar: () => copiar,
    diasComHorario: () => diasComHorario,
    faixaPreenchida: () => faixaPreenchida,
    nomeDoDia: () => nomeDoDia,
    nomeDoTurno: () => nomeDoTurno,
    normalizar: () => normalizar,
    paraSalvar: () => paraSalvar,
    problemaDaFaixa: () => problemaDaFaixa,
    temHorario: () => temHorario,
    texto: () => texto,
    validar: () => validar,
    vazio: () => vazio
  });
  var DIAS = [
    ["1", "S", "Segunda-feira"],
    ["2", "T", "Terça-feira"],
    ["3", "Q", "Quarta-feira"],
    ["4", "Q", "Quinta-feira"],
    ["5", "S", "Sexta-feira"],
    ["6", "S", "Sábado"],
    ["0", "D", "Domingo"],
    ["feriado", "F", "Feriado"]
  ];
  var TURNOS = [
    ["m", "M", "Manhã"],
    ["t", "T", "Tarde"],
    ["f", "F", "Funcionamento"]
  ];
  var HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
  var faixaVazia = () => ({ abre: "", fecha: "" });
  var diaVazio = () => ({ m: faixaVazia(), t: faixaVazia(), f: faixaVazia() });
  var nomeDoDia = (k) => DIAS.find((d) => d[0] === k)?.[2] ?? "";
  var nomeDoTurno = (k) => TURNOS.find((t) => t[0] === k)?.[2] ?? "";
  function vazio() {
    const dias = {};
    DIAS.forEach(([k]) => {
      dias[k] = diaVazio();
    });
    return { version: 1, dias };
  }
  var objeto = (v) => v && typeof v === "object" ? v : {};
  function normalizar(doc) {
    const saida = vazio();
    const d = objeto(doc);
    const dias = objeto(d["dias"]);
    const lim = (v) => {
      const s = String(v == null ? "" : v).trim();
      return HORA.test(s) ? s : "";
    };
    DIAS.forEach(
      ([k]) => TURNOS.forEach(([t]) => {
        const f = objeto(objeto(dias[k])[t]);
        saida.dias[k][t] = { abre: lim(f["abre"]), fecha: lim(f["fecha"]) };
      })
    );
    if (typeof d["atualizadoEm"] === "string") saida.atualizadoEm = d["atualizadoEm"];
    return saida;
  }
  var faixaPreenchida = (f) => Boolean(f && (f.abre || f.fecha));
  var temHorario = (dia) => TURNOS.some(([t]) => faixaPreenchida(dia?.[t]));
  var diasComHorario = (doc) => DIAS.filter(([k]) => temHorario(normalizar(doc).dias[k])).length;
  function texto(f) {
    if (!f || !f.abre || !f.fecha) return "—";
    return f.abre + " às " + f.fecha + (f.fecha < f.abre ? " (dia seguinte)" : "");
  }
  function problemaDaFaixa(f) {
    if (!f || !faixaPreenchida(f)) return "";
    if (!f.abre || !f.fecha) return "incompleta";
    if (!HORA.test(f.abre) || !HORA.test(f.fecha)) return "formato";
    if (f.abre === f.fecha) return "igual";
    return "";
  }
  function validar(doc) {
    const d = objeto(objeto(doc)["dias"]);
    for (const [k] of DIAS) {
      for (const [t] of TURNOS) {
        const p = problemaDaFaixa(objeto(d[k])[t]);
        const onde = nomeDoDia(k) + ", " + nomeDoTurno(t);
        if (p === "incompleta") return onde + ": informe a hora de abrir e a de fechar (ou deixe as duas vazias).";
        if (p === "formato") return onde + ": use horas de 00:00 a 23:59.";
        if (p === "igual") return onde + ": a hora de abrir e a de fechar não podem ser iguais.";
      }
    }
    return "";
  }
  function copiar(doc, de, para) {
    const saida = normalizar(doc);
    const origem = saida.dias[de];
    if (!origem) return saida;
    (para || []).forEach((k) => {
      if (k === de || !saida.dias[k]) return;
      saida.dias[k] = { m: { ...origem.m }, t: { ...origem.t }, f: { ...origem.f } };
    });
    return saida;
  }
  function paraSalvar(doc, agoraIso) {
    const n = normalizar(doc);
    return { version: 1, dias: n.dias, atualizadoEm: agoraIso || n.atualizadoEm || "" };
  }
  return __toCommonJS(horarios_empresa_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzHorariosEmpresaDominio = regras;
})(typeof window !== 'undefined' ? window : globalThis);
