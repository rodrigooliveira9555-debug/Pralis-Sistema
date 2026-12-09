import type { Lugar } from "./site.ts";

// Regras puras da DES - Área / Setor (as mesmas do antigo dist/location-tree.js).

/** Busca sem acento e sem diferença de maiúscula. */
export const dobrar = (t: string) =>
  String(t || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("pt-BR");

/** O lugar aparece na busca se o nome dele ou de algum abaixo dele contém o texto. */
export const corresponde = (lugar: Lugar, busca: string): boolean =>
  dobrar(lugar.name).includes(dobrar(busca)) || (lugar.children || []).some((f) => corresponde(f, busca));

/** De A a Z em todos os níveis (números em ordem natural), no próprio array. */
export function ordenarAZ(lista: Lugar[]) {
  lista.sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { numeric: true, sensitivity: "base" }));
  lista.forEach((n) => ordenarAZ(n.children || []));
}

/** Seta para cima / para baixo no ⠿: troca de posição com o vizinho; fora dos limites, nada. */
export function moverUm(lista: Lugar[], lugar: Lugar, passo: -1 | 1) {
  const i = lista.indexOf(lugar);
  const j = i + passo;
  if (i < 0 || j < 0 || j >= lista.length) return false;
  lista.splice(i, 1);
  lista.splice(j, 0, lugar);
  return true;
}

/** Depois de arrastar: a ordem dos ids na tela vira a ordem do array. */
export function ordenarPelosIds(lista: Lugar[], ids: string[]) {
  lista.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
}

/** Para onde levar o que está abaixo de um lugar excluído: os outros lugares do mesmo nível, com o caminho. */
export function destinosDaExclusao(arvore: Lugar[], lugar: Lugar, nivel: number) {
  const saida: { label: string; node: Lugar }[] = [];
  const andar = (lista: Lugar[], prof: number, caminho = "") =>
    lista.forEach((n) => {
      const label = caminho ? caminho + " / " + n.name : n.name;
      if (prof === nivel && n !== lugar) saida.push({ label, node: n });
      andar(n.children || [], prof + 1, label);
    });
  andar(arvore, 1);
  return saida;
}
