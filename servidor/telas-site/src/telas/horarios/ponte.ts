import type { Conversao, HorarioNovo } from "./dados.ts";
import type { calcular } from "./regras.ts";
import type { Dados, Feriado, HorarioDoDia, InfoDoDia, Modelo, Tipo, Vaga, Vigente, Vinculo } from "./tipos.ts";

/**
 * window.CicluzJornada: o que as telas em JavaScript ainda leem dos horários e escalas (compras/organograma-multifuncional.js,
 * acessos/feriados-aparelho.js, agenda/rotina.js, avaliacoes.js e contracts.js) e, em React, a Ficha de Cargos. Os nomes em inglês são os que elas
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
  /** O cadastro de Horário / Escala, que ainda é a lista do Organograma Multifuncional. */
  adotarHorarioNovo(conv: Conversao): void;
  salvarModelo(item: HorarioNovo, campos: Pick<Modelo, "name" | "type" | "padrao" | "dias">): boolean;
  alternarAtivo(id: string): boolean;
  /** A separação dos feriados da empresa (acessos/feriados-aparelho.js). */
  feriadosParaMigrar(): Feriado[];
  retirarFeriados(ids: string[]): boolean;
};
