// Contas e textos do Horário / Escala (Rodrigo, 27/11/2026; antes em dist/compras/organograma-multifuncional.js), sem tela e sem
// armazenamento. Horas em "HH:MM"; durações em minutos. Os dias são "0" (domingo) a "6", como o cadastro grava.
// REGRA: da entrada ao início do intervalo e do fim do intervalo à saída, no máximo 6 horas seguidas; sem intervalo, a jornada inteira no
// máximo 6 horas. Horas do dia = carga ÷ dias de trabalho (no 12x36, ÷ 3,5 plantões por semana); saída = entrada + horas do dia + intervalo.

export type Jornada = { entrada: string; saida: string; intervaloInicio: string; intervaloMin: number };
export type Domingo = {
  compensado: boolean | null;
  /** O dia de folga da semana que compensa o domingo. */
  diaCompensa: string;
  folgaQtd: number;
  /** Quais domingos do mês folga (1 a 4). */
  folgaDomingos: number[];
};
export type FeriadoDoHorario = { trabalha: boolean | null; compensado: boolean | null };
/** O horário como o cadastro o guarda (o campo `modelo` de cicluz-horarios-v1). Os campos opcionais faltam nos gravados antes deles. */
export type Horario = Jornada & {
  id: string;
  nome: string;
  sigla?: string;
  nomeModo?: string;
  escala: string;
  dias: string[];
  /** Os dias com horário próprio. */
  porDia?: Record<string, Jornada>;
  /** Horas por semana (com fração). */
  cargaSemanal: number;
  cargaModo?: string;
  domingo?: Domingo | null;
  feriado?: FeriadoDoHorario | null;
  nomeAntigo?: string;
  /** O que não coube nas regras novas na conversão do cadastro antigo. */
  revisar?: string[];
};
export type HorarioDoCadastro = Horario & { ativo: boolean };

export const DIAS: readonly (readonly [chave: string, curto: string, longo: string])[] = [
  ["1", "Seg", "Segunda-feira"],
  ["2", "Ter", "Terça-feira"],
  ["3", "Qua", "Quarta-feira"],
  ["4", "Qui", "Quinta-feira"],
  ["5", "Sex", "Sexta-feira"],
  ["6", "Sáb", "Sábado"],
  ["0", "Dom", "Domingo"],
];
export const ORDEM = DIAS.map((d) => d[0]);
export const diaCurto = (d: string) => DIAS.find((x) => x[0] === d)?.[1] ?? "?";
export const diaLongo = (d: string) => DIAS.find((x) => x[0] === d)?.[2] ?? "?";
export const naOrdem = (dias: Iterable<string>) => {
  const s = new Set(dias);
  return ORDEM.filter((d) => s.has(d));
};

/** Escala e quantos dias de trabalho ela pede (no 12x36 é um dia sim, um dia não: null). A 6x1 saiu (nova lei trabalhista). */
export const ESCALAS: readonly (readonly [escala: string, dias: number | null])[] = [
  ["5x2", 5],
  ["4x3", 4],
  ["12x36", null],
];
export const diasDaEscala = (escala: string) => ESCALAS.find((e) => e[0] === escala)?.[1] ?? null;
export const ESCALA_FORA: Record<string, string> = {
  "6x1": "A escala 6x1 não vale mais (nova lei trabalhista): escolha outra escala.",
};
export const DURACOES: readonly (readonly [string, string])[] = [
  ["0", "Sem intervalo"],
  ["30", "30 min"],
  ["60", "1 hora"],
  ["90", "1h30"],
  ["120", "2 horas"],
];
/** Carga máxima por semana no cadastro (Rodrigo, 27/11/2026). */
export const CARGA_MAX = 42;
export const SEIS_HORAS = 360;

