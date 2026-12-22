import { site } from "../../site/globais.ts";
import type { Modelo } from "./tipos.ts";

// Filtro pelo setor (19/11/2026, Rodrigo): o Horário / Escala ligado a áreas ou setores só é oferecido a quem é desses lugares. Lugares do
// colaborador = os marcados no cadastro dele; sem nenhum, os da ficha do cargo. Cadastro sem lugar marcado serve a todos.

function lugaresDaPessoa(pid: string): string[] {
  const w = site();
  const p = w.CicluzPeople?.byId(pid);
  if (!p) return [];
  if (p.orgUnitIds?.length) return p.orgUnitIds;
  return (p.jobName && w.CicluzJobCards?.forJobName(p.jobName)?.card?.unitIds) || [];
}

/** O nível mais alto marcado de cada ramo (para o aviso da tela). */
function topos(ids: string[]): string[] {
  const O = site().CicluzOrg;
  const marcados = new Set(ids);
  return [...marcados].filter((id) => {
    const pai = O?.byId(id)?.parentId;
    return !pai || !marcados.has(pai);
  });
}

/** A pessoa serve quando algum lugar dela está marcado no cadastro ou fica abaixo de um lugar marcado. */
export function servePara(m: Modelo, pid: string): boolean {
  if (!m.unitIds?.length) return true;
  const O = site().CicluzOrg;
  const marcados = new Set(m.unitIds);
  return lugaresDaPessoa(pid).some((id) => {
    let n = O?.byId(id);
    for (let passo = 0; n && passo < 8; passo++) {
      if (marcados.has(n.id)) return true;
      n = n.parentId ? O?.byId(n.parentId) : null;
    }
    return marcados.has(id);
  });
}

const nomes = (ids: string[]) => site().CicluzOrg?.namesOf(ids).join(", ");
export const lugaresDoCadastro = (m: Modelo) => nomes(m.unitIds || []) || "";
export const toposDoCadastro = (m: Modelo) => nomes(topos(m.unitIds || [])) ?? "setores do cadastro";
