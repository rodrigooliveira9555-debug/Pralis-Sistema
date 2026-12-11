import type { ColaboradorResumo } from "./colaboradores.ts";
import type { LugarDp, PostoDp } from "./postos.ts";

// DES - Quadro de Lotação (DP bloco 03b): previsto × ocupado, sem dependências. A tela React do site importa daqui
// (servidor/telas-site/src/telas/lotacao). O previsto vem do servidor (GET /api/dp/postos).
// Desde o bloco 04a (03/12/2026) o ocupado também: colaborador ATIVO com o posto aberto (GET /api/dp/colaboradores). Um posto por
// pessoa (P-62), então ninguém conta em dois postos e o horário deixou de ser adivinhado.

export type LinhaLotacao = {
  posto: PostoDp;
  ocupadas: number;
  situacao: "completo" | "falta" | "acima" | "sem-vaga";
  diferenca: number;
};
export type GrupoLotacao = { lugar: LugarDp; caminho: string; linhas: LinhaLotacao[] };
export type ResumoLotacao = { previstas: number; ocupadas: number; faltam: number; acima: number };

/** Quantos colaboradores ativos estão em cada posto (id do posto → pessoas). */
export function ocupadasPorPosto(colaboradores: readonly ColaboradorResumo[]) {
  const conta = new Map<string, number>();
  for (const c of colaboradores) {
    if (c.situacao !== "ativo" || !c.posto) continue;
    conta.set(c.posto.postoId, (conta.get(c.posto.postoId) ?? 0) + 1);
  }
  return conta;
}

export function situacaoDaLinha(previstas: number, ocupadas: number): Pick<LinhaLotacao, "situacao" | "diferenca"> {
  if (previstas === 0 && ocupadas === 0) return { situacao: "sem-vaga", diferenca: 0 };
  if (ocupadas < previstas) return { situacao: "falta", diferenca: previstas - ocupadas };
  if (ocupadas > previstas) return { situacao: "acima", diferenca: ocupadas - previstas };
  return { situacao: "completo", diferenca: 0 };
}

/** Grupos por lugar (só os que têm posto), na ordem da árvore, com o caminho "Área › Setor › Local". */
export function montarQuadro(lugares: LugarDp[], postos: PostoDp[], ocupadas: Map<string, number>) {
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
      const n = ocupadas.get(posto.id) ?? 0;
      return { posto, ocupadas: n, ...situacaoDaLinha(posto.vagasPrevistas, n) };
    });
    grupos.push({ lugar, caminho: caminho(lugar), linhas });
  }
  const resumo: ResumoLotacao = { previstas: 0, ocupadas: 0, faltam: 0, acima: 0 };
  for (const { linhas } of grupos)
    for (const l of linhas) {
      resumo.previstas += l.posto.vagasPrevistas;
      resumo.ocupadas += l.ocupadas;
      if (l.situacao === "falta") resumo.faltam += l.diferenca;
      if (l.situacao === "acima") resumo.acima += l.diferenca;
    }
  return { grupos, resumo };
}

/** Vagas e pessoas de cada cargo (DES - Cargos C/Salários e DES - Plano de Cargos, 10/12/2026): a soma das vagas previstas nos postos
 *  do cargo e os colaboradores ATIVOS num posto dele (pelo id do cargo gravado no posto, nunca pelo nome). Nomes em ordem alfabética.
 *  "faltam" e "acima" são contados posto a posto (um posto com sobra não cobre a falta de outro), como no Quadro de Lotação. */
export type VagasDoCargo = { previstas: number; ocupadas: number; faltam: number; acima: number; postos: number; pessoas: string[] };
export function vagasPorCargo(postos: readonly PostoDp[], colaboradores: readonly ColaboradorResumo[]) {
  const doCargo = new Map<string, VagasDoCargo>();
  const pegar = (cargoId: string) => {
    let v = doCargo.get(cargoId);
    if (!v) doCargo.set(cargoId, (v = { previstas: 0, ocupadas: 0, faltam: 0, acima: 0, postos: 0, pessoas: [] }));
    return v;
  };
  const cargoDoPosto = new Map<string, string>();
  const porPosto = new Map<string, number>();
  for (const p of postos) cargoDoPosto.set(p.id, p.cargoId);
  for (const c of colaboradores) {
    if (c.situacao !== "ativo" || !c.posto) continue;
    const cargoId = c.posto.posto?.cargoId ?? cargoDoPosto.get(c.posto.postoId);
    if (!cargoId) continue;
    const v = pegar(cargoId);
    v.ocupadas += 1;
    v.pessoas.push(c.nome);
    porPosto.set(c.posto.postoId, (porPosto.get(c.posto.postoId) ?? 0) + 1);
  }
  for (const p of postos) {
    const v = pegar(p.cargoId);
    const n = porPosto.get(p.id) ?? 0;
    v.previstas += p.vagasPrevistas;
    v.postos += 1;
    v.faltam += Math.max(0, p.vagasPrevistas - n);
    v.acima += Math.max(0, n - p.vagasPrevistas);
  }
  for (const v of doCargo.values()) v.pessoas.sort((a, b) => a.localeCompare(b, "pt-BR"));
  return doCargo;
}
