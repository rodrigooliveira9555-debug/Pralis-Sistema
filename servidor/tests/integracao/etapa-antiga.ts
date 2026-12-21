import { FichaTecnica as FT } from "@cicluz/shared";

// Demanda de 21/12/2026, entrega 4 (0091): os testes de antes montam a etapa com o tempo, os bens, o 5S e os ingredientes nela. Este
// ajudante passa a etapa para sub-etapas pela MESMA regra da conversão da 0091 (servidor/db/migrations/0091_subetapas.sql), para os
// cenários de antes continuarem valendo com os mesmos números. Só para testes.
type BemAntigo = {
  bemId: string;
  papel?: "equipamento" | "utensilio";
  principal?: boolean;
  tempoMin?: number | null;
  tempoModo?: FT.ModoTempo | null;
  acompanhamento?: FT.AcompanhamentoEtapa | null;
  minutosPresos?: number | null;
  juntoAnterior?: boolean;
};
type ApoioAntigo = {
  id: string;
  senso:
    "utilizacao" | "organizacao" | "higiene" | "padronizacao" | "disciplina";
  tipo?: string | null;
  escopo: "ambiente" | "equipamento" | "utensilio" | "ingrediente";
  tempoMin: number;
  tempoModo: "fixo" | "por_ciclo";
  bemIds?: string[];
};
export type EtapaAntiga = Record<string, unknown> & {
  id: string;
  tempoMin?: number;
  tempoModo?: FT.ModoTempo;
  acompanhamento?: FT.AcompanhamentoEtapa;
  minutosPresos?: number | null;
  nivelMinimo?: FT.NivelEtapa | null;
  itens?: string[];
  bens?: BemAntigo[];
  apoio?: ApoioAntigo[];
};
const NOME_SENSO = {
  utilizacao: "Utilização",
  padronizacao: "Padronização",
  disciplina: "Disciplina",
} as const;

export function comSubetapas(e: EtapaAntiga): FT.EtapaFicha {
  const {
    tempoMin = 0,
    tempoModo = "por_ciclo",
    acompanhamento = "com",
    minutosPresos = null,
    nivelMinimo = null,
    itens = [],
    bens = [],
    apoio = [],
    ...resto
  } = e;
  const nivel = nivelMinimo ?? null;
  const item = (bemId: string, principal = false): FT.ItemSubetapa => ({
    ...FT.itemVazio(),
    bemId,
    principal,
  });
  const subetapas: FT.Subetapa[] = [];
  const comTempo = bens.filter(
    (b) => b.tempoMin != null && b.acompanhamento != null,
  );
  comTempo.forEach((b, i) =>
    subetapas.push({
      ...FT.subetapaVazia(`${e.id}-b${i}`, "patrimonio"),
      nivel,
      tempoMin: Number(b.tempoMin),
      tempoModo: b.tempoModo ?? "por_ciclo",
      acompanhamento: b.acompanhamento!,
      minutosPresos:
        b.acompanhamento === "parcial" ? (b.minutosPresos ?? null) : null,
      juntoAnterior: i > 0 && Boolean(b.juntoAnterior),
      itens: [item(b.bemId, Boolean(b.principal))],
    }),
  );
  if (!comTempo.length && (tempoMin > 0 || bens.length))
    subetapas.push({
      ...FT.subetapaVazia(`${e.id}-e`, "patrimonio"),
      nivel,
      tempoMin,
      tempoModo,
      acompanhamento,
      minutosPresos: acompanhamento === "parcial" ? minutosPresos : null,
    });
  const primeira = subetapas[0];
  if (primeira)
    for (const b of bens.filter((x) => !comTempo.includes(x)))
      primeira.itens.push(item(b.bemId, Boolean(b.principal)));
  for (const a of apoio) {
    const marcados = a.bemIds?.length
      ? a.bemIds
      : a.escopo === "equipamento" || a.escopo === "utensilio"
        ? bens
            .filter((b) => (b.papel ?? "equipamento") === a.escopo)
            .map((b) => b.bemId)
        : [];
    const outro =
      a.senso === "utilizacao" ||
      a.senso === "padronizacao" ||
      a.senso === "disciplina";
    subetapas.push({
      ...FT.subetapaVazia(
        `${e.id}-${a.id}`,
        a.escopo === "ingrediente" ? "ingredientes" : "patrimonio",
      ),
      nivel,
      tarefas:
        a.senso === "organizacao"
          ? ["organizar"]
          : a.senso === "higiene"
            ? ["higienizar"]
            : [],
      tempoMin: a.tempoMin,
      tempoModo: a.tempoModo,
      acompanhamento: "com",
      observacao: outro
        ? `Senso do 5S de antes: ${NOME_SENSO[a.senso as keyof typeof NOME_SENSO]}${a.tipo ? ` (${a.tipo})` : ""}`
        : (a.tipo ?? null),
      itens: [...new Set(marcados)].map((bemId) => item(bemId)),
    });
  }
  if (itens.length)
    subetapas.push({
      ...FT.subetapaVazia(`${e.id}-i`, "ingredientes"),
      tempoModo: "fixo",
      itens: itens.map((estruturaId) => ({ ...FT.itemVazio(), estruturaId })),
    });
  return {
    ...(resto as Omit<FT.EtapaFicha, "subetapas">),
    subetapas: FT.naOrdemDoDesenho(subetapas),
  };
}
