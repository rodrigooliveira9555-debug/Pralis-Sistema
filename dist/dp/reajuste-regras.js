/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/dp/reajuste.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-reajuste.mjs
 * Regras do reajuste coletivo (data repetida, retroativa, redução bloqueada, centavos), escritas uma vez.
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

  // servidor/shared/src/dp/reajuste.ts
  var reajuste_exports = {};
  __export(reajuste_exports, {
    CHAVE_SALARIOS: () => CHAVE_SALARIOS,
    aplicarPercentual: () => aplicarPercentual,
    avisosDaData: () => avisosDaData,
    dataBr: () => dataBr,
    formatarCentavos: () => formatarCentavos,
    lerHistorico: () => lerHistorico,
    lerPercentual: () => lerPercentual,
    lerReais: () => lerReais,
    reaisDe: () => reaisDe,
    salarioVigente: () => salarioVigente,
    validarReajuste: () => validarReajuste
  });
  var CHAVE_SALARIOS = "cicluz-salarios-vigencias-v1";
  var DATA = /^\d{4}-\d{2}-\d{2}$/;
  var dataBr = (iso) => iso.split("-").reverse().join("/");
  function reaisDe(centavos) {
    return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  }
  function lerHistorico(valor) {
    if (!valor) return [];
    let dados;
    try {
      dados = JSON.parse(valor);
    } catch {
      return [];
    }
    if (!Array.isArray(dados)) return [];
    return dados.flatMap((bruto) => {
      const item = bruto;
      if (!item || typeof item.start !== "string" || !Array.isArray(item.values)) return [];
      return [item];
    });
  }
  function salarioVigente(historico, chave, nome, data) {
    let escolhido = null;
    for (const item of historico) {
      if (!item.start || item.start > data) continue;
      const achado = item.values.find((v) => v.key === chave && v.nome === nome);
      if (achado && Number.isFinite(achado.valor) && (!escolhido || item.start >= escolhido.inicio))
        escolhido = { inicio: item.start, centavos: Math.round(achado.valor * 100) };
    }
    return escolhido;
  }
  function lerReais(texto) {
    const bruto = texto.trim().replace(/\s|R\$/g, "");
    if (!bruto) return null;
    const normal = bruto.includes(",") ? bruto.replace(/\./g, "").replace(",", ".") : bruto;
    if (!/^\d+(\.\d{1,2})?$/.test(normal)) return null;
    const centavos = Math.round(Number(normal) * 100);
    return centavos > 0 ? centavos : null;
  }
  function lerPercentual(texto) {
    const bruto = texto.trim().replace("%", "").trim();
    const m = /^(\d{1,3})(?:[.,](\d{1,2}))?$/.exec(bruto);
    if (!m) return null;
    const centesimos = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
    return centesimos > 0 && centesimos <= 1e4 ? centesimos : null;
  }
  function aplicarPercentual(centavos, centesimosDePonto) {
    return Math.floor((centavos * (1e4 + centesimosDePonto) + 5e3) / 1e4);
  }
  function formatarCentavos(centavos) {
    return (centavos / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function avisosDaData(inicio, hoje, historico) {
    if (!DATA.test(inicio)) return [];
    const avisos = [];
    if (inicio < hoje) avisos.push(`Retroativa: começa em ${dataBr(inicio)}, antes de hoje. Confira a folha dos meses desde essa data.`);
    const depois = historico.filter((h) => h.start > inicio).map((h) => h.start).sort();
    if (depois.length)
      avisos.push(`Já existe atualização a partir de ${dataBr(depois[0])}: ela continua valendo da data dela em diante.`);
    return avisos;
  }
  function validarReajuste(entrada) {
    const { inicio, hoje, historico } = entrada;
    const avisos = [];
    const falha = (erro, errosPorCargo2 = {}) => ({
      ok: false,
      erro,
      errosPorCargo: errosPorCargo2,
      avisos
    });
    if (!DATA.test(inicio)) return falha("Informe o início da vigência.");
    if (historico.some((h) => h.start === inicio))
      return falha(`Já existe uma atualização com início em ${dataBr(inicio)}. O que já foi gravado não muda: escolha outra data.`);
    avisos.push(...avisosDaData(inicio, hoje, historico));
    const preenchidas = entrada.linhas.filter((l) => l.texto.trim());
    if (!preenchidas.length) return falha("Preencha o novo salário de pelo menos um cargo.");
    const errosPorCargo = {};
    const values = [];
    for (const linha of preenchidas) {
      const centavos = lerReais(linha.texto);
      if (centavos === null) {
        errosPorCargo[linha.chave] = "Valor inválido: use reais e centavos (ex.: 1.759,74).";
        continue;
      }
      const vigente = salarioVigente(historico, linha.chave, linha.nome, inicio);
      if (vigente && centavos < vigente.centavos) {
        errosPorCargo[linha.chave] = `Menor que o salário de ${dataBr(vigente.inicio)} (${reaisDe(vigente.centavos)}). Redução de salário não é permitida (CF art. 7º, VI).`;
        continue;
      }
      values.push({ key: linha.chave, nome: linha.nome, valor: centavos / 100 });
    }
    if (Object.keys(errosPorCargo).length) {
      const n = Object.keys(errosPorCargo).length;
      return falha(n === 1 ? "Confira o cargo marcado." : `Confira os ${n} cargos marcados.`, errosPorCargo);
    }
    return { ok: true, atualizacao: { start: inicio, note: entrada.observacao.trim(), values }, avisos };
  }
  return __toCommonJS(reajuste_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzReajusteRegras = regras;
})(typeof window !== 'undefined' ? window : globalThis);
