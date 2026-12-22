// A calculadora do valor dos lançamentos (DES, MER, RET) e da Nova Transferência (CNT). Antes em dist/transferencias/transferencias.js
// (calculadora), que era a mesma peça das quatro telas; aqui a CONTA é a mesma, palavra por palavra (migração para TypeScript, 22/12/2026),
// e só o desenho mora na tela React.
//
// Um TERMO é um valor em dinheiro (digitado em centavos: 1, 0, 0, 0, 0 = R$ 100,00) seguido, se quiser, de × ou ÷ por números inteiros
// (ex.: R$ 20,00 × 5). Os termos se juntam com + e −. Cada termo fechado vira uma PARCELA { c: centavos com sinal, t: 'notas' | 'moedas' }.
// Fecham o termo: tocar em Notas ou Moedas (vale o escolhido), "+" ou "−" e "=" (valem Notas: sem escolha, é nota). O "=" fecha a conta.
// No fim fica só o TOTAL; por dentro a soma de cada tipo é guardada (a Transferência grava as duas, P-48 h).

export const CALC_MAX_DIGITOS = 11;
// O número depois de × ou ÷ é uma quantidade inteira.
export const CALC_MAX_FATOR = 6;
// Centavos (R$ 999 milhões): trava o × que estouraria.
export const CALC_LIMITE = 99_999_999_999;

export type TipoParcela = "notas" | "moedas" | "";
export type Operador = "*" | "/";
export type Parcela = { c: number; t: TipoParcela };
export type EstadoCalculadora = {
  parcelas: Parcela[];
  // Dígitos do valor quando já se apertou × ou ÷ (senão o valor está em atual).
  base: string | null;
  fatores: { op: Operador; n: string }[];
  // × ou ÷ esperando o número em atual.
  op: Operador | "";
  atual: string;
  sinal: 1 | -1;
  fechado: boolean;
};
/** O resultado de cada tecla: o estado novo e o aviso (texto vazio = sem aviso). abrir/fechar dizem o que fazer com o teclado. */
export type Passo = { estado: EstadoCalculadora; aviso: string; teclado?: "abrir" | "fechar" };

const SIMBOLO: Record<Operador, string> = { "*": "×", "/": "÷" };
const inteiro = (s: string | null) => (s ? parseInt(s, 10) : 0);

/** inicial = centavos de um lançamento já gravado: entra fechado, sem marca de notas nem de moedas. */
export function calculadoraInicial(inicial = 0): EstadoCalculadora {
  return { parcelas: inicial > 0 ? [{ c: inicial, t: "" }] : [], base: null, fatores: [], op: "", atual: "", sinal: 1, fechado: inicial > 0 };
}

export const somaDaCalculadora = (e: EstadoCalculadora) => e.parcelas.reduce((n, p) => n + p.c, 0);
export const somaDoTipo = (e: EstadoCalculadora, t: TipoParcela) => e.parcelas.filter((p) => p.t === t).reduce((n, p) => n + p.c, 0);

type Termo = { vazio: true } | { incompleto: true } | { erro: string } | { c: number };
/** O termo que está sendo digitado. */
export function termoDaCalculadora(e: EstadoCalculadora): Termo {
  const dig = e.base !== null ? e.base : e.atual;
  if (!dig) return { vazio: true };
  const fatores = e.op ? (e.atual ? e.fatores.concat([{ op: e.op, n: e.atual }]) : null) : e.fatores;
  if (!fatores) return { incompleto: true };
  let c = inteiro(dig);
  for (const f of fatores) {
    const n = inteiro(f.n);
    if (f.op === "/") {
      if (!n) return { erro: "Não é possível dividir por zero." };
      c = Math.round(c / n);
    } else c *= n;
    if (c > CALC_LIMITE) return { erro: "Valor grande demais." };
  }
  return { c };
}
const centavosDoTermo = (t: Termo) => ("c" in t ? t.c : 0);
const limparTermo = (e: EstadoCalculadora): EstadoCalculadora => ({ ...e, base: null, fatores: [], op: "", atual: "" });

