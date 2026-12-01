import { z } from "zod";

// DES - Área / Setor / Local ("cicluz-location-tree-v1"). Regra P-72 (Rodrigo, 01/12/2026):
// - área pode ficar dentro de área, sem limite de níveis, e pode ter áreas e setores lado a lado;
// - setor só dentro de área (setor) ou de setor (subsetor), no máximo Setor › Subsetor › Subsetor;
// - área nunca dentro de setor; setor nunca na raiz.
// Cada nó grava `tipo`. Documento antigo (aparelho que ainda não converteu) vem sem: deduz como o site,
// raiz = área e o resto = setor (era Área › Setor › Local › Sublocal, então cabe nos 3 níveis de setor).
export const TIPOS_LOCAL = ["area", "setor"] as const;
export const tipoLocalSchema = z.enum(TIPOS_LOCAL);
export type TipoLocal = z.infer<typeof tipoLocalSchema>;

/** Setor › Subsetor › Subsetor. */
export const MAX_NIVEIS_SETOR = 3;
/** Área dentro de área não tem limite pela regra; isto é só uma trava contra documento absurdo. */
export const LIMITE_NIVEIS_LOCAIS = 30;

export type TipoDoLocal = {
  /** Tipo com que o nó é gravado (o gravado, se respeita a regra; senão o deduzido). */
  tipo: TipoLocal;
  /** Quantos setores seguidos até este nó, contando ele (0 se é área). */
  niveisSetor: number;
  /** Por que o nó fere a P-72 (null = respeita). */
  problema: string | null;
};

/**
 * Tipo de um nó da árvore, dado o tipo que veio gravado e o do pai (já resolvido; null = raiz).
 * Nunca lança: nó fora da regra sai com o tipo deduzido e o problema descrito, para quem chama avisar.
 */
export function tipoDoLocal(tipoGravado: unknown, pai: { tipo: TipoLocal; niveisSetor: number } | null): TipoDoLocal {
  const deduzido: TipoLocal = pai === null ? "area" : "setor";
  let tipo = deduzido;
  let problema: string | null = null;

  if (tipoGravado !== undefined && tipoGravado !== null && tipoGravado !== "") {
    const lido = tipoLocalSchema.safeParse(tipoGravado);
    if (!lido.success) problema = `tipo "${String(tipoGravado).slice(0, 20)}" desconhecido`;
    else if (lido.data === "setor" && pai === null) problema = "setor na raiz (setor só existe dentro de área)";
    else if (lido.data === "area" && pai?.tipo === "setor") problema = "área dentro de setor";
    else tipo = lido.data;
  }

  const niveisSetor = tipo === "setor" ? (pai?.niveisSetor ?? 0) + 1 : 0;
  if (niveisSetor > MAX_NIVEIS_SETOR && problema === null) problema = `passa de ${MAX_NIVEIS_SETOR} níveis de setor (Setor › Subsetor › Subsetor)`;
  return { tipo, niveisSetor, problema };
}
