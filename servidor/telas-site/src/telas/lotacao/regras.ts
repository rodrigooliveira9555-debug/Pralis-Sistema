import type { GrupoLotacao, LinhaLotacao } from "@cicluz/shared/dp/lotacao.ts";
import { dobrar } from "../../site/formato.ts";

// Filtros e números do DES - Quadro de Lotação (10/12/2026, pedido do Marco: telas do DP mais ricas). Só leitura sobre o quadro do
// shared (montarQuadro): nada aqui muda vaga nem pessoa.

export type Mostrar = "" | "falta" | "acima" | "completo";
export const OPCOES_MOSTRAR: [Mostrar, string][] = [
  ["", "Todos os postos"],
  ["falta", "Só os que faltam pessoas"],
  ["acima", "Só os acima do previsto"],
  ["completo", "Só os completos"],
];

/** O posto passa no filtro: a situação escolhida e a busca no cargo, no horário ou no caminho do lugar (sem acento). */
export function passa(l: LinhaLotacao, caminho: string, mostrar: Mostrar, busca: string) {
  if (mostrar && l.situacao !== mostrar) return false;
  const q = dobrar(busca.trim());
  if (!q) return true;
  return dobrar([l.posto.cargoNome, l.posto.horarioNome, caminho].join(" ")).includes(q);
}

/** Os grupos só com os postos que passam (grupo vazio sai). */
export const filtrar = (grupos: GrupoLotacao[], mostrar: Mostrar, busca: string) =>
  grupos
    .map((g) => ({ ...g, linhas: g.linhas.filter((l) => passa(l, g.caminho, mostrar, busca)) }))
    .filter((g) => g.linhas.length);

/** Ocupação de um lugar ou do quadro: "2 de 3 vagas" e se pede atenção (faltam ou passam pessoas). */
export function ocupacao(linhas: LinhaLotacao[]) {
  const previstas = linhas.reduce((t, l) => t + l.posto.vagasPrevistas, 0);
  const ocupadas = linhas.reduce((t, l) => t + l.ocupadas, 0);
  return {
    previstas,
    ocupadas,
    texto: ocupadas + " de " + previstas + (previstas === 1 ? " vaga" : " vagas"),
    alerta: linhas.some((l) => l.situacao === "falta" || l.situacao === "acima"),
  };
}

/** Percentual de vagas ocupadas (sem passar de 100: quem está acima conta à parte). Sem vaga prevista: null. */
export const percentual = (previstas: number, ocupadas: number) =>
  previstas ? Math.round((Math.min(ocupadas, previstas) / previstas) * 100) : null;
