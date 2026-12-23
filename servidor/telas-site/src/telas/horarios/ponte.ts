import type { HorarioNovo } from "./dados.ts";
import type { calcular } from "./regras.ts";
import type { Dados, Feriado, HorarioDoDia, InfoDoDia, Modelo, Tipo, Vaga, Vigente, Vinculo } from "./tipos.ts";

/**
 * window.CicluzJornada: o que as outras telas leem dos horários e escalas (base/agenda/feriados.ts, base/agenda/rotina.ts,
 * Avaliações, Contrato de Trabalho e a Ficha de Cargos). O Organograma lê dados.ts direto. Os nomes em inglês são os que elas
 * chamam. As datas são AAAA-MM-DD; sem data, vale hoje.
 */
export type PonteJornada = {
  load(): void;
  get(): Dados;
  /** Quantas pessoas têm o cadastro hoje ou programado. */
  vinculados(id: string): number;
  /** O posto dá à pessoa o horário do cargo a partir de hoje (P-62). */
  vincularHorario(pessoaId: string, modelId: string): boolean;
  current(pessoaId: string, tipo: Tipo, dia?: string): Vinculo | null;
  effective(pessoaId: string, dia?: string): Vigente;
  dayInfo(pessoaId: string, dia: string): InfoDoDia;
  shiftFor(pessoaId: string, dia: string, vaga: Vaga): HorarioDoDia | null;
  calc: typeof calcular;
  daysText(dias: number[]): string;
  offText(dias: number[]): string;
  jornadaText(m: Pick<Modelo, "padrao" | "dias">): string;
  /** O cadastro de Horário / Escala. */
  salvarModelo(item: HorarioNovo, campos: Pick<Modelo, "name" | "type" | "padrao" | "dias">): boolean;
  alternarAtivo(id: string): boolean;
  /** A separação dos feriados da empresa (base/agenda/feriados.ts). */
  feriadosParaMigrar(): Feriado[];
  retirarFeriados(ids: string[]): boolean;
};