// Fecha o termo como parcela do tipo dado. Sem termo, segue igual (ok). Com aviso, não fecha.
function comprometer(e: EstadoCalculadora, tipo: TipoParcela): { estado: EstadoCalculadora; aviso: string; ok: boolean } {
  const t = termoDaCalculadora(e);
  if ("vazio" in t) return { estado: e, aviso: "", ok: true };
  if ("incompleto" in t) return { estado: e, aviso: "Digite o número depois do " + (e.op ? SIMBOLO[e.op] : "") + ".", ok: false };
  if ("erro" in t) return { estado: e, aviso: t.erro, ok: false };
  if (!t.c) return { estado: e, aviso: "O valor não pode ser zero.", ok: false };
  return { estado: { ...limparTermo(e), parcelas: [...e.parcelas, { c: e.sinal * t.c, t: tipo }], sinal: 1 }, aviso: "", ok: true };
}

export function digitar(e0: EstadoCalculadora, d: string): Passo {
  // Digitar depois do "=" reabre a conta e continua.
  const e = e0.fechado ? { ...e0, fechado: false } : e0;
  if (e.atual.length >= (e.op ? CALC_MAX_FATOR : CALC_MAX_DIGITOS)) return { estado: e, aviso: "" };
  return { estado: { ...e, atual: (e.atual + d).replace(/^0+/, "") }, aviso: "" };
}

export function apagar(e0: EstadoCalculadora): Passo {
  const e = { ...e0 };
  // O 1º ⌫ depois do "=" só reabre a conta.
  if (e.fechado) e.fechado = false;
  else if (e.atual) e.atual = e.atual.slice(0, -1);
  else if (e.op) {
    // Tira o × ou ÷ e devolve o número anterior para edição.
    if (e.fatores.length) {
      const fatores = e.fatores.slice(0, -1);
      const f = e.fatores[e.fatores.length - 1]!;
      e.fatores = fatores;
      e.op = f.op;
      e.atual = f.n;
    } else {
      e.atual = e.base ?? "";
      e.base = null;
      e.op = "";
    }
  } else if (e.sinal < 0) e.sinal = 1;
  else if (e.parcelas.length) {
    const p = e.parcelas[e.parcelas.length - 1]!;
    e.parcelas = e.parcelas.slice(0, -1);
    e.atual = String(Math.abs(p.c));
    e.sinal = p.c < 0 ? -1 : 1;
  }
  return { estado: e, aviso: "" };
}

/** Notas ou Moedas: com um termo completo, somam o valor como notas ou moedas; em qualquer caso abrem a calculadora. */
export function escolherTipo(e: EstadoCalculadora, tipo: "notas" | "moedas"): Passo {
  if (!e.fechado && centavosDoTermo(termoDaCalculadora(e))) {
    const r = comprometer(e, tipo);
    return { estado: r.estado, aviso: r.aviso, teclado: "abrir" };
  }
  return { estado: e, aviso: "", teclado: "abrir" };
}

/** + e −: fecham o termo (como notas, se nada foi escolhido) e dizem se o próximo termo soma ou subtrai. */
export function somarOuSubtrair(e0: EstadoCalculadora, sinal: 1 | -1): Passo {
  let e = e0;
  if (e.fechado) e = { ...e, fechado: false };
  else if (!("vazio" in termoDaCalculadora(e))) {
    const r = comprometer(e, "notas");
    if (!r.ok) return { estado: e, aviso: r.aviso };
    e = r.estado;
  } else if (!e.parcelas.length) return { estado: e, aviso: "Digite um valor antes." };
  return { estado: { ...e, sinal }, aviso: "" };
}