/* ---------- Horas ---------- */
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
export const ehHora = (t: string | undefined): t is string => HORA.test(t || "");
export const minDe = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
/** Minutos de uma hora até a outra; pode passar da meia-noite. */
export const vao = (a: string, b: string) => (minDe(b) - minDe(a) + 1440) % 1440;
/** Minutos em "HH:MM" (a carga da semana passa de 24 horas: não é hora do relógio). */
export const hhmm = (m: number) => {
  const x = Math.max(0, Math.round(m));
  return String(Math.floor(x / 60)).padStart(2, "0") + ":" + String(x % 60).padStart(2, "0");
};
export const horaMais = (t: string, m: number) => hhmm((minDe(t) + m) % 1440);
export const minutosDe = (t: string) => (/^\d\d:[0-5]\d$/.test(t) ? minDe(t) : 0);
/** Duração em texto: "8h24", "30 min". */
export const duracaoTexto = (m: number) => {
  const h = Math.floor(m / 60);
  const r = Math.round(m % 60);
  return h ? h + "h" + (r ? String(r).padStart(2, "0") : "") : r + " min";
};
export const horasTexto = (h: number) => String(Math.round(h * 10) / 10).replace(".", ",") + "h";
/** Minutos trabalhados num dia (sem o intervalo). */
export const liquido = (x: Jornada) =>
  vao(x.entrada, x.saida) - (x.intervaloInicio ? Number(x.intervaloMin || 0) : 0);
/** O horário de um dia: o próprio do dia ou o de todos os dias. */
export const doDia = (h: Jornada & Pick<Horario, "porDia">, d: string): Jornada => h.porDia?.[d] || h;
/** Carga da semana em minutos (no 12x36, a média: 3,5 plantões por semana). */
export const cargaCalculada = (h: Jornada & Pick<Horario, "escala" | "dias" | "porDia">) =>
  h.escala === "12x36" ? liquido(h) * 3.5 : h.dias.reduce((t, d) => t + liquido(doDia(h, d)), 0);

/* ---------- Textos ---------- */
/** Três dias seguidos ou mais se juntam: "Seg a Sex". */
export function textoDosDias(dias: Iterable<string>): string {
  const semana = naOrdem(dias);
  const partes: string[] = [];
  for (let i = 0; i < semana.length; ) {
    let j = i;
    while (j + 1 < semana.length && ORDEM.indexOf(semana[j + 1]!) === ORDEM.indexOf(semana[j]!) + 1) j++;
    if (j - i >= 2) partes.push(diaCurto(semana[i]!) + " a " + diaCurto(semana[j]!));
    else partes.push(...semana.slice(i, j + 1).map(diaCurto));
    i = j + 1;
  }
  return partes.join(", ") || "—";
}
const temDiaProprio = (h: Pick<Horario, "porDia">) => Object.keys(h.porDia ?? {}).length > 0;
/** Nome montado: escala · entrada às saída (almoço) · dias · carga da semana. */
export const nomeMontado = (v: Omit<Horario, "id" | "nome">) =>
  [
    v.escala || "",
    ehHora(v.entrada) && ehHora(v.saida)
      ? v.entrada +
        " às " +
        v.saida +
        (ehHora(v.intervaloInicio)
          ? " (almoço " + v.intervaloInicio + " às " + horaMais(v.intervaloInicio, Number(v.intervaloMin || 0)) + ")"
          : "")
      : "",
    v.escala !== "12x36" ? naOrdem(v.dias).map(diaCurto).join(", ") : "",
    temDiaProprio(v) ? textoDosDias(Object.keys(v.porDia!)) + " diferente" : "",
    v.cargaSemanal ? duracaoTexto(Math.round(v.cargaSemanal * 60)) : "",
  ]
    .filter(Boolean)
    .join(" · ");
const ordinais = (ks: number[]) => ks.map((k) => k + "º").join(" e ");
const textoDoDomingo = (d: Domingo) =>
  " · domingo " +
  (d.compensado ? "compensado na " + diaCurto(d.diaCompensa) : "sem compensação") +
  ", folga " +
  ordinais(d.folgaDomingos || []) +
  " domingo do mês";
const textoDoFeriado = (f: FeriadoDoHorario) =>
  " · feriado: " + (f.trabalha ? "trabalha" + (f.compensado ? ", compensado" : ", sem compensação") : "folga");
