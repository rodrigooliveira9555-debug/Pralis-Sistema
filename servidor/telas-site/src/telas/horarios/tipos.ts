// O que Horários e Escalas guarda. Dois documentos (DP bloco 03a, 03/12/2026): os MODELOS (cicluz-horarios-v1: jornadas, shifts e scales)
// vão ao servidor e valem em todos os aparelhos; quem trabalha em qual horário, as exceções, os horários alternativos, os feriados da
// escala e as anotações do dia (cicluz-jornadas-v1) ficam só neste aparelho (dado pessoal, P-11). Os nomes são os do documento gravado
// (em inglês, como o site gravava): não traduza, senão o que já está guardado deixa de ser lido.

/** Entrada, saída e intervalo de um dia, em "HH:MM" (intervalo vazio: sem intervalo). */
export type Horas = { start: string; end: string; breakStart?: string; breakEnd?: string };

/** Horário / Escala: `dias` guarda o horário de cada dia de trabalho (chave = dia da semana, 0 domingo); `padrao` vale sem um próprio. */
export type Modelo = {
  id: string;
  name: string;
  type?: string;
  active?: boolean;
  notes?: string;
  unitIds?: string[];
  padrao: Horas;
  dias: Record<string, Horas>;
  /** O formato do Organograma Multifuncional (28/11/2026); os campos acima são refeitos dele a cada gravação. */
  modelo?: object;
  createdAt?: string;
  updatedAt?: string;
  history?: object[];
};
/** Cadastros antigos, separados: valem para quem já estava vinculado, mas não são mais criados nem editados. */
export type Turno = Horas & { id: string; name: string; active?: boolean };
export type EscalaAntiga = { id: string; name: string; type?: string; days: number[]; active?: boolean };

export type Tipo = "jornada" | "shift" | "scale";
/** O cadastro como era no dia do vínculo. */
export type Retrato = Partial<Horas> & {
  name?: string;
  type?: string;
  padrao?: Horas;
  dias?: Record<string, Horas>;
  unitIds?: string[];
  days?: number[];
};
/** Vínculo de uma pessoa a um cadastro, a partir de uma data. Só se acrescenta: os anteriores são o histórico. */
export type Vinculo = {
  id: string;
  personId: string;
  kind: Tipo;
  modelId: string;
  from: string;
  /** Intervalo individual: vale só para a pessoa, em todos os dias de trabalho. */
  breakStart?: string;
  breakEnd?: string;
  snapshot?: Retrato;
  createdAt: string;
};
export type Excecao = {
  id: string;
  personId: string;
  date: string;
  kind: string;
  scaleId?: string;
  note?: string;
  cancelledAt?: string;
};
/** Qual horário vale no dia: o principal (vinculado) ou um dos opcionais da pessoa. */
export type Vaga = "main" | "alt2" | "alt3" | "sunday" | "holiday";
export type Opcional = Exclude<Vaga, "main">;
export type Alternativos = Partial<Record<Opcional, string>> & {
  id: string;
  personId: string;
  from: string;
  createdAt: string;
  by?: string;
};
export type Feriado = { id: string; date: string; name: string; createdAt?: string; cancelledAt?: string };
export type DiaLancado = { work: boolean; slot: Vaga; note?: string; at?: string; by?: string };
/** Trabalha, folga ou sem escala (null), e com qual horário. */
export type Situacao = { work: boolean | null; slot: Vaga; note?: string; explicit?: boolean };
export type RegistroDoDia = {
  id: string;
  personId: string;
  date: string;
  before: Situacao;
  after: Situacao;
  at: string;
  by?: string;
};

export type Dados = {
  version: 1;
  jornadas: Modelo[];
  shifts: Turno[];
  scales: EscalaAntiga[];
  links: Vinculo[];
  exceptions: Excecao[];
  sets: Alternativos[];
  holidays: Feriado[];
  days: Record<string, Record<string, DiaLancado>>;
  dayLog: RegistroDoDia[];
};

/** O horário de um dia, com o intervalo que vale para a pessoa (o dela ou o do cadastro). */
export type HorarioDoDia = {
  shift: Turno;
  breakStart: string;
  breakEnd: string;
};
/** O que vale para a pessoa num dia: o cadastro vinculado ou, sem ele, os dois antigos. */
export type Vigente = {
  jornada: Modelo | null;
  shiftLink: Vinculo | null;
  scaleLink: Vinculo | null;
  shift: Turno | undefined;
  scale: EscalaAntiga | undefined;
  breakStart: string;
  breakEnd: string;
  ownBreak: boolean;
  weekNet: number | null;
};
/** Um dia da escala: o lançado (explicit) ou o que o cadastro vinculado diz; work null = sem escala. */
export type InfoDoDia = Situacao & { explicit: boolean; holiday: Feriado | null; minutes: number };
