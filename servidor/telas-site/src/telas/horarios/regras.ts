import { dataBR } from "../../site/formato.ts";
import type { Horas, Modelo, Opcional, Vaga } from "./tipos.ts";

// Contas e textos de Horários e Escalas (antes no começo de dist/schedules.js), sem tela e sem armazenamento. A conta das horas, o texto
// dos dias e os erros de intervalo são os mesmos que o Contrato, as Avaliações e a Ficha de Cargos leem pela ponte (ponte.ts).

export const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
export const NOMES_DOS_DIAS = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];
export const MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];
export const ORDEM_DA_SEMANA = [1, 2, 3, 4, 5, 6, 0];
export const VAGAS: [Vaga, string][] = [
  ["main", "Horário principal"],
  ["alt2", "Horário alternativo 2"],
  ["alt3", "Horário alternativo 3"],
  ["sunday", "Horário de domingo"],
  ["holiday", "Horário de feriado"],
];
export const OPCIONAIS: Opcional[] = ["alt2", "alt3", "sunday", "holiday"];
export const nomeDaVaga = (v: Vaga) => VAGAS.find((x) => x[0] === v)?.[1] ?? v;

/* ---------- Horas (HH:MM; pode passar da meia-noite) ---------- */
const minutos = (t: string | undefined) => {
  const m = /^(\d{2}):(\d{2})$/.exec(t || "");
  return m && +m[1]! < 24 && +m[2]! < 60 ? +m[1]! * 60 + +m[2]! : null;
};
const duracao = (de: string | undefined, ate: string | undefined) => {
  const a = minutos(de),
    b = minutos(ate);
  return a == null || b == null ? null : (b - a + 1440) % 1440;
};
/** Minutos em "8h00"; sem conta, "—". */
export const horasTexto = (n: number | null | undefined) =>
  n == null ? "—" : Math.floor(n / 60) + "h" + String(n % 60).padStart(2, "0");
/** Trabalho, intervalo e trabalho sem o intervalo, em minutos. */
export function calcular(inicio?: string, fim?: string, intInicio?: string, intFim?: string) {
  const work = duracao(inicio, fim),
    brk = intInicio && intFim ? duracao(intInicio, intFim) : 0;
  return { work, brk, net: work == null || brk == null ? null : work - brk };
}
/** Erros de entrada, saída e do intervalo opcional, que precisa caber entre as duas. */
export function errosDasHoras(inicio: string, fim: string, intInicio: string, intFim: string): string[] {
  const e: string[] = [];
  if (minutos(inicio) == null) e.push("Informe a hora de entrada.");
  if (minutos(fim) == null) e.push("Informe a hora de saída.");
  if (e.length) return e;
  const trabalho = duracao(inicio, fim)!;
  if (!trabalho) e.push("Entrada e saída não podem ser iguais.");
  if (!!intInicio !== !!intFim) {
    e.push("Informe início e fim do intervalo, ou deixe os dois em branco.");
    return e;
  }
  if (intInicio) {
    const a = duracao(inicio, intInicio),
      b = duracao(inicio, intFim);
    if (a == null || b == null) e.push("Intervalo inválido.");
    else if (!(a > 0 && b > a && b < trabalho)) e.push("O intervalo precisa ficar entre a entrada e a saída.");
  }
  return e;
}
export const textoDoIntervalo = (inicio?: string, fim?: string) =>
  inicio && fim ? inicio + " às " + fim + " (" + horasTexto(duracao(inicio, fim)) + ")" : "Sem intervalo";
export const textoDasHoras = (h: Horas | null | undefined) =>
  h ? h.start + " às " + h.end + " · intervalo " + textoDoIntervalo(h.breakStart, h.breakEnd) : "—";

/* ---------- Dias da semana ---------- */
/** Dias seguidos se juntam: "Seg a Sáb". */
export function textoDosDias(dias: number[]): string {
  const d = [...new Set(dias)].sort((a, b) => a - b);
  if (!d.length) return "Nenhum dia";
  if (d.length === 7) return "Todos os dias";
  const grupos: [number, number][] = [];
  for (const x of d) {
    const g = grupos[grupos.length - 1];
    if (g && x === g[1] + 1) g[1] = x;
    else grupos.push([x, x]);
  }
  return grupos
    .map(([a, b]) => (a === b ? DIAS[a] : b === a + 1 ? DIAS[a] + ", " + DIAS[b] : DIAS[a] + " a " + DIAS[b]))
    .join(", ");
}
export const textoDaFolga = (dias: number[]) => textoDosDias([0, 1, 2, 3, 4, 5, 6].filter((x) => !dias.includes(x)));

