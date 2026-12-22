/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/ficha-regras.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-ficha.mjs
 * Regras puras da Ficha do Produto (pedido mínimo, múltiplos, ciclos, horário limite), escritas uma vez.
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

  // servidor/shared/src/ficha-regras.ts
  var ficha_regras_exports = {};
  __export(ficha_regras_exports, {
    GRUPO_LOCAIS_DE_VENDA: () => GRUPO_LOCAIS_DE_VENDA,
    MAX_LOCAIS_VENDA: () => MAX_LOCAIS_VENDA,
    SITUACOES_FICHA: () => SITUACOES_FICHA,
    aceitaPromocao: () => aceitaPromocao,
    arredondarAoPedido: () => arredondarAoPedido,
    avisoDoPrazo: () => avisoDoPrazo,
    avisoFichaIncompleta: () => avisoFichaIncompleta,
    capacidadeDaBatida: () => capacidadeDaBatida,
    ciclosDoPedido: () => ciclosDoPedido,
    conferirQuantidade: () => conferirQuantidade,
    ehFabricado: () => ehFabricado,
    ehLocalDeVenda: () => ehLocalDeVenda,
    ehVendido: () => ehVendido,
    horarioLimite: () => horarioLimite,
    horasDoPedido: () => horasDoPedido,
    modoDoEquipamento: () => modoDoEquipamento,
    motivoSemOrdemAutomatica: () => motivoSemOrdemAutomatica,
    motivoSemPedido: () => motivoSemPedido,
    nomeDaOrdem: () => nomeDaOrdem,
    opcoesDeMinimo: () => opcoesDeMinimo,
    passoDaRegra: () => passoDaRegra,
    regraDaLoja: () => regraDaLoja,
    rotuloDaSituacao: () => rotuloDaSituacao,
    sugestaoDeHorarioLimite: () => sugestaoDeHorarioLimite,
    textoCiclos: () => textoCiclos,
    utensiliosPorCiclo: () => utensiliosPorCiclo
  });
  function opcoesDeMinimo(utensilios, unidade) {
    return utensilios.filter((u) => u.quantidade > 0).map((u) => ({ utensilioId: u.utensilioId, quantidade: u.quantidade, rotulo: `1 ${u.nome} = ${numero(u.quantidade)} ${unidade}` }));
  }
  function conferirQuantidade(quantidade, regra) {
    if (quantidade == null) return "";
    if (!(quantidade > 0)) return "A quantidade deve ser maior que zero.";
    if (regra.minimo != null && quantidade < regra.minimo - 1e-9) return `A quantidade não pode ser menor que o mínimo (${numero(regra.minimo)}).`;
    if (regra.minimo != null && regra.multiplo) {
      const vezes = quantidade / regra.minimo;
      if (Math.abs(vezes - Math.round(vezes)) > 1e-6) return `A quantidade sai em múltiplos de ${numero(regra.minimo)} (${numero(regra.minimo)}, ${numero(regra.minimo * 2)}, ${numero(regra.minimo * 3)}…).`;
    }
    if (regra.maximo != null && quantidade > regra.maximo + 1e-9) return `A quantidade não pode passar do máximo (${numero(regra.maximo)}).`;
    return "";
  }
  function ciclosDoPedido(quantidade, porUtensilio, utensiliosPorCiclo2) {
    if (!(quantidade > 0) || !(porUtensilio > 0) || !(utensiliosPorCiclo2 > 0)) return null;
    return quantidade / (porUtensilio * utensiliosPorCiclo2);
  }
  function horasDoPedido(quantidade, capacidadeHora) {
    if (!(quantidade > 0) || !(capacidadeHora > 0)) return null;
    return quantidade / capacidadeHora;
  }
  function textoCiclos(ciclos) {
    if (ciclos == null) return "";
    const n = Math.round(ciclos * 100) / 100;
    return `Isso equivale a ${numero(n)} ${n === 1 ? "ciclo" : "ciclos"}.`;
  }
  function horarioLimite(janelaFim, tempoTotalMin) {
    if (tempoTotalMin == null || !(tempoTotalMin > 0) || !/^\d{2}:\d{2}$/.test(janelaFim)) return null;
    const [h, m] = janelaFim.split(":").map(Number);
    let total = h * 60 + m - Math.ceil(tempoTotalMin);
    const diaAnterior = total < 0;
    total = (total % 1440 + 1440) % 1440;
    return { hora: `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`, diaAnterior };
  }
  var duracao = (min) => {
    const t = Math.ceil(min);
    return t < 60 ? `${t} min` : `${Math.floor(t / 60)} h${t % 60 ? ` ${String(t % 60).padStart(2, "0")} min` : ""}`;
  };
  function sugestaoDeHorarioLimite(janelaFim, tempoTotalMin, quantidade, unidade) {
    const h = horarioLimite(janelaFim, tempoTotalMin);
    if (!h || tempoTotalMin == null) return null;
    const q = numero(Math.round(quantidade * 1e3) / 1e3);
    const quando = h.diaAnterior ? `${h.hora} do dia anterior` : h.hora;
    return { hora: h.hora, texto: `Pela ficha técnica, ${q} ${unidade} levam ${duracao(tempoTotalMin)}: pedir até ${quando}.` };
  }
  var lista = (v) => Array.isArray(v) ? v : [];
  function modoDoEquipamento(bem) {
    const ciclos = lista(bem.dados["ciclos"]);
    if (ciclos.length > 0 && ciclos.every((c) => c.tipo === "continuo")) return "continuo";
    return ciclos.some((c) => c.tipo === "discreto" && c.unidade === "UTS") ? "ciclo" : "batida";
  }
  function capacidadeDaBatida(bem) {
    const c = lista(bem.dados["ciclos"]).find((x) => x.tipo === "discreto" && Number(x.maximo) > 0);
    return c ? { maximo: Number(c.maximo), unidade: String(c.unidade ?? "") } : null;
  }
  function fatorUtensilio(deId, paraId, bens) {
    if (deId === paraId) return 1;
    const por = (x) => bens.find((b) => b.id === x);
    const direto = lista(por(deId)?.dados["equivalencias"]).find((e) => e.utensilioId === paraId);
    if (direto && Number(direto.quantidade) > 0) return Number(direto.quantidade);
    const inverso = lista(por(paraId)?.dados["equivalencias"]).find((e) => e.utensilioId === deId);
    if (inverso && Number(inverso.quantidade) > 0) return 1 / Number(inverso.quantidade);
    return null;
  }
  function utensiliosPorCiclo(equipamento, utensilioId, bens) {
    for (const c of lista(equipamento.dados["ciclos"])) {
      if (c.tipo !== "discreto" || c.unidade !== "UTS" || typeof c.utensilioId !== "string" || !(Number(c.maximo) > 0)) continue;
      const f = fatorUtensilio(c.utensilioId, utensilioId, bens);
      if (f != null) return Math.round(Number(c.maximo) * f * 1e3) / 1e3;
    }
    return null;
  }
  var numero = (n) => n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
  function passoDaRegra(r) {
    return r && r.multiplo && r.minimo != null && r.minimo > 0 ? r.minimo : 0;
  }
  function arredondarAoPedido(quantidade, r) {
    if (!(quantidade > 0)) return 0;
    if (!r) return quantidade;
    let q = Math.max(quantidade, r.minimo ?? 0);
    const p = passoDaRegra(r);
    if (p) q = Math.ceil(q / p - 1e-9) * p;
    if (r.maximo != null && q > r.maximo + 1e-9) q = p ? Math.floor(r.maximo / p + 1e-9) * p : r.maximo;
    return Math.round(q * 1e3) / 1e3;
  }
  function regraDaLoja(r) {
    if (r.modelo !== "estoque") return r;
    return { ...r, minimo: r.pedidoLoja != null && r.pedidoLoja > 0 ? r.pedidoLoja : 1, multiplo: true, maximo: null, utensilioPadraoId: null };
  }
  var ehFabricado = (p) => p.origem === "fabricado";
  var ehVendido = (p) => !(p.origem === "fabricado" && p.papelProducao === "base");
  var aceitaPromocao = (p) => p.origem === "fabricado" ? p.papelProducao === "final" : p.tipo === "revenda";
  var SITUACOES_FICHA = ["pendente", "basica", "completa"];
  var palavraDaSituacao = (s) => s === "completa" ? "completa" : s === "basica" ? "básica" : "pendente";
  var rotuloDaSituacao = (s) => "Ficha " + palavraDaSituacao(s);
  function avisoDoPrazo(prazo, situacao, hoje) {
    if (!prazo || situacao === "completa" || !/^\d{4}-\d{2}-\d{2}/.test(prazo)) return { texto: "", vencido: false };
    const [a, m, d] = prazo.slice(0, 10).split("-");
    const data = `${d}/${m}/${a.slice(2)}`;
    const vencido = prazo.slice(0, 10) < hoje.slice(0, 10);
    return { texto: vencido ? `O prazo para completar a ficha venceu em ${data}.` : `Completar a ficha até ${data}.`, vencido };
  }
  function motivoSemPedido(nome, r) {
    if (!r) return `Falta o Como se pede de ${nome} (MER - Produtos, cadastro do produto) para pedir à produção.`;
    return "";
  }
  function motivoSemOrdemAutomatica(nome, r) {
    const m = motivoSemPedido(nome, r);
    if (m) return m;
    if (r.situacaoFicha !== "completa") return `A ficha de ${nome} está ${palavraDaSituacao(r.situacaoFicha)}: a ordem automática só sai com a ficha completa. O pedido manual continua.`;
    return "";
  }
  function avisoFichaIncompleta(nome, r) {
    if (!r || r.situacaoFicha === "completa") return "";
    return `A ficha de ${nome} está ${palavraDaSituacao(r.situacaoFicha)}: o pedido manual segue, mas a ordem automática só sai com a ficha completa.`;
  }
  var GRUPO_LOCAIS_DE_VENDA = "ret-g0s8";
  var MAX_LOCAIS_VENDA = 10;
  function ehLocalDeVenda(situacao, subgrupoRetId) {
    return subgrupoRetId === GRUPO_LOCAIS_DE_VENDA && situacao !== "inativo" && situacao !== "baixado";
  }
  function nomeDaOrdem(i) {
    return ["Primário", "Secundário", "Terciário"][i] ?? `${i + 1}º`;
  }
  return __toCommonJS(ficha_regras_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzFichaRegras = regras;
})(typeof window !== 'undefined' ? window : globalThis);
