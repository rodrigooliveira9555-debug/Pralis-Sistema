import { RotinaSetor as RS } from "@cicluz/shared";
import type { LinhaCompromisso } from "./compromissos.repository.ts";

// Quem recebe uma rotina por área (0016, P-58) e por vaga (0071, P-81), sem banco: o serviço (rotina-area.service.ts) lê as contas e os
// locais e decide aqui; os testes de unidade conferem a regra sem Postgres.

export type Conta = { usuarioId: string; areaIds: string[]; cargoId?: string | null; postoId?: string | null };
export type Local = { id: string; paiId: string | null };

/**
 * Quem é da área (e das subáreas) e, com cargos escolhidos, tem um deles (0021). null: a área não existe no cadastro — a
 * rotina congela.
 */
export function membrosDaArea(areaId: string, locais: Local[], contas: Conta[], cargoIds: string[] = []): Set<string> | null {
  if (!locais.some((l) => l.id === areaId)) return null;
  const sub = new Set([areaId]);
  for (let mudou = true; mudou; ) {
    mudou = false;
    for (const l of locais) if (l.paiId && sub.has(l.paiId) && !sub.has(l.id)) { sub.add(l.id); mudou = true; }
  }
  const cargos = new Set(cargoIds);
  return new Set(contas.filter((c) => (c.areaIds ?? []).some((a) => sub.has(a)) && (!cargos.size || (c.cargoId != null && cargos.has(c.cargoId)))).map((c) => c.usuarioId));
}

/**
 * Quem recebe o modelo (rotina por vaga, 0071; P-81 D3/D4, Marco 10/12/2026): o modelo da vaga (rotinaPostoId) vai só para quem
 * está no posto; a rotina do cargo da ficha (DP 14.5) deixa de fora quem está numa vaga com rotina própria (a da vaga substitui a do
 * cargo). As outras rotinas por área seguem membrosDaArea. null: a área não existe no cadastro — a rotina congela.
 */
export function membrosDoModelo(
  m: Pick<LinhaCompromisso, "areaId" | "rotinaCargoIds" | "rotinaPostoId" | "vinculoRef">,
  locais: Local[],
  contas: Conta[],
  postosComRotina: ReadonlySet<string>
): Set<string> | null {
  const daArea = membrosDaArea(m.areaId!, locais, contas, m.rotinaCargoIds ?? []);
  if (!daArea) return null;
  if (m.rotinaPostoId) return new Set(contas.filter((c) => c.postoId === m.rotinaPostoId).map((c) => c.usuarioId));
  if (!RS.ehRotinaDoCargo(m.vinculoRef)) return daArea;
  const naVaga = new Set(contas.filter((c) => c.postoId && postosComRotina.has(c.postoId)).map((c) => c.usuarioId));
  return new Set([...daArea].filter((u) => !naVaga.has(u)));
}
