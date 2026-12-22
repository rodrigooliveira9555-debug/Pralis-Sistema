import { chaveDoNome } from "./pgr.ts";

// Sem zod (a tela do site importa daqui; os esquemas ficam em tipos-exame-esquemas.ts).
// Tipos de exame ocupacional (migration 0093, Marco 21/12/2026). Fonte: decisões de 15/12/2026, item 3. Dois grupos:
// - clinico: os cinco tipos da guia (NR-7). São fixos: não se cria, não se renomeia e não se desativa; o DP preenche o resto.
// - complementar: a lista de sempre, que agora é um cadastro (antes, um documento do site com só os nomes).
// O código é o da Tabela 27 do eSocial e o preparatório é o que a clínica pede: os dois são digitados pelo DP, nada vem preenchido.

export type GrupoTipoExame = "clinico" | "complementar";

/** Os cinco tipos da guia, com o nome que a tela mostra. */
export const CLINICOS = ["Admissional", "Periódico", "Retorno ao trabalho", "Mudança de riscos ocupacionais", "Demissional"] as const;

/** A lista que a tela de exames trazia quando ninguém a tinha mudado ("Outros" saiu: agora se cadastra o exame pelo nome). */
export const COMPLEMENTARES_PADRAO = [
  "Audiometria",
  "Acuidade visual",
  "Espirometria",
  "Eletrocardiograma",
  "Eletroencefalograma",
  "Hemograma",
  "Glicemia"
] as const;

export type TipoExame = {
  id: string;
  nome: string;
  grupo: GrupoTipoExame;
  codigoEsocial: string | null;
  preparatorio: string;
  /** Id do prestador em DES - Prestadores de Serviços; null = qualquer clínica. */
  prestadorId: string | null;
  ativo: boolean;
  versao: number;
  /** Quantos cargos e quantas vagas sugerem este exame hoje. */
  cargos: number;
  vagas: number;
};
export type TiposExameResposta = { tipos: TipoExame[] };

export const chaveDoTipo = chaveDoNome;
const CHAVE_OUTROS = "outros";

/** Os nomes da lista antiga (o texto do documento do site); ilegível ou vazia = a lista padrão, como a tela fazia. */
export function nomesDaListaAntiga(valor: string | null | undefined): string[] {
  try {
    const l: unknown = JSON.parse(valor ?? "null");
    if (Array.isArray(l) && l.length) return l.filter((x): x is string => typeof x === "string");
  } catch {
    /* lista padrão */
  }
  return [...COMPLEMENTARES_PADRAO];
}

/** Os complementares da primeira importação: a lista antiga e o que cargos e vagas já sugerem, sem repetir e sem "Outros". */
export function complementaresParaImportar(...listas: readonly (readonly string[])[]): string[] {
  const vistos = new Set<string>([CHAVE_OUTROS, ...CLINICOS.map(chaveDoTipo)]);
  const nomes: string[] = [];
  for (const bruto of listas.flat()) {
    const nome = bruto.replace(/\s+/g, " ").trim();
    const chave = chaveDoTipo(nome);
    if (nome.length < 2 || nome.length > 80 || vistos.has(chave)) continue;
    vistos.add(chave);
    nomes.push(nome);
  }
  return nomes;
}

/** Troca o nome de um exame numa lista de complementares; null se a lista não o tem. */
export function trocarNome(lista: readonly string[], antigo: string, novo: string): string[] | null {
  const de = chaveDoTipo(antigo);
  if (!lista.some((n) => chaveDoTipo(n) === de)) return null;
  const vistos = new Set<string>();
  return lista
    .map((n) => (chaveDoTipo(n) === de ? novo : n))
    .filter((n) => {
      const c = chaveDoTipo(n);
      return vistos.has(c) ? false : !!vistos.add(c);
    });
}

type DaGuia = Pick<TipoExame, "nome" | "preparatorio" | "prestadorId">;
/** Os tipos de uma guia, na ordem: o clínico e depois os complementares marcados. Nome sem cadastro (registro antigo) fica de fora. */
export function tiposDaGuia<T extends { nome: string }>(tipos: readonly T[], clinico: string, complementares: readonly string[]): T[] {
  const porChave = new Map(tipos.map((t) => [chaveDoTipo(t.nome), t]));
  return [clinico, ...complementares].flatMap((n) => porChave.get(chaveDoTipo(n)) ?? []);
}
/** O que o colaborador precisa fazer antes de cada exame da guia. */
export const preparosDaGuia = (tipos: readonly DaGuia[], clinico: string, complementares: readonly string[]) =>
  tiposDaGuia(tipos, clinico, complementares)
    .filter((t) => t.preparatorio.trim())
    .map((t) => ({ exame: t.nome, preparo: t.preparatorio.trim() }));
/** A clínica cadastrada para os exames da guia: cada prestador com os exames dele, na ordem da guia. */
export function clinicasDaGuia(tipos: readonly DaGuia[], clinico: string, complementares: readonly string[]) {
  const saida: { prestadorId: string; exames: string[] }[] = [];
  for (const t of tiposDaGuia(tipos, clinico, complementares)) {
    if (!t.prestadorId) continue;
    const c = saida.find((x) => x.prestadorId === t.prestadorId);
    if (c) c.exames.push(t.nome);
    else saida.push({ prestadorId: t.prestadorId, exames: [t.nome] });
  }
  return saida;
}