/** A linha de explicação do horário nas listas. */
export const textoDoHorario = (h: Horario) =>
  (h.escala ? h.escala + " · " : "") +
  (h.escala === "12x36" ? "um dia sim, um dia não" : textoDosDias(h.dias)) +
  " · " +
  h.entrada +
  "–" +
  h.saida +
  (h.intervaloInicio
    ? " · intervalo " + h.intervaloInicio + " (" + duracaoTexto(Number(h.intervaloMin || 0)) + ")"
    : "") +
  (temDiaProprio(h) ? " · horário próprio: " + textoDosDias(Object.keys(h.porDia!)) : "") +
  (h.cargaSemanal ? " · " + String(h.cargaSemanal).replace(".", ",") + "h/semana" : "") +
  (h.domingo ? textoDoDomingo(h.domingo) : "") +
  (typeof h.feriado?.trabalha === "boolean" ? textoDoFeriado(h.feriado) : "");

/** Confere um horário (o de todos os dias ou o de um dia); qual: como a mensagem começa. Devolve o problema, ou "". */
export function conferirJornada(x: Jornada, qual: string): string {
  if (!ehHora(x.entrada)) return qual + "informe a hora de entrada (HH:MM).";
  if (!ehHora(x.saida)) return qual + "informe as horas de trabalho para calcular a saída.";
  if (x.entrada === x.saida) return qual + "entrada e saída não podem ser iguais.";
  const total = vao(x.entrada, x.saida);
  if (!x.intervaloInicio)
    return total > SEIS_HORAS
      ? qual + "são " + duracaoTexto(total) + " seguidas. Acima de 6 horas é preciso ter intervalo."
      : "";
  if (!ehHora(x.intervaloInicio)) return qual + "informe o início do intervalo (HH:MM).";
  const antes = vao(x.entrada, x.intervaloInicio);
  const dur = Number(x.intervaloMin || 0);
  if (!dur) return qual + "escolha a duração do intervalo.";
  if (antes <= 0 || antes + dur >= total)
    return qual + "o intervalo precisa ficar entre a entrada e a saída (" + x.saida + ").";
  const depois = total - antes - dur;
  if (antes > SEIS_HORAS)
    return (
      qual +
      "da entrada (" +
      x.entrada +
      ") ao início do intervalo (" +
      x.intervaloInicio +
      ") são " +
      duracaoTexto(antes) +
      ": o máximo é 6 horas."
    );
  if (depois > SEIS_HORAS)
    return (
      qual +
      "do fim do intervalo (" +
      horaMais(x.intervaloInicio, dur) +
      ") à saída (" +
      x.saida +
      ") são " +
      duracaoTexto(depois) +
      ": o máximo é 6 horas."
    );
  return "";
}

/* ---------- O trabalho num dia (a visão Barra e a semana da lista) ---------- */
export type Trabalho = { entrada: string; saida: string; almoco: [string, string] | null };
/** O trabalho do horário no dia ("feriado" ou o dia da semana); null: folga. No 12x36 o dia certo é o da Escala Individual: vale o plantão. */
export function trabalhoNoDia(h: Horario | null | undefined, dia: string): Trabalho | null {
  if (!h || !ehHora(h.entrada) || !ehHora(h.saida)) return null;
  if (dia === "feriado") {
    if (!h.feriado?.trabalha) return null;
  } else if (h.escala !== "12x36" && !(h.dias || []).includes(dia)) return null;
  const x = dia === "feriado" ? h : doDia(h, dia);
  const min = Number(x.intervaloMin);
  return {
    entrada: x.entrada,
    saida: x.saida,
    almoco: x.intervaloInicio && min ? [x.intervaloInicio, horaMais(x.intervaloInicio, min)] : null,
  };
}
export const MIN_DIA = 1440;
/** Os trechos trabalhados do dia, em minutos: o almoço é o vão e quem passa da meia-noite vira dois pedaços. */
export function trechosDoDia(t: Trabalho): [number, number][] {
  const pares: [string, string][] = t.almoco
    ? [
        [t.entrada, t.almoco[0]],
        [t.almoco[1], t.saida],
      ]
    : [[t.entrada, t.saida]];
  return pares.flatMap(([a, b]): [number, number][] => {
    const i = minDe(a);
    const f = minDe(b);
    if (f > i) return [[i, f]];
    const pedacos: [number, number][] = [
      [i, MIN_DIA],
      [0, f],
    ];
    return pedacos.filter(([x, y]) => y > x);
  });
}
