import { RotinaSetor as RS } from "@cicluz/shared";
import type { LinhaCompromisso } from "./compromissos.repository.ts";

// Quem recebe uma rotina por área (0016, P-58) e por vaga (0071, P-81), sem banco: o serviço (rotina-area.service.ts) lê as contas e os
// locais e decide aqui; os testes de unidade conferem a regra sem Postgres.

// postoCargoId: o cargo que o posto aberto da pessoa tem HOJE (o posto pode ter mudado de cargo depois da rotina da vaga gravada).
export type Conta = { usuarioId: string; areaIds: string[]; cargoId?: string | null; postoId?: string | null; postoCargoId?: string | null };
export type Local = { id: string; paiId: string | null };
/** A rotina própria de uma vaga: o posto, o lugar dele e o cargo para o qual foi gravada. */
export type VagaComRotina = { postoId: string; localId: string; cargoIds: readonly string[] };

/** O lugar e todos os de baixo. */
function subarvore(areaId: string, locais: Local[]): Set<string> {
  const sub = new Set([areaId]);
  for (let mudou = true; mudou; ) {
    mudou = false;
    for (const l of locais) if (l.paiId && sub.has(l.paiId) && !sub.has(l.id)) { sub.add(l.id); mudou = true; }
  }
  return sub;
}

/**
 * Quem é da área (e das subáreas) e, com cargos escolhidos, tem um deles (0021). null: a área não existe no cadastro — a
 * rotina congela.
 */
export function membrosDaArea(areaId: string, locais: Local[], contas: Conta[], cargoIds: string[] = []): Set<string> | null {
  if (!locais.some((l) => l.id === areaId)) return null;
  const sub = subarvore(areaId, locais);
  const cargos = new Set(cargoIds);
  return new Set(contas.filter((c) => (c.areaIds ?? []).some((a) => sub.has(a)) && (!cargos.size || (c.cargoId != null && cargos.has(c.cargoId)))).map((c) => c.usuarioId));
}

/** A rotina da vaga vale para a conta: ela está no posto e o posto ainda é do cargo para o qual a rotina foi gravada (D3). */
const valeAVaga = (c: Conta, v: Pick<VagaComRotina, "postoId" | "cargoIds">) =>
  c.postoId === v.postoId && c.postoCargoId != null && v.cargoIds.includes(c.postoCargoId);

/** As rotinas de vaga entre os modelos (as que podem tirar alguém da rotina do cargo). */
export const vagasComRotina = (modelos: Pick<LinhaCompromisso, "areaId" | "rotinaCargoIds" | "rotinaPostoId">[]): VagaComRotina[] =>
  modelos.flatMap((m) => (m.rotinaPostoId && m.areaId ? [{ postoId: m.rotinaPostoId, localId: m.areaId, cargoIds: m.rotinaCargoIds ?? [] }] : []));

/**
 * Quem recebe o modelo (rotina por vaga, 0071; P-81 D3/D4, Marco 10/12/2026): o modelo da vaga (rotinaPostoId) vai só para quem
 * está no posto, enquanto o posto for do cargo gravado; a rotina do cargo da ficha (DP 14.5) deixa de fora, naquele setor (o lugar da
 * vaga dentro da área da rotina), quem está numa vaga com rotina própria que vale. As outras rotinas por área seguem membrosDaArea.
 * null: a área não existe no cadastro — a rotina congela.
 */
export function membrosDoModelo(
  m: Pick<LinhaCompromisso, "areaId" | "rotinaCargoIds" | "rotinaPostoId" | "vinculoRef">,
  locais: Local[],
  contas: Conta[],
  vagas: readonly VagaComRotina[]
): Set<string> | null {
  const daArea = membrosDaArea(m.areaId!, locais, contas, m.rotinaCargoIds ?? []);
  if (!daArea) return null;
  if (m.rotinaPostoId) {
    const vaga = { postoId: m.rotinaPostoId, cargoIds: m.rotinaCargoIds ?? [] };
    return new Set(contas.filter((c) => valeAVaga(c, vaga)).map((c) => c.usuarioId));
  }
  if (!RS.ehRotinaDoCargo(m.vinculoRef)) return daArea;
  const sub = subarvore(m.areaId!, locais);
  const doSetor = vagas.filter((v) => sub.has(v.localId));
  const naVaga = new Set(contas.filter((c) => doSetor.some((v) => valeAVaga(c, v))).map((c) => c.usuarioId));
  return new Set([...daArea].filter((u) => !naVaga.has(u)));
}
