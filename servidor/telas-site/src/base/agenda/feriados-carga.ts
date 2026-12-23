// Feriados de 2026 a 2030 — Brasil, Minas Gerais, Zona da Mata, Juiz de Fora (01/12/2026, pedido do Washington).
// Regras puras e dados da carga inicial; testado em tests/feriados-dominio.cjs (as datas móveis são conferidas pelo cálculo da Páscoa).
// O cadastro tem só data e nome (Configurações › Empresa › Feriados): a abrangência abaixo é só para quem confere a lista, não é gravada.
// Fontes conferidas em 01/12/2026:
//  - Nacionais: Lei 662/1949 (Confraternização, Dia do Trabalhador, Natal…), Lei 10.607/2002 (Finados, Proclamação), Lei 6.802/1980 (12/10),
//    Lei 14.759/2023 (20/11, Consciência Negra, nacional desde 2023); Sexta-feira da Paixão pela Lei 9.093/1995, art. 2º, e prática nacional.
//  - Municipais de Juiz de Fora: Corpus Christi e Santo Antônio (13/06), Lei municipal 8.733/1995 (calendário de feriados locais do TRT-3).
//  - Fora da carga (conferido): 31/05 (aniversário da cidade), 16/07 (Dia de Minas: data cívica, não feriado nem ponto facultativo estadual),
//    15/08 e Domingo de Páscoa não são feriados cadastrados; Carnaval, Dia do Servidor, vésperas de Natal e Ano-Novo são ponto facultativo (decreto de cada ano).
// Datas de 2027 a 2030 são projeções das regras vigentes: valem até uma lei ou decreto novo dizer outra coisa.

export const ANOS = [2026, 2027, 2028, 2029, 2030];
/** [nome, abrangência, datas "DD/MM" de 2026 a 2030]. */
export const TABELA: [string, string, string[]][] = [
  ["Confraternização Universal", "Nacional", ["01/01", "01/01", "01/01", "01/01", "01/01"]],
  ["Sexta-feira Santa", "Religioso", ["03/04", "26/03", "14/04", "30/03", "19/04"]],
  ["Tiradentes", "Nacional", ["21/04", "21/04", "21/04", "21/04", "21/04"]],
  ["Dia do Trabalhador", "Nacional", ["01/05", "01/05", "01/05", "01/05", "01/05"]],
  ["Corpus Christi", "Municipal", ["04/06", "27/05", "15/06", "31/05", "20/06"]],
  ["Santo Antônio", "Municipal", ["13/06", "13/06", "13/06", "13/06", "13/06"]],
  ["Independência do Brasil", "Nacional", ["07/09", "07/09", "07/09", "07/09", "07/09"]],
  ["Nossa Senhora Aparecida", "Nacional", ["12/10", "12/10", "12/10", "12/10", "12/10"]],
  ["Finados", "Nacional", ["02/11", "02/11", "02/11", "02/11", "02/11"]],
  ["Proclamação da República", "Nacional", ["15/11", "15/11", "15/11", "15/11", "15/11"]],
  ["Dia Nacional de Zumbi e da Consciência Negra", "Nacional", ["20/11", "20/11", "20/11", "20/11", "20/11"]],
  ["Natal", "Nacional", ["25/12", "25/12", "25/12", "25/12", "25/12"]],
];

export type FeriadoDaCarga = { date: string; name: string };
/** Os registros da carga, em ordem cronológica: { date: 'AAAA-MM-DD', name }. Sem fuso: a data é montada em texto. */
export const LOTE: FeriadoDaCarga[] = TABELA.flatMap(([name, , datas]) =>
  datas.map((dm, i) => ({ date: ANOS[i] + "-" + dm.slice(3, 5) + "-" + dm.slice(0, 2), name })),
).sort((a, b) => a.date.localeCompare(b.date));

/**
 * O que falta cadastrar: itens da carga cuja DATA não tem nenhum registro (ativo ou cancelado). Cancelado conta: quem cancelou um feriado
 * não o vê voltar; quem já cadastrou a data com outro nome também não é sobrescrito. Rodar de novo devolve lista vazia.
 */
export function faltantes(
  existentes: readonly ({ date?: string } | null | undefined)[],
  lote = LOTE,
): FeriadoDaCarga[] {
  const tem = new Set((Array.isArray(existentes) ? existentes : []).filter(Boolean).map((h) => h.date));
  return lote.filter((x) => !tem.has(x.date) && Boolean(tem.add(x.date)));
}
