// A calculadora do valor dos lançamentos (Washington, 25/11/2026; desenho do Rodrigo, 14/12/2026), em regra pura: a MESMA conta de
// dist/transferencias/transferencias.js › calculadora, passada para TypeScript para as telas React (peças do Design System, parte 2,
// 22/12/2026). Tudo em CENTAVOS (inteiros).
//
// Um TERMO é um valor em dinheiro (digitado em centavos: 1, 0, 0, 0, 0 = R$ 100,00) seguido, se quiser, de × ou ÷ por números inteiros
// (ex.: R$ 20,00 × 5). Os termos se juntam com + e −. Cada termo fechado vira uma PARCELA { c: centavos com sinal, t: notas | moedas }.
// Fecham o termo: Notas ou Moedas (vale o escolhido), "+" ou "−" e "=" (valem Notas: sem escolha, é nota). O "=" fecha a conta toda.
// Cada função devolve o estado novo e, quando não dá, o aviso (o estado fica como estava).

export const MAX_DIGITOS = 11;
export const MAX_FATOR = 6; // o número depois de × ou ÷ é uma quantidade inteira
export const LIMITE = 99999999999; // centavos (R$ 999 milhões): trava o × que estouraria

export type TipoParcela = "notas" | "moedas" | "";
export type Parcela = { c: number; t: TipoParcela };
export type Operador = "*" | "/";
export type EstadoCalculadora = {
  parcelas: Parcela[];
  /** Dígitos do valor quando já se apertou × ou ÷ (senão o valor está em atual). */
  base: string | null;
  fatores: { op: Operador; n: string }[];
  op: Operador | "";
  atual: string;
  sinal: 1 | -1;
  fechado: boolean;
};
export type Passo = { estado: EstadoCalculadora; aviso: string };

const SIMBOLO: Record<Operador, string> = { "*": "×", "/": "÷" };
const inteiro = (s: string | null) => (s ? parseInt(s, 10) : 0);
const limpo = (e: EstadoCalculadora): EstadoCalculadora => ({ ...e, base: null, fatores: [], op: "", atual: "" });

export function reais(c: number): string {
  return (
    (c < 0 ? "−" : "") +
    "R$ " +
    (Math.abs(c) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  );
}

/** Estado inicial; inicial = centavos de um lançamento já gravado (entra fechado, sem marca de notas nem de moedas). */
export function novaCalculadora(inicial = 0): EstadoCalculadora {
  return {
    parcelas: inicial > 0 ? [{ c: inicial, t: "" }] : [],
    base: null,
    fatores: [],
    op: "",
    atual: "",
    sinal: 1,
    fechado: inicial > 0,
  };
}

export const soma = (e: EstadoCalculadora) => e.parcelas.reduce((n, p) => n + p.c, 0);
export const somaDoTipo = (e: EstadoCalculadora, t: TipoParcela) =>
  e.parcelas.filter((p) => p.t === t).reduce((n, p) => n + p.c, 0);

/** O termo que está sendo digitado: vazio, incompleto (× ou ÷ sem o número), erro, ou c (centavos, sem sinal). */
export function termo(e: EstadoCalculadora): { vazio: true } | { incompleto: true } | { erro: string } | { c: number } {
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
    if (c > LIMITE) return { erro: "Valor grande demais." };
  }
  return { c };
}

/** Fecha o termo como parcela do tipo dado (sem termo, nada muda). */
function comprometer(e: EstadoCalculadora, tipo: TipoParcela): Passo {
  const t = termo(e);
  if ("vazio" in t) return { estado: e, aviso: "" };
  if ("incompleto" in t) return { estado: e, aviso: "Digite o número depois do " + SIMBOLO[e.op as Operador] + "." };
  if ("erro" in t) return { estado: e, aviso: t.erro };
  if (!t.c) return { estado: e, aviso: "O valor não pode ser zero." };
  return { estado: { ...limpo(e), parcelas: [...e.parcelas, { c: e.sinal * t.c, t: tipo }], sinal: 1 }, aviso: "" };
}

export function digito(e: EstadoCalculadora, d: string): Passo {
  const s = { ...e, fechado: false }; // digitar depois do "=" reabre a conta e continua
  if (s.atual.length >= (s.op ? MAX_FATOR : MAX_DIGITOS)) return { estado: s, aviso: "" };
  return { estado: { ...s, atual: (s.atual + d).replace(/^0+/, "") }, aviso: "" };
}

