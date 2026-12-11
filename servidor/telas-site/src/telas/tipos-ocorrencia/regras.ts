import {
  GRUPO_ROTULO,
  GRUPOS,
  NIVEIS_COM_PUNICAO,
  NIVEL_ROTULO,
  ehNivelComPunicao,
  textoDoPasso,
  type Grupo,
  type NivelPunicao,
  type Passo,
} from "@cicluz/shared/dp/ocorrencias-catalogo.ts";
import type { LinhaCatalogo } from "../ocorrencias-painel/regras.ts";

// Regras do painel de DES - Tipos de Ocorrência (pedido do Marco, 10/12/2026): o resumo do catálogo e o catálogo agrupado por grupo
// (A–E) com a escada de cada nível. Só leem o catálogo que a tela já tem (dist/occurrence-catalog.js); a escada continua sendo
// editada no painel "Escada por reincidência" da própria tela.

const chave = (c: LinhaCatalogo) =>
  c.type +
  "|" +
  c.name.trim().toLocaleLowerCase("pt-BR") +
  "|" +
  (c.subcategory || "").trim().toLocaleLowerCase("pt-BR");

export type ResumoDoCatalogo = {
  ativos: number;
  inativos: number;
  /** Ativos sem nível: a escada não sugere nada para eles. */
  semNivel: number;
  /** Ativos a mais com o mesmo tipo, categoria e subcategoria (pelo nome) que outro ativo. */
  repetidos: number;
  /** Tipo + categoria + subcategoria diferentes entre os ativos. */
  diferentes: number;
};

export function resumoDoCatalogo(linhas: readonly LinhaCatalogo[]): ResumoDoCatalogo {
  const ativos = linhas.filter((c) => c.active);
  const diferentes = new Set(ativos.map(chave)).size;
  return {
    ativos: ativos.length,
    inativos: linhas.length - ativos.length,
    semNivel: ativos.filter((c) => !c.nivel).length,
    repetidos: ativos.length - diferentes,
    diferentes,
  };
}

export type CategoriaDoGrupo = {
  nome: string;
  cadastros: number;
  subcategorias: number;
  tipos: string[];
  niveis: string;
};
export type GrupoDoCatalogo = {
  grupo: Grupo;
  titulo: string;
  ativos: number;
  categorias: CategoriaDoGrupo[];
  /** Níveis com punição usados neste grupo, na ordem Leve, Médio, Grave (a escada de cada um aparece no grupo). */
  niveisDaEscada: NivelPunicao[];
  semNivel: number;
};

const tipoBonito = (t: string) => t.charAt(0) + t.slice(1).toLocaleLowerCase("pt-BR");

/** Os grupos A–E com as categorias ativas de cada um (pelo nome, sem repetir), os tipos, os níveis e quantos estão sem nível. */
export function gruposDoCatalogo(linhas: readonly LinhaCatalogo[]): GrupoDoCatalogo[] {
  const ativos = linhas.filter((c) => c.active);
  return GRUPOS.map((grupo) => {
    const doGrupo = ativos.filter((c) => c.grupo === grupo);
    const porNome = new Map<string, LinhaCatalogo[]>();
    for (const c of doGrupo) porNome.set(c.name.trim(), [...(porNome.get(c.name.trim()) ?? []), c]);
    const categorias = [...porNome.entries()]
      .map(([nome, cs]) => {
        const contagem = new Map<string, number>();
        for (const c of cs) {
          const n = c.nivel ? NIVEL_ROTULO[c.nivel] : "Sem nível";
          contagem.set(n, (contagem.get(n) ?? 0) + 1);
        }
        return {
          nome,
          cadastros: cs.length,
          subcategorias: new Set(cs.map((c) => (c.subcategory || "").trim().toLocaleLowerCase("pt-BR"))).size,
          tipos: [...new Set(cs.map((c) => tipoBonito(c.type)))].sort((a, b) => a.localeCompare(b, "pt-BR")),
          niveis: [...contagem.entries()].map(([n, q]) => n + " " + q).join(" · "),
        };
      })
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    return {
      grupo,
      titulo: GRUPO_ROTULO[grupo],
      ativos: doGrupo.length,
      categorias,
      niveisDaEscada: NIVEIS_COM_PUNICAO.filter((n) => doGrupo.some((c) => c.nivel === n)),
      semNivel: grupo === "E" ? 0 : doGrupo.filter((c) => !ehNivelComPunicao(c.nivel)).length,
    };
  });
}

/** Ativos sem grupo (cadastro antigo): não aparecem em nenhum grupo, então são contados à parte. */
export const semGrupo = (linhas: readonly LinhaCatalogo[]) => linhas.filter((c) => c.active && !c.grupo).length;

/** A escada de um nível em uma linha: "Comunicado → Advertência → Suspensão de 1 a 2 dias → …". */
export const textoDaEscada = (passos: readonly Passo[]) => passos.map(textoDoPasso).join(" → ");

export const meses = (n: number) => n + (n === 1 ? " mês" : " meses");
