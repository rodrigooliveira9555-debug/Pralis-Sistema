/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/dp/setor-etapas.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-dp.mjs
 * Etapas do setor: as 11 etapas do ciclo do produto e as atividades sugeridas pelos produtos e bens do setor (bloco 14a; só sugere).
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

  // servidor/shared/src/dp/setor-etapas.ts
  var setor_etapas_exports = {};
  __export(setor_etapas_exports, {
    ETAPAS: () => ETAPAS,
    MAX_NA_LISTA: () => MAX_NA_LISTA,
    MAX_PREPARAR: () => MAX_PREPARAR,
    TOTAL_ETAPAS: () => TOTAL_ETAPAS,
    atividadesSugeridas: () => atividadesSugeridas,
    etapaValida: () => etapaValida,
    juntar: () => juntar,
    normalizarEtapas: () => normalizarEtapas
  });
  var ETAPAS = [
    { numero: 1, chave: "solicitacao_externa", rotulo: "Solicitação externa", ajuda: "Solicitar mercadoria ao fornecedor.", atividade: "Solicitar mercadorias aos fornecedores" },
    { numero: 2, chave: "cotar", rotulo: "Cotar", ajuda: "Fazer as cotações de compra.", atividade: "Cotar as compras com os fornecedores" },
    { numero: 3, chave: "comprar", rotulo: "Comprar", ajuda: "Efetivar a aquisição.", atividade: "Efetivar as compras" },
    {
      numero: 4,
      chave: "receber_externa",
      rotulo: "Receber e conferir mercadoria externa",
      ajuda: "Registrar e conferir o que o fornecedor entregou.",
      atividade: "Receber e conferir as mercadorias dos fornecedores"
    },
    { numero: 5, chave: "estocar", rotulo: "Estocar", ajuda: "Guardar os itens no estoque.", atividade: "Guardar as mercadorias no estoque" },
    {
      numero: 6,
      chave: "solicitacao_interna",
      rotulo: "Solicitação interna",
      ajuda: "Pedir produto ou abastecimento dentro da operação (ex.: da loja para a produção).",
      atividade: "Solicitar produtos e abastecimento à produção ou ao estoque"
    },
    { numero: 7, chave: "transformar", rotulo: "Transformar", ajuda: "Preparar, produzir ou modificar o produto.", atividade: "Preparar os produtos do setor" },
    {
      numero: 8,
      chave: "receber_interna",
      rotulo: "Receber e conferir mercadoria interna",
      ajuda: "Conferir o que chegou da produção ou do estoque.",
      atividade: "Receber e conferir os produtos vindos da produção ou do estoque"
    },
    { numero: 9, chave: "expor_repor", rotulo: "Expor e repor", ajuda: "Disponibilizar e reabastecer os produtos.", atividade: "Expor e repor os produtos do setor" },
    { numero: 10, chave: "vender", rotulo: "Vender", ajuda: "Vender e atender.", atividade: "Vender e atender os clientes" },
    { numero: 11, chave: "receber_venda", rotulo: "Receber a venda", ajuda: "Receber o dinheiro da venda (não é a mercadoria).", atividade: "Receber o pagamento das vendas" }
  ];
  var TOTAL_ETAPAS = ETAPAS.length;
  var etapaValida = (n) => Number.isInteger(n) && n >= 1 && n <= TOTAL_ETAPAS;
  var normalizarEtapas = (lista) => [...new Set(lista.filter(etapaValida))].sort((a, b) => a - b);
  var MAX_PREPARAR = 15;
  var MAX_NA_LISTA = 5;
  var porNome = (a, b) => a.localeCompare(b, "pt-BR");
  function juntar(nomes, max = MAX_NA_LISTA) {
    const lista = [...new Set(nomes)].sort(porNome);
    if (lista.length > max) return `${lista.slice(0, max).join(", ")} e mais ${lista.length - max}`;
    if (lista.length <= 1) return lista[0] ?? "";
    return `${lista.slice(0, -1).join(", ")} e ${lista.at(-1)}`;
  }
  function atividadesSugeridas(etapas, p) {
    const saida = [];
    const vendas = p.venda.filter((v) => v.produtos.length).sort((a, b) => porNome(a.bem, b.bem));
    for (const numero of normalizarEtapas(etapas)) {
      const etapa = ETAPAS[numero - 1];
      if (numero === 7 && p.transformar.length) {
        const produtos = [...new Set(p.transformar.map((t) => t.produto))].sort(porNome);
        for (const nome of produtos.slice(0, MAX_PREPARAR)) saida.push({ etapa: numero, texto: `Preparar ${nome}` });
        if (produtos.length > MAX_PREPARAR) {
          const cozinhas = juntar(p.transformar.map((t) => t.cozinha));
          saida.push({ etapa: numero, texto: `Preparar os outros ${produtos.length - MAX_PREPARAR} produtos de ${cozinhas}` });
        }
      } else if (numero === 9 && vendas.length) {
        for (const v of vendas) saida.push({ etapa: numero, texto: `Expor e repor ${juntar(v.produtos)} em ${v.bem}` });
      } else if (numero === 10 && vendas.length) {
        for (const v of vendas) saida.push({ etapa: numero, texto: `Vender ${juntar(v.produtos)} em ${v.bem}` });
      } else {
        saida.push({ etapa: numero, texto: etapa.atividade });
      }
    }
    return saida;
  }
  return __toCommonJS(setor_etapas_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzSetorEtapasRegras = regras;
})(typeof window !== 'undefined' ? window : globalThis);
