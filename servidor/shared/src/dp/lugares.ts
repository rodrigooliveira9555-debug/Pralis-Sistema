// Árvore da Estrutura (projeção "locais"): o lugar e todos os de baixo. Usado pelas etapas do setor (14a) e pela avaliação do setor
// (14c), que mostram o que fica no setor e nos lugares dentro dele.

export type NoDoLugar = { id: string; paiId: string | null };

/** Os ids do lugar e de todos abaixo dele; null se o lugar não está na lista. Laço de pai mal gravado não trava (cada id entra uma vez). */
export function idsAbaixo(todos: readonly NoDoLugar[], localId: string): string[] | null {
  if (!todos.some((l) => l.id === localId)) return null;
  const ids = new Set([localId]);
  for (let cresceu = true; cresceu; ) {
    cresceu = false;
    for (const l of todos)
      if (l.paiId && ids.has(l.paiId) && !ids.has(l.id)) {
        ids.add(l.id);
        cresceu = true;
      }
  }
  return [...ids];
}
