import type { LugarDp, PostoDp } from "@cicluz/shared";

// DES - Quadro de Lotação (DP bloco 03b): previsto × ocupado, sem React (testável). O previsto vem do servidor (GET /api/dp/postos);
// o ocupado vem das pessoas DESTE aparelho (cicluz-pessoas-v1), com a mesma regra do Organograma Multifuncional (pessoasDoPosto):
// pessoa ATIVA, com o cargo do posto (jobKey) e o lugar (orgUnitIds); com dois postos do mesmo cargo no lugar, decide o horário atual
// dela (cicluz-jornadas-v1). No bloco 04 as pessoas passam a vir do servidor e só a leitura muda.

export type PessoaAparelho = { id: string; status?: string; jobKey?: string; orgUnitIds?: string[] };
type Vinculo = { personId?: string; kind?: string; modelId?: string; from?: string; createdAt?: string };

export type LinhaLotacao = {
  posto: PostoDp;
  ocupadas: number;
  situacao: "completo" | "falta" | "acima" | "sem-vaga";
  diferenca: number;
};
export type GrupoLotacao = { lugar: LugarDp; caminho: string; linhas: LinhaLotacao[] };
export type Resumo = { previstas: number; ocupadas: number; faltam: number; acima: number };

function lerJson(armazem: Pick<Storage, "getItem">, chave: string): unknown {
  try {
    return JSON.parse(armazem.getItem(chave) || "null");
  } catch {
    return null;
  }
}

/** Pessoas ativas e o horário atual de cada uma (id do modelo), lidos do aparelho. `null` = o aparelho não tem o cadastro. */
export function lerAparelho(armazem: Pick<Storage, "getItem">, hoje: string) {
  const doc = lerJson(armazem, "cicluz-pessoas-v1") as { people?: unknown } | null;
  const pessoas = Array.isArray(doc?.people)
    ? (doc.people as PessoaAparelho[]).filter((p) => p && p.status === "ATIVO")
    : null;
  const jornadas = lerJson(armazem, "cicluz-jornadas-v1") as { links?: unknown } | null;
  const vinculos = Array.isArray(jornadas?.links) ? (jornadas.links as Vinculo[]) : [];
  const horarioAtual = new Map<string, string>();
  vinculos
    .filter((v) => v.kind === "jornada" && v.personId && v.modelId && v.from && v.from <= hoje)
    .sort((a, b) => (a.from ?? "").localeCompare(b.from ?? "") || (a.createdAt ?? "").localeCompare(b.createdAt ?? ""))
    .forEach((v) => horarioAtual.set(String(v.personId), String(v.modelId)));
  return { pessoas, horarioAtual };
}

/** Quantas pessoas ocupam o posto (regra do Organograma). */
export function ocupadasDoPosto(
  posto: PostoDp,
  postosDoLugar: PostoDp[],
  pessoas: PessoaAparelho[],
  horarioAtual: Map<string, string>,
) {
  const doLugar = pessoas.filter(
    (p) => String(p.jobKey ?? "") === posto.cargoId && (p.orgUnitIds ?? []).includes(posto.localId),
  );
  const mesmos = postosDoLugar.filter((x) => x.cargoId === posto.cargoId);
  if (mesmos.length < 2) return doLugar.length;
  return doLugar.filter((p) => {
    const h = horarioAtual.get(String(p.id));
    return (mesmos.find((x) => x.horarioId && x.horarioId === h) ?? mesmos[0])!.id === posto.id;
  }).length;
}

export function situacaoDaLinha(previstas: number, ocupadas: number): Pick<LinhaLotacao, "situacao" | "diferenca"> {
  if (previstas === 0 && ocupadas === 0) return { situacao: "sem-vaga", diferenca: 0 };
  if (ocupadas < previstas) return { situacao: "falta", diferenca: previstas - ocupadas };
  if (ocupadas > previstas) return { situacao: "acima", diferenca: ocupadas - previstas };
  return { situacao: "completo", diferenca: 0 };
}

/** Grupos por lugar (só os que têm posto), na ordem da árvore, com o caminho "Área › Setor › Local". */
export function montarQuadro(
  lugares: LugarDp[],
  postos: PostoDp[],
  pessoas: PessoaAparelho[],
  horarioAtual: Map<string, string>,
) {
  const porId = new Map(lugares.map((l) => [l.id, l]));
  const filhos = new Map<string | null, LugarDp[]>();
  for (const l of lugares) filhos.set(l.paiId, [...(filhos.get(l.paiId) ?? []), l]);
  for (const lista of filhos.values()) lista.sort((a, b) => a.ordem - b.ordem);
  const emOrdem: LugarDp[] = [];
  const andar = (pai: string | null) => (filhos.get(pai) ?? []).forEach((l) => (emOrdem.push(l), andar(l.id)));
  andar(null);
  const caminho = (l: LugarDp) => {
    const nomes: string[] = [];
    for (let x: LugarDp | undefined = l; x; x = x.paiId ? porId.get(x.paiId) : undefined) nomes.unshift(x.nome);
    return nomes.join(" › ");
  };
  const grupos: GrupoLotacao[] = [];
  for (const lugar of emOrdem) {
    const doLugar = postos.filter((p) => p.localId === lugar.id);
    if (!doLugar.length) continue;
    const linhas = doLugar.map((posto) => {
      const ocupadas = ocupadasDoPosto(posto, doLugar, pessoas, horarioAtual);
      return { posto, ocupadas, ...situacaoDaLinha(posto.vagasPrevistas, ocupadas) };
    });
    grupos.push({ lugar, caminho: caminho(lugar), linhas });
  }
  const resumo: Resumo = { previstas: 0, ocupadas: 0, faltam: 0, acima: 0 };
  for (const { linhas } of grupos)
    for (const l of linhas) {
      resumo.previstas += l.posto.vagasPrevistas;
      resumo.ocupadas += l.ocupadas;
      if (l.situacao === "falta") resumo.faltam += l.diferenca;
      if (l.situacao === "acima") resumo.acima += l.diferenca;
    }
  return { grupos, resumo };
}