/** × e ÷: o termo continua, agora com um número inteiro (a quantidade) depois do sinal. */
export function multiplicarOuDividir(e0: EstadoCalculadora, op: Operador): Passo {
  const e = e0.fechado ? { ...e0, fechado: false } : { ...e0 };
  if (!e.op && e.atual) return { estado: { ...e, base: e.atual, atual: "", op }, aviso: "" };
  if (e.op && e.atual) return { estado: { ...e, fatores: [...e.fatores, { op: e.op, n: e.atual }], atual: "", op }, aviso: "" };
  // Trocou de × para ÷ antes de digitar o número.
  if (e.op) return { estado: { ...e, op }, aviso: "" };
  return { estado: e, aviso: "Digite um valor antes." };
}

/** "=" fecha a conta toda (o termo que está aberto entra como notas). */
export function fecharConta(e: EstadoCalculadora): Passo {
  if (e.fechado) return { estado: e, aviso: "" };
  const r = comprometer(e, "notas");
  if (!r.ok) return { estado: e, aviso: r.aviso };
  if (!r.estado.parcelas.length) return { estado: r.estado, aviso: "Digite um valor antes." };
  return { estado: { ...r.estado, sinal: 1, fechado: true }, aviso: "", teclado: "fechar" };
}

/** Troca o valor por um total já fechado (ex.: "Aplicar o valor dos itens"): entra como se fosse digitado e fechado com "=". */
export function definirTotal(e: EstadoCalculadora, c: number): EstadoCalculadora {
  if (!(c > 0)) return e;
  return { ...limparTermo(e), parcelas: [{ c, t: "notas" }], sinal: 1, fechado: true };
}

/** Só vale o valor FECHADO com "=" (o que está sendo digitado, sem fechar, não conta). */
export function finalizarCalculadora(
  e: EstadoCalculadora
): { erro: string } | { total: number; notas: number; moedas: number } {
  if (!e.fechado) {
    const aberto = Boolean(e.atual || e.base !== null || e.parcelas.length);
    return aberto ? { erro: "Clique em = para fechar o valor." } : { total: 0, notas: 0, moedas: 0 };
  }
  return { total: somaDaCalculadora(e), notas: somaDoTipo(e, "notas"), moedas: somaDoTipo(e, "moedas") };
}

/** O que está à vista, para a prévia da tela: o já somado mais o termo completo que ainda está aberto. Não substitui o finalizar. */
export function centavosAVista(e: EstadoCalculadora) {
  const t = termoDaCalculadora(e);
  const c = centavosDoTermo(t);
  return somaDaCalculadora(e) + (c ? e.sinal * c : 0);
}

export const reaisDaCalculadora = (c: number) =>
  (c < 0 ? "−" : "") + "R$ " + (Math.abs(c) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** O que a caixa mostra: o termo em andamento (ex.: "R$ 20,00 × 5"); sem termo, o total já somado. */
export function visorDaCalculadora(e: EstadoCalculadora) {
  const dig = e.base !== null ? e.base : e.atual;
  let txt = "";
  if (dig) {
    txt = reaisDaCalculadora(inteiro(dig));
    e.fatores.forEach((f) => {
      txt += " " + SIMBOLO[f.op] + " " + f.n;
    });
    if (e.op) txt += " " + SIMBOLO[e.op] + " " + e.atual;
  }
  const sinal = e.sinal < 0 ? "− " : "";
  return txt ? sinal + txt : e.sinal < 0 ? "−" : e.parcelas.length ? reaisDaCalculadora(somaDaCalculadora(e)) : "";
}

/** O resumo embaixo do valor: "R$ 50,00 notas + R$ 1,25 moedas = R$ 51,25". */
export function resumoDaCalculadora(e: EstadoCalculadora) {
  if (!e.parcelas.length) return "Some notas e moedas na calculadora";
  const partes = (["notas", "moedas"] as const).filter((t) => somaDoTipo(e, t) !== 0).map((t) => reaisDaCalculadora(somaDoTipo(e, t)) + " " + t);
  return (partes.length ? partes.join(" + ") + " = " : "= ") + reaisDaCalculadora(somaDaCalculadora(e));
}
