/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/dp/uniformes-cargo.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-dp.mjs
 * Uniformes × cargo: catálogo base de peças, previsto × com o colaborador, % entregue e a trava do máximo (bloco 07b).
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

  // servidor/shared/src/dp/uniformes-cargo.ts
  var uniformes_cargo_exports = {};
  __export(uniformes_cargo_exports, {
    CATALOGO_BASE: () => CATALOGO_BASE,
    dobrar: () => dobrar,
    excessos: () => excessos,
    grupoDaPeca: () => grupoDaPeca,
    idDoCatalogo: () => idDoCatalogo,
    pecasDoCatalogoBase: () => pecasDoCatalogoBase,
    semTamanho: () => semTamanho,
    situacaoDoCargo: () => situacaoDoCargo,
    situacaoNosUniformes: () => situacaoNosUniformes,
    tamanhoDe: () => tamanhoDe,
    vinculoDaPessoa: () => vinculoDaPessoa,
    vinculoDoCargo: () => vinculoDoCargo
  });

  // servidor/shared/src/dp/uniformes-saldo.ts
  var OUT = /* @__PURE__ */ new Set(["VENDIDO", "ENTREGUE", "DESCARTADO"]);
  var WITHDRAWN = /* @__PURE__ */ new Set(["VENDIDO", "ENTREGUE"]);
  var TYPES = /* @__PURE__ */ new Set([...OUT, "DEVOLVIDO"]);
  var counted = (lista) => lista.filter((m) => m.status !== "CANCELADO");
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

  // servidor/shared/src/dp/uniformes-cargo.ts
  var CATALOGO_BASE = [
    "LOJA/ATENDIMENTO - BONÉ UC",
    "LOJA/ATENDIMENTO - TOUCA UC",
    "LOJA/ATENDIMENTO - CAMISA PP",
    "LOJA/ATENDIMENTO - CAMISA P",
    "LOJA/ATENDIMENTO - CAMISA M",
    "LOJA/ATENDIMENTO - CAMISA G",
    "LOJA/ATENDIMENTO - CAMISA GG",
    "LOJA/ATENDIMENTO - CALÇA TACTEL PP",
    "LOJA/ATENDIMENTO - CALÇA TACTEL P",
    "LOJA/ATENDIMENTO - CALÇA TACTEL M",
    "LOJA/ATENDIMENTO - CALÇA TACTEL G",
    "LOJA/ATENDIMENTO - CALÇA TACTEL GG",
    "LOJA/ATENDIMENTO - AVENTAL",
    "MISTA/GERÊNCIA - CAMISA PP",
    "MISTA/GERÊNCIA - CAMISA P",
    "MISTA/GERÊNCIA - CAMISA M",
    "MISTA/GERÊNCIA - CAMISA G",
    "MISTA/GERÊNCIA - CAMISA GG",
    "MISTA/SUPERVISÃO - CAMISA PP",
    "MISTA/SUPERVISÃO - CAMISA P",
    "MISTA/SUPERVISÃO - CAMISA M",
    "MISTA/SUPERVISÃO - CAMISA G",
    "MISTA/SUPERVISÃO - CAMISA GG",
    "MISTA/ADM - CALÇA SOCIAL PP",
    "MISTA/ADM - CALÇA SOCIAL P",
    "MISTA/ADM - CALÇA SOCIAL M",
    "MISTA/ADM - CALÇA SOCIAL G",
    "MISTA/ADM - CALÇA SOCIAL GG",
    "PRODUÇÃO/SEG + QUI - CAMISA PP",
    "PRODUÇÃO/TER + SEX - CAMISA PP",
    "PRODUÇÃO/QUA + SÁB - CAMISA PP",
    "PRODUÇÃO/SEG + QUI - CAMISA P",
    "PRODUÇÃO/TER + SEX - CAMISA P",
    "PRODUÇÃO/QUA + SÁB - CAMISA P",
    "PRODUÇÃO/SEG + QUI - CAMISA M",
    "PRODUÇÃO/TER + SEX - CAMISA M",
    "PRODUÇÃO/QUA + SÁB - CAMISA M",
    "PRODUÇÃO/SEG + QUI - CAMISA G",
    "PRODUÇÃO/TER + SEX - CAMISA G",
    "PRODUÇÃO/QUA + SÁB - CAMISA G",
    "PRODUÇÃO/SEG + QUI - CAMISA GG",
    "PRODUÇÃO/TER + SEX - CAMISA GG",
    "PRODUÇÃO/QUA + SÁB - CAMISA GG",
    "PRODUÇÃO - CALÇA XADREZ PP",
    "PRODUÇÃO - CALÇA XADREZ P",
    "PRODUÇÃO - CALÇA XADREZ M",
    "PRODUÇÃO - CALÇA XADREZ G",
    "PRODUÇÃO - CALÇA XADREZ GG",
    "GERAL - CALÇADO 35",
    "GERAL - CALÇADO 36",
    "GERAL - CALÇADO 37",
    "GERAL - CALÇADO 38",
    "GERAL - CALÇADO 39",
    "GERAL - CALÇADO 40",
    "GERAL - CALÇADO 41",
    "GERAL - CALÇADO 42"
  ];
  var idDoCatalogo = (indice) => "uni-" + String(indice + 1).padStart(2, "0");
  var pecasDoCatalogoBase = () => CATALOGO_BASE.map((name, i) => ({ id: idDoCatalogo(i), name }));
  var TAMANHO = /\s+(PP|P|M|G|GG|XG|XGG|EG|EGG|UC|3[3-9]|4[0-6])$/i;
  var semTamanho = (nome) => String(nome || "").replace(TAMANHO, "").trim();
  var tamanhoDe = (nome) => (String(nome || "").match(TAMANHO)?.[1] ?? "").toUpperCase();
  var dobrar = (v) => String(v || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toLocaleLowerCase("pt-BR");
  function vinculoDoCargo(referencias, chave, nome) {
    const achar = (key) => {
      const r = referencias[key];
      return r && r.items.length ? { key, jobName: r.jobName || key, items: r.items } : null;
    };
    if (chave) {
      const direto = achar(chave);
      if (direto) return direto;
    }
    const alvo = nome ? dobrar(nome) : "";
    if (!alvo) return null;
    for (const [key, r] of Object.entries(referencias)) if (r && dobrar(r.jobName || "") === alvo) return achar(key);
    return null;
  }
  function vinculoDaPessoa(referencias, vagas, postoId, chave, nome) {
    const vaga = postoId ? vagas[postoId] : void 0;
    if (vaga && vaga.items.length && chave && vaga.cargoChave === chave) {
      return { key: "vaga:" + postoId, jobName: referencias[chave]?.jobName || nome || chave, items: vaga.items };
    }
    return vinculoDoCargo(referencias, chave, nome);
  }
  var dataBR = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : iso;
  var nomeDe = (pecas, id) => pecas.find((p) => p.id === id)?.name ?? id;
  var grupoDe = (pecas, id) => semTamanho(nomeDe(pecas, id)) || id;
  var grupoDaPeca = grupoDe;
  var idsDoGrupo = (pecas, grupo, extras) => [.../* @__PURE__ */ new Set([...pecas.map((p) => p.id), ...extras])].filter((id) => grupoDe(pecas, id) === grupo);
  var comElePorGrupo = (movements, pessoa, ids, skipId) => ids.reduce((n, id) => n + Math.max(held(movements, pessoa, id, skipId), 0), 0);
  function ultimaEntrega(movements, pessoa, ids, skipId) {
    let achada = null;
    for (const m of movements) {
      if (m.id === skipId || m.status === "CANCELADO" || m.collaboratorId !== pessoa || !WITHDRAWN.has(m.type)) continue;
      const q = m.items.filter((i) => ids.includes(i.uniformId)).reduce((n, i) => n + i.quantity, 0);
      if (q && (!achada || m.date > achada.data)) achada = { data: m.date, quantidade: q };
    }
    return achada;
  }
  function situacaoDoCargo(movements, pessoa, vinculo, pecas, skipId) {
    const linhas = [];
    for (const item of vinculo?.items ?? []) {
      const grupo = grupoDe(pecas, item.uniformId);
      const linha = linhas.find((l) => l.grupo === grupo);
      if (linha) {
        linha.previsto += item.quantity;
        if (!linha.ids.includes(item.uniformId)) linha.ids.push(item.uniformId);
        continue;
      }
      const ids = idsDoGrupo(pecas, grupo, [item.uniformId]);
      linhas.push({ grupo, ids, previsto: item.quantity, comEle: comElePorGrupo(movements, pessoa, ids, skipId), pendente: 0, ultima: ultimaEntrega(movements, pessoa, ids, skipId) });
    }
    for (const l of linhas) l.pendente = Math.max(l.previsto - l.comEle, 0);
    const previsto = linhas.reduce((n, l) => n + l.previsto, 0);
    const atendido = linhas.reduce((n, l) => n + Math.min(l.comEle, l.previsto), 0);
    return { linhas, previsto, atendido, percentual: previsto ? Math.round(atendido * 100 / previsto) : 0 };
  }
  function excessos(movimento, movements, vinculo, pecas, anterior) {
    if (movimento.type !== "ENTREGUE" || movimento.status === "CANCELADO" || !vinculo?.items.length) return [];
    const situacao = situacaoDoCargo(movements, movimento.collaboratorId, vinculo, pecas, movimento.id);
    const pedidos = /* @__PURE__ */ new Map();
    for (const i of movimento.items) {
      const grupo = grupoDe(pecas, i.uniformId);
      pedidos.set(grupo, (pedidos.get(grupo) ?? 0) + i.quantity);
    }
    const antes = /* @__PURE__ */ new Map();
    if (anterior && anterior.type === "ENTREGUE" && anterior.status !== "CANCELADO")
      for (const i of anterior.items) antes.set(grupoDe(pecas, i.uniformId), (antes.get(grupoDe(pecas, i.uniformId)) ?? 0) + i.quantity);
    const lista = [];
    for (const [grupo, pedido] of pedidos) {
      if (pedido <= (antes.get(grupo) ?? 0)) continue;
      const linha = situacao.linhas.find((l) => l.grupo === grupo);
      const maximo = linha?.previsto ?? 0;
      const ids = linha?.ids ?? idsDoGrupo(pecas, grupo, movimento.items.map((i) => i.uniformId));
      const comEle = linha ? linha.comEle : comElePorGrupo(movements, movimento.collaboratorId, ids, movimento.id);
      if (comEle + pedido <= maximo) continue;
      const ultima = linha ? linha.ultima : ultimaEntrega(movements, movimento.collaboratorId, ids, movimento.id);
      const message = maximo ? `Máximo ${maximo} de ${grupo} para o cargo; já ${comEle === 1 ? "está" : "estão"} com o colaborador ${comEle}${ultima ? ` (última entrega em ${dataBR(ultima.data)})` : ""}.` : `${grupo} não está no vínculo do cargo.`;
      lista.push({ grupo, maximo, comEle, pedido, message });
    }
    return lista;
  }
  function situacaoNosUniformes(p) {
    if (p.situacao === "ativo") return { ativo: true, texto: "Ativo" };
    if (p.situacao === "inativo") return { ativo: false, texto: "Inativo" };
    if (!p.periodo) return null;
    if (p.situacao === "cancelado") return { ativo: false, texto: "Admissão cancelada" };
    if (p.situacao !== "candidato") return null;
    if (p.periodo.cancelado || p.periodo.decisao === "reprovado") return { ativo: false, texto: "Período de teste encerrado" };
    return { ativo: true, texto: "Em período de teste" };
  }
  return __toCommonJS(uniformes_cargo_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzUniformCargo = regras;
})(typeof window !== 'undefined' ? window : globalThis);