/* ---------- Cadastro (Horário / Escala) ---------- */
type SoHorario = Pick<Modelo, "padrao" | "dias">;
export const diasDeTrabalho = (j: SoHorario) =>
  Object.keys(j.dias)
    .map(Number)
    .sort((a, b) => a - b);
export const horasNoDia = (j: SoHorario, dia: number) => j.dias[dia] || j.padrao;
const CAMPOS: (keyof Horas)[] = ["start", "end", "breakStart", "breakEnd"];
const mesmasHoras = (a: Horas | undefined, b: Horas | undefined) =>
  CAMPOS.every((k) => ((a && a[k]) || "") === ((b && b[k]) || ""));
/** Jornada da semana, sem os intervalos; `intervalo` troca o de todos os dias pelo individual da pessoa. */
export const horasNaSemana = (j: SoHorario, intervalo?: [string, string] | null) =>
  diasDeTrabalho(j).reduce((t, d) => {
    const h = j.dias[d]!;
    const [a, b] = intervalo ?? [h.breakStart, h.breakEnd];
    return t + (calcular(h.start, h.end, a, b).net || 0);
  }, 0);
/** "Seg a Sáb · 08:00 às 17:00 (muda em Sáb)". */
export function textoDoModelo(j: SoHorario): string {
  const dias = diasDeTrabalho(j);
  const outros = dias.filter((d) => !mesmasHoras(j.dias[d], j.padrao));
  return (
    textoDosDias(dias) +
    " · " +
    j.padrao.start +
    " às " +
    j.padrao.end +
    (outros.length ? " (muda em " + textoDosDias(outros) + ")" : "")
  );
}
/** O intervalo individual vale em todos os dias de trabalho: precisa caber no horário de cada um. */
export function errosDoIntervalo(j: SoHorario, inicio: string, fim: string): string[] {
  for (const d of diasDeTrabalho(j)) {
    const e = errosDasHoras(j.dias[d]!.start, j.dias[d]!.end, inicio, fim);
    if (e.length) return e.map((x) => NOMES_DOS_DIAS[d] + ": " + x.replace("O intervalo", "O intervalo individual"));
  }
  return [];
}

/* ---------- Datas (AAAA-MM-DD, no relógio do aparelho; semana de segunda a domingo) ---------- */
const meioDia = (iso: string) => new Date(iso + "T12:00:00");
export const paraIso = (d: Date) =>
  d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
export const somarDias = (iso: string, n: number) => {
  const d = meioDia(iso);
  d.setDate(d.getDate() + n);
  return paraIso(d);
};
export const diaDaSemana = (iso: string) => meioDia(iso).getDay();
export const inicioDaSemana = (iso: string) => somarDias(iso, -((diaDaSemana(iso) + 6) % 7));
export const inicioDoMes = (iso: string) => iso.slice(0, 8) + "01";
export const diasDaSemana = (iso: string) => {
  const s = inicioDaSemana(iso);
  return ORDEM_DA_SEMANA.map((_, i) => somarDias(s, i));
};
export const diasDoMes = (iso: string) => {
  const primeiro = inicioDoMes(iso);
  const total = new Date(+iso.slice(0, 4), +iso.slice(5, 7), 0).getDate();
  return Array.from({ length: total }, (_, i) => somarDias(primeiro, i));
};
/** As semanas do mês, de segunda a domingo; null antes do dia 1º. A última pode ficar mais curta. */
export function semanasDoMes(iso: string): (string | null)[][] {
  const dias = diasDoMes(iso);
  const celulas = [...Array<null>((diaDaSemana(dias[0]!) + 6) % 7).fill(null), ...dias];
  return Array.from({ length: Math.ceil(celulas.length / 7) }, (_, i) => celulas.slice(i * 7, i * 7 + 7));
}
export type Visao = "week" | "month" | "year";
/** Anterior e Próximo: uma semana, um mês (no dia 1º) ou um ano. */
export function andar(visao: Visao, iso: string, n: number): string {
  if (visao === "week") return somarDias(iso, 7 * n);
  const d = meioDia(visao === "month" ? inicioDoMes(iso) : iso);
  if (visao === "month") d.setMonth(d.getMonth() + n);
  else d.setFullYear(d.getFullYear() + n);
  return paraIso(d);
}
export function tituloDoPeriodo(visao: Visao, iso: string): string {
  if (visao === "week") {
    const s = inicioDaSemana(iso);
    return "Semana de " + dataBR(s) + " a " + dataBR(somarDias(s, 6));
  }
  if (visao === "month") return MESES[+iso.slice(5, 7) - 1] + " de " + iso.slice(0, 4);
  return "Ano " + iso.slice(0, 4);
}
