import { Clientes, type Fornecedores } from "@cicluz/shared";

// As árvores das escolhas do cadastro do fornecedor: grupo › subgrupo › item (produto ou patrimônio). O vínculo é sempre por id: "gru|sub"
// para grupo e subgrupo, com "grp:" na frente quando a árvore mistura grupos e itens (objeto do contrato). Inativo só aparece se já estava
// escolhido.
export type NoDaArvore = {
  id: string;
  nome: string;
  /** O caminho inteiro, usado na busca e no resumo do que foi escolhido. */
  caminho: string;
  pai?: string | undefined;
  conta?: string | undefined;
  travado?: string | undefined;
  /** Só agrupa; não pode ser marcado. */
  soTitulo?: boolean | undefined;
  /** Inativo no cadastro de origem (só aparece porque já estava escolhido). */
  inativo?: boolean | undefined;
};
type Item = { id: string; nome: string; ativo: boolean; grupoId: string; subgrupoId: string };
type Grupos = readonly Fornecedores.NoDeGrupo[];
const inativo = (ativo: boolean) => (ativo ? "" : " (inativo)");

export function arvoreDeGrupos(grupos: Grupos, marcados: ReadonlySet<string>, prefixo = ""): NoDaArvore[] {
  return grupos.flatMap((g) => {
    const idG = prefixo + g.id;
    const subs = g.subgrupos.filter((s) => (g.ativo && s.ativo) || marcados.has(idG + "|" + s.id));
    if (!g.ativo && !marcados.has(idG) && !subs.length) return [];
    return [
      { id: idG, nome: g.nome + inativo(g.ativo), caminho: g.nome, inativo: !g.ativo },
      ...subs.map((s) => ({
        id: idG + "|" + s.id,
        nome: s.nome + inativo(g.ativo && s.ativo),
        caminho: g.nome + " › " + s.nome,
        pai: idG,
        inativo: !(g.ativo && s.ativo),
      })),
    ];
  });
}
/** Grupos, subgrupos e os itens de cada um. nomes: "produto"/"produtos" ou "patrimônio"/"patrimônios". */
export function arvoreComItens(
  grupos: Grupos,
  itens: readonly Item[],
  marcados: ReadonlySet<string>,
  prefixo: "prd:" | "bem:",
  nomes: readonly [string, string],
): NoDaArvore[] {
  const visiveis = itens.filter((i) => i.ativo || marcados.has(prefixo + i.id));
  const nosG = arvoreDeGrupos(grupos, marcados, "grp:");
  const porId = new Map(nosG.map((n) => [n.id, n]));
  const paiDe = (i: Item) => {
    const g = "grp:" + i.grupoId;
    return porId.has(g + "|" + i.subgrupoId) ? g + "|" + i.subgrupoId : porId.has(g) ? g : "sem-grupo";
  };
  const conta = (n: number) => n + " " + nomes[n === 1 ? 0 : 1];
  const pais = visiveis.map(paiDe);
  const quantos = (id: string) => pais.filter((p) => p === id || p.startsWith(id + "|")).length;
  const folhas = visiveis.map((i, k): NoDaArvore => {
    const pai = pais[k]!;
    return {
      id: prefixo + i.id,
      nome: i.nome + inativo(i.ativo),
      caminho: (porId.get(pai)?.caminho ? porId.get(pai)!.caminho + " › " : "") + i.nome,
      pai,
      inativo: !i.ativo,
    };
  });
  const semGrupo = pais.includes("sem-grupo")
    ? [
        {
          id: "sem-grupo",
          nome: nomes[1][0]!.toUpperCase() + nomes[1].slice(1) + " sem grupo",
          caminho: "Sem grupo",
          conta: conta(quantos("sem-grupo")),
          soTitulo: true,
        },
      ]
    : [];
  return [...nosG.map((n) => ({ ...n, conta: conta(quantos(n.id)) })), ...semGrupo, ...folhas];
}

/** O objeto do contrato gravado ({ produtoIds, produtoGrupoIds, … }) ↔ os ids da árvore. */
type Objeto = NonNullable<Fornecedores.Contrato["objeto"]>;
export type TipoDoObjeto = "produto" | "despesa" | "patrimonio";
const CHAVES = {
  produto: { itens: "produtoIds", grupos: "produtoGrupoIds", prefixo: "prd:" },
  patrimonio: { itens: "patrimonioIds", grupos: "patrimonioGrupoIds", prefixo: "bem:" },
} as const;
export function marcadosDoObjeto(o: Objeto | undefined, tipo: TipoDoObjeto): string[] {
  if (tipo === "despesa") return o?.despesaIds ?? [];
  const k = CHAVES[tipo];
  return [...(o?.[k.grupos] ?? []).map((i) => "grp:" + i), ...(o?.[k.itens] ?? []).map((i) => k.prefixo + i)];
}
export function objetoCom(o: Objeto | undefined, tipo: TipoDoObjeto, ids: readonly string[]): Objeto {
  const base = Object.fromEntries(Clientes.CHAVES_OBJETO_CONTRATO.map((k) => [k, o?.[k] ?? []])) as Objeto;
  if (tipo === "despesa") return { ...base, despesaIds: [...ids] };
  const k = CHAVES[tipo];
  const com = (p: string) => ids.filter((i) => i.startsWith(p)).map((i) => i.slice(p.length));
  return { ...base, [k.grupos]: com("grp:"), [k.itens]: com(k.prefixo) };
}
