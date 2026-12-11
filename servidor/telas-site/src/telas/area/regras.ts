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

// ---------- Resumo (10/12/2026, pedido do Marco: telas do DP mais ricas) ----------

/** Quantos lugares há em cada nível (1 área, 2 setor, 3 local, 4 sublocal), sem contar os inativos, e quantos inativos. */
export function contarNiveis(arvore: Lugar[]) {
  const porNivel = [0, 0, 0, 0];
  let inativos = 0;
  const andar = (lista: Lugar[], nivel: number) =>
    lista.forEach((n) => {
      if (n.inactive) inativos += 1;
      else porNivel[Math.min(nivel, 4) - 1]! += 1;
      andar(n.children || [], nivel + 1);
    });
  andar(arvore, 1);
  return { porNivel, inativos };
}

export type DaArea = {
  id: string;
  nome: string;
  inativa: boolean;
  lugares: number;
  postos: number;
  previstas: number;
  pessoas: number;
  /** Falta e sobra posto a posto (gente a mais num posto não cobre a falta de outro). */
  faltam: number;
  acima: number;
  semCargo: string[];
};

/** Vagas e pessoas de cada área, somando os lugares de baixo (pelo id do lugar gravado no posto). Setores sem posto em nenhum lugar
 *  dele vão em semCargo (para o Organograma). */
export function porArea(
  arvore: Lugar[],
  postos: readonly { id: string; localId: string; vagasPrevistas: number }[],
  ocupadasPorPosto: ReadonlyMap<string, number>,
): DaArea[] {
  type Soma = { postos: number; previstas: number; pessoas: number; faltam: number; acima: number };
  const zero = (): Soma => ({ postos: 0, previstas: 0, pessoas: 0, faltam: 0, acima: 0 });
  const doLugar = new Map<string, Soma>();
  for (const p of postos) {
    const v = doLugar.get(p.localId) ?? zero();
    const n = ocupadasPorPosto.get(p.id) ?? 0;
    v.postos += 1;
    v.previstas += p.vagasPrevistas;
    v.pessoas += n;
    v.faltam += Math.max(0, p.vagasPrevistas - n);
    v.acima += Math.max(0, n - p.vagasPrevistas);
    doLugar.set(p.localId, v);
  }
  const somar = (n: Lugar): Soma & { lugares: number } =>
    (n.children || []).reduce(
      (t, f) => {
        const s = somar(f);
        return {
          lugares: t.lugares + s.lugares,
          postos: t.postos + s.postos,
          previstas: t.previstas + s.previstas,
          pessoas: t.pessoas + s.pessoas,
          faltam: t.faltam + s.faltam,
          acima: t.acima + s.acima,
        };
      },
      { lugares: 1, ...(doLugar.get(n.id) ?? zero()) },
    );
  return arvore.map((a) => {
    const s = somar(a);
    const semCargo = (a.children || [])
      .filter((setor) => !setor.inactive && !somar(setor).postos)
      .map((setor) => setor.name);
    return {
      id: a.id,
      nome: a.name,
      inativa: !!a.inactive,
      lugares: s.lugares - 1,
      postos: s.postos,
      previstas: s.previstas,
      pessoas: s.pessoas,
      faltam: s.faltam,
      acima: s.acima,
      semCargo,
    };
  });
}

export function algunsNomes(nomes: string[], quantos = 4) {
  return nomes.length <= quantos
    ? nomes.join(", ")
    : nomes.slice(0, quantos).join(", ") + " e mais " + (nomes.length - quantos);
}
