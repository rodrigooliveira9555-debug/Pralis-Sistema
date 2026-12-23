/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/agenda/mapa-layout.ts
 * Gerar de novo: node servidor/scripts/gerar-dominio-agenda.mjs
 * Posição dos nós do mapa mental (também usada pelo organograma multifuncional).
 */
(function (root) {
  'use strict';
"use strict";
var layout = (() => {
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

  // servidor/shared/src/agenda/mapa-layout.ts
  var mapa_layout_exports = {};
  __export(mapa_layout_exports, {
    ESTRUTURAS: () => ESTRUTURAS,
    calcular: () => calcular,
    quebrar: () => quebrar
  });
  var ESTRUTURAS = [
    ["mapa", "Mapa"],
    ["logico", "Lógico (à direita)"],
    ["organograma", "Organograma"],
    ["arvore", "Árvore"],
    ["linha", "Linha do tempo"]
  ];
  var soma = (ns) => ns.reduce((t, n) => t + n, 0);
  function calcular(raiz, estrutura = "mapa", { recolhidos = /* @__PURE__ */ new Set(), hgap = 56, vgap = 14 } = {}) {
    const filhos = (n) => recolhidos.has(n.id) ? [] : n.filhos ?? [];
    const nos = [];
    const ligacoes = [];
    const por = /* @__PURE__ */ new Map();
    const alturas = /* @__PURE__ */ new Map();
    const larguras = /* @__PURE__ */ new Map();
    const pos = (n, x2, y2, nivel, lado) => {
      const p = { id: n.id, no: n, x: x2, y: y2, w: n.w, h: n.h, nivel, lado };
      nos.push(p);
      por.set(n.id, p);
      return p;
    };
    const total = (medidas, gap) => soma(medidas) + gap * Math.max(0, medidas.length - 1);
    function altura(n) {
      const a2 = Math.max(n.h, total(filhos(n).map(altura), vgap));
      alturas.set(n.id, a2);
      return a2;
    }
    function largura(n, gap) {
      const l2 = Math.max(
        n.w,
        total(
          filhos(n).map((c) => largura(c, gap)),
          gap
        )
      );
      larguras.set(n.id, l2);
      return l2;
    }
    const a = (n) => alturas.get(n.id) ?? n.h;
    const l = (n) => larguras.get(n.id) ?? n.w;
    function horizontal(n, x2, topo, nivel, lado) {
      const p = pos(n, lado > 0 ? x2 : x2 - n.w, topo + (a(n) - n.h) / 2, nivel, lado);
      const f = filhos(n);
      let y2 = topo + (a(n) - total(f.map(a), vgap)) / 2;
      for (const c of f) {
        const pc = horizontal(c, lado > 0 ? p.x + p.w + hgap : p.x - hgap, y2, nivel + 1, lado);
        ligacoes.push({ de: n.id, para: c.id, tipo: "curva", x1: lado > 0 ? p.x + p.w : p.x, y1: p.y + p.h / 2, x2: lado > 0 ? pc.x : pc.x + pc.w, y2: pc.y + pc.h / 2 });
        y2 += a(c) + vgap;
      }
      return p;
    }
    function vertical(n, esquerda, y2, nivel, gap, vg) {
      const p = pos(n, esquerda + (l(n) - n.w) / 2, y2, nivel, 1);
      const f = filhos(n);
      let x2 = esquerda + (l(n) - total(f.map(l), gap)) / 2;
      for (const c of f) {
        const pc = vertical(c, x2, y2 + n.h + vg, nivel + 1, gap, vg);
        ligacoes.push({ de: n.id, para: c.id, tipo: "cotovelo-v", x1: p.x + p.w / 2, y1: p.y + p.h, x2: pc.x + pc.w / 2, y2: pc.y });
        x2 += l(c) + gap;
      }
      return p;
    }
    function degraus(n, x2, y2, nivel, recuo) {
      const p = pos(n, x2, y2, nivel, 1);
      let prox = y2 + n.h + vgap;
      for (const c of filhos(n)) {
        const topo = prox;
        prox = degraus(c, x2 + recuo, prox, nivel + 1, recuo);
        ligacoes.push({ de: n.id, para: c.id, tipo: "cotovelo-h", x1: p.x + Math.min(18, p.w / 2), y1: p.y + p.h, x2: x2 + recuo, y2: topo + c.h / 2 });
      }
      return prox;
    }
    if (estrutura === "organograma") {
      largura(raiz, 24);
      vertical(raiz, 0, 0, 0, 24, 48);
    } else if (estrutura === "arvore") {
      degraus(raiz, 0, 0, 0, 36);
    } else if (estrutura === "linha") {
      let anterior = pos(raiz, 0, 0, 0, 1);
      let x2 = anterior.w + hgap;
      const eixo = anterior.h / 2;
      for (const g of filhos(raiz)) {
        const inicio = nos.length;
        degraus(g, x2, eixo - g.h / 2, 1, 28);
        const pg = nos[inicio];
        const larguraGrupo = Math.max(...nos.slice(inicio).map((q) => q.x + q.w)) - x2;
        ligacoes.push({ de: anterior.id, para: g.id, tipo: "reta", x1: anterior.x + anterior.w, y1: eixo, x2: pg.x, y2: eixo, eixo: true });
        anterior = pg;
        x2 += Math.max(larguraGrupo, g.w) + hgap;
      }
    } else if (estrutura === "logico") {
      altura(raiz);
      horizontal(raiz, 0, 0, 0, 1);
    } else {
      const direita = [];
      const esquerda = [];
      let somaD = 0;
      let somaE = 0;
      for (const c of filhos(raiz)) {
        const alto = altura(c) + vgap;
        if (somaD <= somaE) {
          direita.push(c);
          somaD += alto;
        } else {
          esquerda.push(c);
          somaE += alto;
        }
      }
      const pr = pos(raiz, -raiz.w / 2, -raiz.h / 2, 0, 0);
      for (const [ramos, lado] of [
        [direita, 1],
        [esquerda, -1]
      ]) {
        let y2 = -total(ramos.map(a), vgap) / 2;
        for (const c of ramos) {
          const pc = horizontal(c, lado > 0 ? pr.x + pr.w + hgap * 1.4 : pr.x - hgap * 1.4, y2, 1, lado);
          ligacoes.push({ de: raiz.id, para: c.id, tipo: "curva", x1: pr.x + pr.w / 2, y1: 0, x2: lado > 0 ? pc.x : pc.x + pc.w, y2: pc.y + pc.h / 2 });
          y2 += a(c) + vgap;
        }
      }
    }
    const x = Math.min(...nos.map((p) => p.x));
    const y = Math.min(...nos.map((p) => p.y));
    return { nos, ligacoes, por, caixa: { x, y, w: Math.max(...nos.map((p) => p.x + p.w)) - x, h: Math.max(...nos.map((p) => p.y + p.h)) - y } };
  }
  function quebrar(texto, largura, medir, maxLinhas = 3) {
    const linhas = [];
    let atual = "";
    for (const p of String(texto || "").split(/\s+/).filter(Boolean)) {
      const teste = atual ? atual + " " + p : p;
      if (medir(teste) <= largura || !atual) atual = teste;
      else {
        linhas.push(atual);
        atual = p;
      }
    }
    if (atual) linhas.push(atual);
    const cortar = (l) => {
      let x = l;
      while (x.length > 1 && medir(x + "…") > largura) x = x.slice(0, -1);
      return x.replace(/\s+$/, "") + "…";
    };
    if (linhas.length > maxLinhas) return [...linhas.slice(0, maxLinhas - 1), cortar(linhas[maxLinhas - 1] ?? "")];
    return linhas.map((l) => medir(l) <= largura ? l : cortar(l));
  }
  return __toCommonJS(mapa_layout_exports);
})();
  const api = { ESTRUTURAS: layout.ESTRUTURAS, calcular: layout.calcular, quebrar: layout.quebrar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CicluzAgendaMapaLayout = api;
})(typeof window !== 'undefined' ? window : globalThis);
