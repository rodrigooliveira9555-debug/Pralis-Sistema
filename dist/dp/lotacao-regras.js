/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/dp/lotacao.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-dp.mjs
 * Quadro de Lotação: ocupados por posto, situação da linha e o quadro por lugar.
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

  // servidor/shared/src/dp/lotacao.ts
  var lotacao_exports = {};
  __export(lotacao_exports, {
    montarQuadro: () => montarQuadro,
    ocupadasPorPosto: () => ocupadasPorPosto,
    situacaoDaLinha: () => situacaoDaLinha
  });
  function ocupadasPorPosto(colaboradores) {
    const conta = /* @__PURE__ */ new Map();
    for (const c of colaboradores) {
      if (c.situacao !== "ativo" || !c.posto) continue;
      conta.set(c.posto.postoId, (conta.get(c.posto.postoId) ?? 0) + 1);
    }
    return conta;
  }
  function situacaoDaLinha(previstas, ocupadas) {
    if (previstas === 0 && ocupadas === 0) return { situacao: "sem-vaga", diferenca: 0 };
    if (ocupadas < previstas) return { situacao: "falta", diferenca: previstas - ocupadas };
    if (ocupadas > previstas) return { situacao: "acima", diferenca: ocupadas - previstas };
    return { situacao: "completo", diferenca: 0 };
  }
  function montarQuadro(lugares, postos, ocupadas) {
    const porId = new Map(lugares.map((l) => [l.id, l]));
    const filhos = /* @__PURE__ */ new Map();
    for (const l of lugares) filhos.set(l.paiId, [...filhos.get(l.paiId) ?? [], l]);
    for (const lista of filhos.values()) lista.sort((a, b) => a.ordem - b.ordem);
    const emOrdem = [];
    const andar = (pai) => (filhos.get(pai) ?? []).forEach((l) => (emOrdem.push(l), andar(l.id)));
    andar(null);
    const caminho = (l) => {
      const nomes = [];
      for (let x = l; x; x = x.paiId ? porId.get(x.paiId) : void 0) nomes.unshift(x.nome);
      return nomes.join(" › ");
    };
    const grupos = [];
    for (const lugar of emOrdem) {
      const doLugar = postos.filter((p) => p.localId === lugar.id);
      if (!doLugar.length) continue;
      const linhas = doLugar.map((posto) => {
        const n = ocupadas.get(posto.id) ?? 0;
        return { posto, ocupadas: n, ...situacaoDaLinha(posto.vagasPrevistas, n) };
      });
      grupos.push({ lugar, caminho: caminho(lugar), linhas });
    }
    const resumo = { previstas: 0, ocupadas: 0, faltam: 0, acima: 0 };
    for (const { linhas } of grupos)
      for (const l of linhas) {
        resumo.previstas += l.posto.vagasPrevistas;
        resumo.ocupadas += l.ocupadas;
        if (l.situacao === "falta") resumo.faltam += l.diferenca;
        if (l.situacao === "acima") resumo.acima += l.diferenca;
      }
    return { grupos, resumo };
  }
  return __toCommonJS(lotacao_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzLotacaoRegras = regras;
})(typeof window !== 'undefined' ? window : globalThis);
