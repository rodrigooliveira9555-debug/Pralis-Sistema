/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/dp/uniformes-devolucao.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-dp.mjs
 * Uniformes: devolução com estado, destino, motivo, contestação e o texto do valor sugerido (bloco 07c).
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

  // servidor/shared/src/dp/uniformes-devolucao.ts
  var uniformes_devolucao_exports = {};
  __export(uniformes_devolucao_exports, {
    AJUDA_ESTADO: () => AJUDA_ESTADO,
    CONTESTACAO_MAX: () => CONTESTACAO_MAX,
    DESTINOS: () => DESTINOS,
    ESTADOS: () => ESTADOS,
    MOTIVO_MAX: () => MOTIVO_MAX,
    MOTIVO_MIN: () => MOTIVO_MIN,
    ROTULO_DESTINO: () => ROTULO_DESTINO,
    ROTULO_ESTADO: () => ROTULO_ESTADO,
    bloqueio: () => bloqueio,
    chaveDoPercentual: () => chaveDoPercentual,
    errosDoItem: () => errosDoItem,
    letras: () => letras,
    pedeMotivo: () => pedeMotivo,
    textoDoSugerido: () => textoDoSugerido,
    valorSugerido: () => valorSugerido,
    voltaAoEstoque: () => voltaAoEstoque
  });
  var ESTADOS = ["novo", "seminovo", "usado", "danificado", "nao_devolvido"];
  var DESTINOS = ["estoque", "conserto", "descarte", "apuracao"];
  var ROTULO_ESTADO = {
    novo: "Novo",
    seminovo: "Seminovo",
    usado: "Usado",
    danificado: "Danificado",
    nao_devolvido: "Não devolvido"
  };
  var AJUDA_ESTADO = {
    novo: "Nunca usado, com etiqueta ou embalagem",
    seminovo: "Pouco usado, sem desgaste aparente",
    usado: "Desgaste de uso, ainda utilizável",
    danificado: "Rasgado, manchado, sem botão, zíper quebrado",
    nao_devolvido: "A peça não voltou para a empresa"
  };
  var ROTULO_DESTINO = {
    estoque: "Volta ao estoque",
    conserto: "Conserto",
    descarte: "Descarte",
    apuracao: "Em apuração"
  };
  var MOTIVO_MIN = 10;
  var MOTIVO_MAX = 500;
  var CONTESTACAO_MAX = 500;
  var PEDE_MOTIVO = /* @__PURE__ */ new Set(["danificado", "nao_devolvido"]);
  var pedeMotivo = (estado) => PEDE_MOTIVO.has(estado ?? "");
  var voltaAoEstoque = (item) => !item.estado || item.destino === "estoque";
  var letras = (texto) => [...texto].length;
  function errosDoItem(item, nome) {
    const erros = [];
    const estado = item.estado ?? "";
    if (!ESTADOS.includes(estado)) {
      erros.push("Informe o estado de " + nome + ".");
      return erros;
    }
    if (estado === "nao_devolvido") {
      if (item.destino) erros.push(nome + " não devolvido não tem destino.");
    } else if (!DESTINOS.includes(item.destino ?? "")) erros.push("Informe o destino de " + nome + ".");
    const motivo = (item.motivo ?? "").trim();
    if (pedeMotivo(estado)) {
      if (letras(motivo) < MOTIVO_MIN) erros.push("Motivo de " + nome + " com pelo menos " + MOTIVO_MIN + " letras.");
      else if (letras(motivo) > MOTIVO_MAX) erros.push("Motivo de " + nome + " com até " + MOTIVO_MAX + " letras.");
    } else if (motivo) erros.push("Só danificado e não devolvido têm motivo.");
    const contestacao = (item.contestacao ?? "").trim();
    if (contestacao) {
      if (!pedeMotivo(estado)) erros.push("Só danificado e não devolvido têm contestação.");
      else if (letras(contestacao) > CONTESTACAO_MAX) erros.push("Contestação de " + nome + " com até " + CONTESTACAO_MAX + " letras.");
    }
    return erros;
  }
  function chaveDoPercentual(estado) {
    if (estado === "danificado") return "desconto_uniforme_danificado_pct";
    if (estado === "nao_devolvido") return "desconto_uniforme_nao_devolvido_pct";
    return null;
  }
  var VALOR_MAXIMO = 2147483647;
  function valorSugerido(vendaCentavos, quantidade, percentual) {
    if (!Number.isInteger(vendaCentavos) || vendaCentavos <= 0) return null;
    const valor = Math.round(vendaCentavos * quantidade * percentual / 100);
    return valor > VALOR_MAXIMO ? null : valor;
  }
  function bloqueio(origem) {
    if (!origem) return "sem entrega de origem";
    if (origem.status === "CANCELADO") return "a entrega de origem foi cancelada";
    if (origem.type !== "ENTREGUE") return "a origem não é uma entrega";
    if (!origem.termoAssinadoEm) return "termo da entrega não assinado";
    return null;
  }
  function textoDoSugerido(item, origem, dinheiro) {
    if (!pedeMotivo(item.estado)) return null;
    const pct = item.percentualSugerido;
    const contestado = (item.contestacao ?? "").trim() ? "Em contestação pelo colaborador. " : "";
    const motivo = bloqueio(origem);
    if (motivo) return contestado + "Desconto bloqueado: " + motivo + ".";
    if (item.valorSugerido === null || item.valorSugerido === void 0) return contestado + "Sem valor de venda cadastrado para sugerir (" + (pct ?? 0) + "%).";
    return contestado + "Valor sugerido para apuração: " + dinheiro(item.valorSugerido) + " (" + (pct ?? 0) + "% do valor de venda). Não é desconto automático.";
  }
  return __toCommonJS(uniformes_devolucao_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzUniformDevolucao = regras;
})(typeof window !== 'undefined' ? window : globalThis);
