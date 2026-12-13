/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/estoque-cascata-regras.ts
 * Gerar de novo: node servidor/scripts/gerar-regras-cascata.mjs
 * Regras puras do estoque em cascata (saldo por nível, transferência, ordem do nível 1, capacidade), escritas uma vez.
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

  // servidor/shared/src/estoque-cascata-regras.ts
  var estoque_cascata_regras_exports = {};
  __export(estoque_cascata_regras_exports, {
    MAX_NIVEIS: () => MAX_NIVEIS,
    acoesDaCascata: () => acoesDaCascata,
    avisoDeCapacidade: () => avisoDeCapacidade,
    capacidadeNoBem: () => capacidadeNoBem,
    conferirNiveis: () => conferirNiveis,
    niveisDoProduto: () => niveisDoProduto,
    prontoEmDaTransferencia: () => prontoEmDaTransferencia,
    saldosDosNiveis: () => saldosDosNiveis
  });
  var arred = (n) => Math.round(n * 1e3) / 1e3;
  var num = (v) => v == null || v === "" || Number.isNaN(Number(v)) ? null : Number(v);
  var temNumero = (v) => v != null && Number.isFinite(v);
  function niveisDoProduto(niveis, produto) {
    const ordenados = [...niveis].sort((a, b) => a.ordem - b.ordem);
    if (ordenados.length < 2) return [];
    const ultimo = ordenados[ordenados.length - 1];
    ordenados[ordenados.length - 1] = { ...ultimo, minimo: num(produto.estoqueMin), maximo: num(produto.estoqueMax) };
    return ordenados;
  }
  var MAX_NIVEIS = 9;
  var chaveNome = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
  function conferirNiveis(niveis) {
    const erros = [];
    if (!niveis.length) return erros;
    if (niveis.length < 2) erros.push({ indice: null, campo: "niveis", mensagem: "A cascata tem 2 níveis ou mais. Um nível só é o estoque de sempre, com o mínimo e o máximo do produto." });
    if (niveis.length > MAX_NIVEIS) erros.push({ indice: null, campo: "niveis", mensagem: `A cascata vai até ${MAX_NIVEIS} níveis.` });
    const vistos = /* @__PURE__ */ new Set();
    niveis.forEach((n, i) => {
      const rotulo = `Nível ${i + 1}`;
      const nome = typeof n.nome === "string" ? n.nome.trim() : "";
      if (!nome) erros.push({ indice: i, campo: "nome", mensagem: `${rotulo}: dê um nome (ex.: congelado, resfriado).` });
      else if (nome.length > 40) erros.push({ indice: i, campo: "nome", mensagem: `${rotulo}: nome com até 40 letras.` });
      else if (vistos.has(chaveNome(nome))) erros.push({ indice: i, campo: "nome", mensagem: `${rotulo}: o nome ${nome} já está em outro nível.` });
      else vistos.add(chaveNome(nome));
      const ultimo = i === niveis.length - 1;
      if (!ultimo) {
        const min = num(n.minimo);
        const max = num(n.maximo);
        if (n.minimo != null && n.minimo !== "" && (min == null || min < 0)) erros.push({ indice: i, campo: "minimo", mensagem: `${rotulo}: o mínimo é um número de 0 para cima.` });
        if (n.maximo != null && n.maximo !== "" && (max == null || !(max > 0))) erros.push({ indice: i, campo: "maximo", mensagem: `${rotulo}: o máximo é maior que zero.` });
        if (min != null && max != null && max < min) erros.push({ indice: i, campo: "maximo", mensagem: `${rotulo}: o máximo não pode ser menor que o mínimo.` });
      }
      const tempo = num(n.tempoAlimentacaoH);
      if (i === 0 && n.tempoAlimentacaoH != null && n.tempoAlimentacaoH !== "") {
        erros.push({ indice: i, campo: "tempoAlimentacaoH", mensagem: `${rotulo}: o primeiro nível é alimentado pela produção (sem tempo de alimentação).` });
      } else if (n.tempoAlimentacaoH != null && n.tempoAlimentacaoH !== "" && (tempo == null || !(tempo > 0) || tempo > 720)) {
        erros.push({ indice: i, campo: "tempoAlimentacaoH", mensagem: `${rotulo}: o tempo de alimentação é em horas, de mais de 0 até 720.` });
      }
    });
    return erros;
  }
  function saldosDosNiveis(niveis, brutos, saldoTotal, agora) {
    const ordenados = [...niveis].sort((a, b) => a.ordem - b.ordem);
    const porNivel = new Map(brutos.map((b) => [b.nivelId, b]));
    const agoraMs = agora.getTime();
    const chegandoDe = (id) => {
      const futuros = (porNivel.get(id)?.chegando ?? []).filter((c) => Date.parse(c.disponivelEm) > agoraMs);
      const ultimo = futuros.map((c) => c.disponivelEm).sort().pop() ?? null;
      return { chegando: arred(futuros.reduce((s, c) => s + c.quantidade, 0)), prontoEm: ultimo };
    };
    let deCima = 0;
    return ordenados.map((n, i) => {
      const { chegando, prontoEm } = chegandoDe(n.id);
      const ultimo = i === ordenados.length - 1;
      const saldo = ultimo ? arred(saldoTotal - deCima) : arred(porNivel.get(n.id)?.soma ?? 0);
      if (!ultimo) deCima += saldo;
      return { nivelId: n.id, saldo, chegando, disponivel: arred(saldo - chegando), prontoEm };
    });
  }
  function acoesDaCascata(niveis, saldos, opcoes = {}) {
    const ordenados = [...niveis].sort((a, b) => a.ordem - b.ordem);
    const saldoDe = new Map(saldos.map((s) => [s.nivelId, s]));
    const transferencias = [];
    for (let i = ordenados.length - 1; i >= 1; i--) {
      const n = ordenados[i];
      const anterior = ordenados[i - 1];
      if (!temNumero(n.minimo)) continue;
      const s = saldoDe.get(n.id);
      const consumo = Math.max(0, opcoes.consumoHora?.(n.id) ?? 0);
      const projetado = arred((s?.saldo ?? 0) - consumo * (n.tempoAlimentacaoH ?? 0));
      if (projetado >= n.minimo) continue;
      const alvo = temNumero(n.maximo) && n.maximo > 0 ? n.maximo : n.minimo;
      const precisa = arred(alvo - projetado);
      if (!(precisa > 0)) continue;
      const temLa = Math.max(0, saldoDe.get(anterior.id)?.disponivel ?? 0);
      const quantidade = arred(Math.min(precisa, temLa));
      transferencias.push({ deNivelId: anterior.id, paraNivelId: n.id, quantidade, falta: arred(precisa - quantidade), horas: n.tempoAlimentacaoH });
    }
    let producao = null;
    const primeiro = ordenados[0];
    if (primeiro && temNumero(primeiro.minimo)) {
      const tem = arred((saldoDe.get(primeiro.id)?.saldo ?? 0) + (opcoes.emProducao ?? 0));
      if (tem < primeiro.minimo) {
        const alvo = temNumero(primeiro.maximo) && primeiro.maximo > 0 ? primeiro.maximo : primeiro.minimo;
        const quantidade = arred(alvo - tem);
        if (quantidade > 0) producao = { nivelId: primeiro.id, quantidade };
      }
    }
    return { transferencias, producao };
  }
  function prontoEmDaTransferencia(agora, tempoAlimentacaoH) {
    if (!temNumero(tempoAlimentacaoH) || !(tempoAlimentacaoH > 0)) return null;
    return new Date(agora.getTime() + tempoAlimentacaoH * 36e5).toISOString();
  }
  var escrever = (n) => n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
  function capacidadeNoBem(bem, unidade, conversao = {}) {
    const ciclos = (bem.ciclos ?? []).filter((c) => num(c.maximo) != null && num(c.maximo) > 0);
    if (!ciclos.length) return { capacidade: null, motivo: "sem capacidade cadastrada no Patrimônio" };
    const peso = temNumero(conversao.pesoUnidadeKg ?? null) && conversao.pesoUnidadeKg > 0 ? conversao.pesoUnidadeKg : null;
    const naUnidade = (valor, em) => {
      if (em === unidade) return valor;
      if (!peso) return null;
      return em === "kg" ? valor / peso : valor * peso;
    };
    const motivos = [];
    const capacidades = [];
    for (const c of ciclos) {
      const max = num(c.maximo);
      const u = String(c.unidade ?? "");
      let v = null;
      if (u === "KG") v = naUnidade(max, "kg");
      else if (u === "G") v = naUnidade(max / 1e3, "kg");
      else if (u === "UN") v = naUnidade(max, "un");
      else if (u === "UTS") {
        const por = typeof c.utensilioId === "string" && c.utensilioId ? conversao.porUtensilio?.(c.utensilioId) ?? null : null;
        v = temNumero(por) && por > 0 ? max * por : null;
        if (v == null) motivos.push("não diz quanto deste produto cabe no utensílio do bem");
      } else if (u === "LT") motivos.push("a capacidade está em litro");
      if (v == null && u !== "UTS" && u !== "LT") motivos.push(`a capacidade está em ${u.toLowerCase() || "outra unidade"} e falta o peso da unidade do produto`);
      if (v != null) capacidades.push(arred(v));
    }
    if (capacidades.length) return { capacidade: Math.max(...capacidades), motivo: "" };
    return { capacidade: null, motivo: motivos[0] ?? "a capacidade não converte para a unidade do produto" };
  }
  function avisoDeCapacidade(nivel, bem, unidade, conversao = {}) {
    if (!bem || !temNumero(nivel.maximo) || !(nivel.maximo > 0)) return "";
    const nomeBem = String(bem.nome ?? "o bem");
    const { capacidade, motivo } = capacidadeNoBem(bem, unidade, conversao);
    if (capacidade == null) return `Não deu para conferir se o máximo do ${nivel.nome} cabe em ${nomeBem}: ${motivo}.`;
    if (nivel.maximo > capacidade + 1e-9) {
      return `O máximo do ${nivel.nome} (${escrever(nivel.maximo)} ${unidade}) não cabe em ${nomeBem}, que comporta ${escrever(capacidade)} ${unidade}.`;
    }
    return "";
  }
  return __toCommonJS(estoque_cascata_regras_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = regras;
  root.CicluzEstoqueCascata = regras;
})(typeof window !== 'undefined' ? window : globalThis);
