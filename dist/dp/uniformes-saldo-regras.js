/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/dp/uniformes-saldo.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-dp.mjs
 * Uniformes: saldo do estoque, o que a pessoa tem, devolução e a conferência de cada lançamento (bloco 07a).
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

  // servidor/shared/src/dp/uniformes-saldo.ts
  var uniformes_saldo_exports = {};
  __export(uniformes_saldo_exports, {
    OUT: () => OUT,
    WITHDRAWN: () => WITHDRAWN,
    emptyState: () => emptyState,
    held: () => held,
    integrity: () => integrity,
    lowStock: () => lowStock,
    minimumOf: () => minimumOf,
    returnOrigins: () => returnOrigins,
    returnable: () => returnable,
    saleTotal: () => saleTotal,
    totals: () => totals,
    validDate: () => validDate,
    validateMovement: () => validateMovement
  });

  // servidor/shared/src/dp/uniformes-devolucao.ts
  var ESTADOS = ["novo", "seminovo", "usado", "danificado", "nao_devolvido"];
  var DESTINOS = ["estoque", "conserto", "descarte", "apuracao"];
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

  // servidor/shared/src/dp/uniformes-saldo.ts
  var OUT = /* @__PURE__ */ new Set(["VENDIDO", "ENTREGUE", "DESCARTADO"]);
  var WITHDRAWN = /* @__PURE__ */ new Set(["VENDIDO", "ENTREGUE"]);
  var TYPES = /* @__PURE__ */ new Set([...OUT, "DEVOLVIDO"]);
  var isoPattern = /^(\d{4})-(\d{2})-(\d{2})$/;
  function validDate(v) {
    const m = isoPattern.exec(v || "");
    if (!m || +m[1] < 1) return false;
    const y = +m[1], mo = +m[2], d = +m[3], leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
    return mo >= 1 && mo <= 12 && d >= 1 && d <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1];
  }
  var positiveInt = (n) => Number.isInteger(n) && n >= 1;
  var counted = (lista) => lista.filter((m) => m.status !== "CANCELADO");
  function emptyState() {
    return { version: 1, movements: [], purchases: [], stock: {}, references: {} };
  }
  function initialOf(stock, id) {
    const v = stock[id]?.initial;
    return Number.isInteger(v) && v >= 0 ? v : null;
  }
  function totals(state, uniformIds) {
    const out = {};
    for (const id of uniformIds) {
      const initial = initialOf(state.stock, id);
      out[id] = { initial, configured: initial !== null, COMPRADO: 0, VENDIDO: 0, ENTREGUE: 0, DEVOLVIDO: 0, DESCARTADO: 0, balance: initial || 0 };
    }
    for (const p of counted(state.purchases || []))
      for (const item of p.items) {
        const t = out[item.uniformId];
        if (!t) continue;
        t.COMPRADO += item.quantity;
        t.balance += item.quantity;
      }
    for (const m of counted(state.movements))
      for (const item of m.items) {
        const t = out[item.uniformId];
        if (!t) continue;
        if (m.type === "DEVOLVIDO") {
          if (!voltaAoEstoque(item)) continue;
          t.DEVOLVIDO += item.quantity;
          t.balance += item.quantity;
        } else {
          t[m.type] += item.quantity;
          t.balance -= item.quantity;
        }
      }
    return out;
  }
  function minimumOf(stock, id) {
    const v = stock?.[id]?.minimo;
    return Number.isInteger(v) && v >= 0 ? v : null;
  }
  function lowStock(t, minimo) {
    return minimo !== null && t.balance <= minimo;
  }
  function returnedAgainst(movements, originId, uniformId, skipId) {
    let n = 0;
    for (const m of counted(movements))
      if (m.id !== skipId && m.type === "DEVOLVIDO") {
        for (const item of m.items) if (item.returnOf === originId && item.uniformId === uniformId) n += item.quantity;
      }
    return n;
  }
  function held(movements, collaboratorId, uniformId, skipId) {
    let n = 0;
    for (const m of counted(movements))
      if (m.id !== skipId && m.collaboratorId === collaboratorId) {
        for (const item of m.items)
          if (item.uniformId === uniformId) {
            if (WITHDRAWN.has(m.type)) n += item.quantity;
            else if (m.type === "DEVOLVIDO") n -= item.quantity;
          }
      }
    return n;
  }
  function returnable(movements, originId, uniformId, skipId) {
    const origin = counted(movements).find((m) => m.id === originId);
    const item = origin?.items.find((i) => i.uniformId === uniformId);
    return item ? item.quantity - returnedAgainst(movements, originId, uniformId, skipId) : 0;
  }
  function returnOrigins(movements, collaboratorId, skipId) {
    return counted(movements).filter(
      (m) => m.id !== skipId && m.collaboratorId === collaboratorId && WITHDRAWN.has(m.type) && m.items.some((i) => returnable(movements, m.id, i.uniformId, skipId) > 0)
    );
  }
  function integrity(state, uniforms) {
    const errors = [], name = (id) => uniforms.find((u) => u.id === id)?.name || id, ids = uniforms.map((u) => u.id), t = totals(state, ids);
    for (const id of ids) if (t[id].balance < 0) errors.push({ uniformId: id, message: "Saldo de " + name(id) + " ficaria negativo (" + t[id].balance + ")." });
    const live = counted(state.movements);
    for (const m of live)
      if (m.type === "DEVOLVIDO")
        for (const item of m.items) {
          if (item.returnOf) {
            const origin = live.find((o) => o.id === item.returnOf);
            const original = origin?.items.find((i) => i.uniformId === item.uniformId);
            if (!origin || !original || origin.collaboratorId !== m.collaboratorId || !WITHDRAWN.has(origin.type))
              errors.push({ uniformId: item.uniformId, movementId: m.id, message: "A devolução de " + name(item.uniformId) + " perderia a movimentação de origem." });
            else if (returnedAgainst(state.movements, origin.id, item.uniformId) > original.quantity)
              errors.push({
                uniformId: item.uniformId,
                movementId: m.id,
                message: "Devoluções de " + name(item.uniformId) + " superariam a quantidade retirada na movimentação de origem (" + original.quantity + ")."
              });
          }
        }
    const pairs = /* @__PURE__ */ new Set();
    for (const m of live) if (m.type === "DEVOLVIDO") for (const i of m.items) pairs.add(m.collaboratorId + "\0" + i.uniformId);
    for (const key of pairs) {
      const [collaboratorId, uniformId] = key.split("\0");
      if (held(state.movements, collaboratorId, uniformId) < 0)
        errors.push({ uniformId, message: "Devoluções de " + name(uniformId) + " superariam o total retirado pelo colaborador." });
    }
    return errors;
  }
  function validateMovement(movement, state, uniforms) {
    const errors = [], name = (id) => uniforms.find((u) => u.id === id)?.name || id;
    if (!validDate(movement.date)) errors.push({ field: "date", message: "Informe uma data válida." });
    if (!movement.collaboratorId) errors.push({ field: "collaborator", message: "Selecione o colaborador." });
    if (!TYPES.has(movement.type)) errors.push({ field: "type", message: "Selecione o tipo de movimentação." });
    const items = Array.isArray(movement.items) ? movement.items : [];
    if (!items.length) errors.push({ field: "items", message: "Selecione ao menos um uniforme." });
    const seen = /* @__PURE__ */ new Set();
    for (const item of items) {
      if (!uniforms.some((u) => u.id === item.uniformId)) {
        errors.push({ field: "items", message: "Uniforme desconhecido." });
        continue;
      }
      if (seen.has(item.uniformId)) errors.push({ field: "items", uniformId: item.uniformId, message: name(item.uniformId) + " foi selecionado mais de uma vez." });
      seen.add(item.uniformId);
      if (!positiveInt(item.quantity))
        errors.push({ field: "quantity", uniformId: item.uniformId, message: "Quantidade de " + name(item.uniformId) + " deve ser um número inteiro a partir de 1." });
      if (movement.type === "VENDIDO" && !(Number.isInteger(item.unitPrice) && item.unitPrice > 0))
        errors.push({ field: "price", uniformId: item.uniformId, message: "Informe o valor unitário de " + name(item.uniformId) + "." });
      if (movement.type === "DEVOLVIDO" && item.returnOf && item.returnOf !== movement.returnOf)
        errors.push({ field: "items", uniformId: item.uniformId, message: "Itens de uma devolução devem usar a mesma origem." });
      if (movement.type === "DEVOLVIDO")
        for (const message of errosDoItem(item, name(item.uniformId))) errors.push({ field: "devolucao", uniformId: item.uniformId, message });
    }
    if (errors.length) return errors;
    const next = { ...state, movements: [...state.movements.filter((m) => m.id !== movement.id), movement] };
    const t = totals(state, uniforms.map((u) => u.id)), own = state.movements.find((m) => m.id === movement.id);
    if (OUT.has(movement.type))
      for (const item of items) {
        const back = own && own.status !== "CANCELADO" ? own.items.filter((i) => i.uniformId === item.uniformId).reduce((n, i) => n + (own.type === "DEVOLVIDO" ? voltaAoEstoque(i) ? -i.quantity : 0 : i.quantity), 0) : 0;
        const available = t[item.uniformId].balance + back;
        if (item.quantity > available)
          errors.push({ field: "quantity", uniformId: item.uniformId, message: "Saldo insuficiente de " + name(item.uniformId) + ": disponível " + Math.max(available, 0) + "." });
      }
    if (movement.type === "DEVOLVIDO")
      for (const item of items) {
        const limit = movement.returnOf ? returnable(state.movements, movement.returnOf, item.uniformId, movement.id) : held(state.movements, movement.collaboratorId, item.uniformId, movement.id);
        if (item.quantity > limit)
          errors.push({
            field: "quantity",
            uniformId: item.uniformId,
            message: limit > 0 ? "Devolução de " + name(item.uniformId) + " acima do retirado: máximo " + limit + "." : "Não há retirada de " + name(item.uniformId) + " para devolver" + (movement.returnOf ? " nesta movimentação." : " por este colaborador.")
          });
      }
    if (errors.length) return errors;
    return integrity(next, uniforms);
  }
  function saleTotal(movement) {
    return movement.type === "VENDIDO" ? movement.items.reduce((n, i) => n + (Number.isInteger(i.unitPrice) ? i.unitPrice * i.quantity : 0), 0) : 0;
  }
  return __toCommonJS(uniformes_saldo_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzUniformStock = regras;
})(typeof window !== 'undefined' ? window : globalThis);