export function apagar(e: EstadoCalculadora): Passo {
  if (e.fechado) return { estado: { ...e, fechado: false }, aviso: "" }; // o 1º ⌫ depois do "=" só reabre a conta
  if (e.atual) return { estado: { ...e, atual: e.atual.slice(0, -1) }, aviso: "" };
  if (e.op) {
    // tira o × ou ÷ e devolve o número anterior para edição
    if (e.fatores.length) {
      const f = e.fatores[e.fatores.length - 1]!;
      return { estado: { ...e, fatores: e.fatores.slice(0, -1), op: f.op, atual: f.n }, aviso: "" };
    }
    return { estado: { ...e, atual: e.base ?? "", base: null, op: "" }, aviso: "" };
  }
  if (e.sinal < 0) return { estado: { ...e, sinal: 1 }, aviso: "" };
  if (e.parcelas.length) {
    const p = e.parcelas[e.parcelas.length - 1]!;
    return {
      estado: { ...e, parcelas: e.parcelas.slice(0, -1), atual: String(Math.abs(p.c)), sinal: p.c < 0 ? -1 : 1 },
      aviso: "",
    };
  }
  return { estado: e, aviso: "" };
}

/** Notas ou Moedas: com um termo completo, somam o valor como notas ou moedas. */
export function escolherTipo(e: EstadoCalculadora, t: "notas" | "moedas"): Passo {
  const atual = termo(e);
  if (!e.fechado && "c" in atual && atual.c) return comprometer(e, t);
  return { estado: e, aviso: "" };
}

/** + e −: fecham o termo (como notas, se nada foi escolhido) e dizem se o próximo termo soma ou subtrai. */
export function mais(e: EstadoCalculadora, sinal: 1 | -1): Passo {
  let s = e;
  if (s.fechado) s = { ...s, fechado: false };
  else if (!("vazio" in termo(s))) {
    const r = comprometer(s, "notas");
    if (r.aviso) return r;
    s = r.estado;
  } else if (!s.parcelas.length) return { estado: e, aviso: "Digite um valor antes." };
  return { estado: { ...s, sinal }, aviso: "" };
}

/** × e ÷: o termo continua, agora com um número inteiro (a quantidade) depois do sinal. */
export function vezes(e: EstadoCalculadora, op: Operador): Passo {
  const s = { ...e, fechado: false };
  if (!s.op && s.atual) return { estado: { ...s, base: s.atual, atual: "", op }, aviso: "" };
  if (s.op && s.atual) return { estado: { ...s, fatores: [...s.fatores, { op: s.op, n: s.atual }], atual: "", op }, aviso: "" };
  if (s.op) return { estado: { ...s, op }, aviso: "" }; // trocou de × para ÷ antes de digitar o número
  return { estado: e, aviso: "Digite um valor antes." };
}

/** "=" fecha a conta toda (o termo aberto entra como notas). */
export function igual(e: EstadoCalculadora): Passo {
  if (e.fechado) return { estado: e, aviso: "" };
  const r = comprometer(e, "notas");
  if (r.aviso) return r;
  if (!r.estado.parcelas.length) return { estado: e, aviso: "Digite um valor antes." };
  return { estado: { ...r.estado, sinal: 1, fechado: true }, aviso: "" };
}

/** O que o cartão mostra: o termo em andamento (ex.: "R$ 20,00 × 5"); sem termo, o total já somado; nada, "". */
export function visor(e: EstadoCalculadora): string {
  const dig = e.base !== null ? e.base : e.atual;
  let txt = "";
  if (dig) {
    txt = reais(inteiro(dig));
    for (const f of e.fatores) txt += " " + SIMBOLO[f.op] + " " + f.n;
    if (e.op) txt += " " + SIMBOLO[e.op] + " " + e.atual;
  }
  const sinal = e.sinal < 0 ? "− " : "";
  return txt ? sinal + txt : e.sinal < 0 ? "−" : e.parcelas.length ? reais(soma(e)) : "";
}

/** A conta feita, no rodapé do cartão ("R$ 10,00 notas + R$ 0,50 moedas = R$ 10,50"). */
export function resumo(e: EstadoCalculadora): string {
  if (!e.parcelas.length) return "Some notas e moedas na calculadora";
  const partes = (["notas", "moedas"] as const)
    .filter((t) => somaDoTipo(e, t) !== 0)
    .map((t) => reais(somaDoTipo(e, t)) + " " + t);
  return (partes.length ? partes.join(" + ") + " = " : "= ") + reais(soma(e));
}

/** Só vale o valor FECHADO com "=" (o que está sendo digitado, sem fechar, não conta). */
export function finalizar(
  e: EstadoCalculadora,
): { erro: string } | { total: number; notas: number; moedas: number } {
  if (!e.fechado) {
    const aberto = e.atual || e.base !== null || e.parcelas.length;
    return aberto ? { erro: "Clique em = para fechar o valor." } : { total: 0, notas: 0, moedas: 0 };
  }
  return { total: soma(e), notas: somaDoTipo(e, "notas"), moedas: somaDoTipo(e, "moedas") };
}

/** Troca o valor por um total já fechado (ex.: "Aplicar o valor dos itens"): entra como se fosse digitado e fechado com "=". */
export function definir(e: EstadoCalculadora, c: number): EstadoCalculadora {
  if (!(c > 0)) return e;
  return { ...limpo(e), parcelas: [{ c, t: "notas" }], sinal: 1, fechado: true };
}
