// Grupos e subgrupos de DES - Grupos de Despesas, só leitura; vínculo pelos ids. Usado pelos Modelos de Tela (dist/acessos/ds-modelos.js).
import { lerGuardado } from "./site.ts";

type Subgrupo = { id: string; name: string; active?: boolean };
type Grupo = Subgrupo & { children?: Subgrupo[] };
/** Variável solta de dist/index.html: os grupos financeiros já abertos na página. */
declare const financialGroups: { despesas?: Grupo[] } | undefined;

export function gruposDespesa() {
  let lista: Grupo[] | undefined;
  try {
    if (typeof financialGroups !== "undefined") lista = financialGroups.despesas;
  } catch {
    /* ainda não carregado */
  }
  if (!lista) lista = (lerGuardado("cicluz-financial-hierarchy-v1") as { despesas?: Grupo[] } | null)?.despesas;
  return (Array.isArray(lista) ? lista : []).map((g) => ({
    id: g.id,
    nome: g.name,
    ativo: g.active !== false,
    subgrupos: (g.children || []).map((s) => ({ id: s.id, nome: s.name, ativo: s.active !== false })),
  }));
}
