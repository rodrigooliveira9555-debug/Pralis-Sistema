import { abreManutencao, situacaoDoPrazo, type PendenciaLinha } from "@cicluz/shared/dp/avaliacao-setor-regras.ts";

// Resumo e filtros da Avaliação do setor (pedido do Marco, 10/12/2026: "mais rica, profissional"), com o que a API já devolve
// (GET /api/dp/avaliacao-setor: todas as pendentes e as 200 confirmadas mais recentes). Nada aqui decide: só conta e ordena.

/** Em aberto = ainda pede alguém: pendente, manutenção agendada e aquisição com prazo. Manutenção sem a situação do Patrimônio
 * (apagada lá) não conta: o selo mostra "fora do Patrimônio". */
export function emAberto(p: PendenciaLinha): boolean {
  if (p.situacao === "pendente") return true;
  if (p.situacao !== "confirmada") return false;
  if (p.tipo === "insumo") return false; // o pedido urgente já foi enviado ao fornecedor
  if (p.manutencaoId) return p.manutencaoSituacao === "agendada";
  return true; // aquisição: segue com o prazo
}

export const vencida = (p: PendenciaLinha, hoje: string) =>
  p.situacao === "confirmada" && emAberto(p) && situacaoDoPrazo(p.prazo, false, hoje) === "vencida";

export type ResumoAvaliacao = {
  pendentes: number;
  /** Bens com problema que seguem em aberto, por estado. */
  parcial: number;
  parado: number;
  faltando: number;
  insumos: number;
  manutencoes: number;
  aquisicoes: number;
  vencidas: number;
  /** O prazo aberto mais próximo (AAAA-MM-DD), para a linha do resumo. */
  proximoPrazo: string | null;
};

export function resumoDaAvaliacao(pendencias: readonly PendenciaLinha[], hoje: string): ResumoAvaliacao {
  const abertas = pendencias.filter(emAberto);
  const bens = abertas.filter((p) => p.tipo === "bem");
  const andamento = abertas.filter((p) => p.situacao === "confirmada");
  const prazos = andamento
    .map((p) => p.prazo)
    .filter((x): x is string => !!x && x >= hoje)
    .sort();
  return {
    pendentes: pendencias.filter((p) => p.situacao === "pendente").length,
    parcial: bens.filter((p) => p.estado === "parcial").length,
    parado: bens.filter((p) => p.estado === "nao_funciona").length,
    faltando: bens.filter((p) => p.estado === "faltando").length,
    insumos: pendencias.filter((p) => p.situacao === "pendente" && p.tipo === "insumo").length,
    manutencoes: andamento.filter((p) => p.manutencaoId).length,
    aquisicoes: andamento.filter((p) => p.tipo === "bem" && !p.manutencaoId).length,
    vencidas: andamento.filter((p) => vencida(p, hoje)).length,
    proximoPrazo: prazos[0] ?? null,
  };
}

export type TipoFiltro = "" | "manutencao" | "faltando" | "insumo";
export type FiltrosPendencia = { setor: string; tipo: TipoFiltro; mostrar: "abertas" | "todas" };

/** De que tipo é a pendência no filtro: equipamento que pede manutenção, bem faltando ou insumo. */
export const tipoDaPendencia = (p: PendenciaLinha): Exclude<TipoFiltro, ""> =>
  p.tipo === "insumo" ? "insumo" : abreManutencao(p.estado) ? "manutencao" : "faltando";

export const casaFiltro = (p: PendenciaLinha, f: Pick<FiltrosPendencia, "setor" | "tipo">) =>
  (!f.setor || p.localId === f.setor) && (!f.tipo || tipoDaPendencia(p) === f.tipo);

/** Os setores que aparecem nas pendências, pelo nome, para o filtro. */
export const setoresDasPendencias = (pendencias: readonly PendenciaLinha[]) =>
  [...new Map(pendencias.map((p) => [p.localId, p.setor])).entries()]
    .map(([id, nome]) => ({ id, nome }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

/** Em andamento: a vencida primeiro, depois o prazo mais perto; sem prazo (pedido enviado) no fim. */
export function ordenarAndamento(lista: readonly PendenciaLinha[], hoje: string): PendenciaLinha[] {
  const peso = (p: PendenciaLinha) => (vencida(p, hoje) ? 0 : emAberto(p) ? 1 : 2);
  return [...lista].sort(
    (a, b) => peso(a) - peso(b) || (a.prazo ?? "9999").localeCompare(b.prazo ?? "9999") || a.nome.localeCompare(b.nome),
  );
}
