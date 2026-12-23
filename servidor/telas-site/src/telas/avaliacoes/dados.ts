import { dobrar } from "../../site/formato.ts";
import { documentoDoAparelho, novoId } from "../../site/documento.ts";
import { nomeDaSessao } from "../../site/sessao.ts";
import { CATEGORIA_DA_OCORRENCIA, contar, type Categoria, type Contexto, type Geral, type Resposta } from "./regras.ts";
import { doSite } from "./site.ts";

// As avaliações deste aparelho (cicluz-avaliacoes-v1, que não vai ao servidor), com o mesmo JSON do antigo dist/avaliacoes.js. São demonstrativas
// (demo: true). products e benches, os vínculos antigos do aparelho (DP bloco 14c), continuam no documento: não se apaga dado, mas nada
// os lê mais. Leitura que falha trava a gravação.

type Premiacao = { tipo: "individual" | "equipe" | "geral"; status: string };
type Comum = { id: string; premiacao: Premiacao; demo: boolean; createdAt: string; by: string };
export type DePessoaOuSetor = Comum & {
  mode: "individual" | "equipe";
  category: Categoria | "";
  sectorId: string;
  personId: string;
  productId: string;
  answers: Resposta[];
  ok: number;
  bad: number;
  na: number;
  pending: number;
  pct: number | null;
};
export type DaEmpresa = Comum & Geral & { mode: "geral" };
export type Avaliacao = DePessoaOuSetor | DaEmpresa;
type Documento = { version: number; evaluations: Avaliacao[] };

const doc = documentoDoAparelho<Documento>(
  "cicluz-avaliacoes-v1",
  { version: 1, evaluations: [] },
  (d) => d.version === 1 && Array.isArray(d.evaluations),
);
export const { ler, leituraFalhou } = doc;
const gravar = (nova: Avaliacao) => doc.gravar((d) => ({ ...d, evaluations: [...d.evaluations, nova] }));
const assinatura = (tipo: Premiacao["tipo"]) => ({
  premiacao: { tipo, status: "Não calculada" },
  demo: true,
  createdAt: new Date().toISOString(),
  by: nomeDaSessao(),
});

export function salvarAvaliacao(c: Contexto, respostas: Resposta[]) {
  const { ok, bad, na, pending, pct } = contar(respostas);
  return gravar({
    id: novoId(),
    mode: c.mode,
    category: c.category || "",
    sectorId: c.sectorId,
    personId: c.personId || "",
    productId: c.productId || "",
    answers: structuredClone(respostas),
    ok,
    bad,
    na,
    pending,
    pct,
    ...assinatura(c.mode),
  });
}
export const salvarGeral = (g: Geral) => gravar({ id: novoId(), mode: "geral", ...g, ...assinatura("geral") });

export const porId = (id: string) => doc.dados().evaluations.find((e) => e.id === id);
/** As salvas, da mais nova à mais antiga, com os filtros da tela. */
export const salvas = (pessoaId: string, setorId: string) =>
  doc
    .dados()
    .evaluations.filter(
      (e) => (!pessoaId || (e.mode !== "geral" && e.personId === pessoaId)) && (!setorId || e.sectorId === setorId),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

/** window.CicluzAvaliacoes: o que a Ficha do colaborador e as Ocorrências leem daqui. */
export const PONTE = {
  evaluationsOf({ personId }: { personId: string }) {
    ler();
    return doc.dados().evaluations.filter((e): e is DePessoaOuSetor => e.mode !== "geral" && e.personId === personId);
  },
  /** Avaliações da mesma pessoa nos grupos de critérios ligados à categoria da ocorrência, com o que não estava conforme. */
  relatedToOccurrence(o: { collaboratorId?: string | null; matrixCatId?: string | null }) {
    if (!o.collaboratorId || !o.matrixCatId) return [];
    ler();
    const categoria = doSite().CicluzMatrix?.catById(o.matrixCatId);
    if (!categoria) return [];
    const grupos = Object.entries(CATEGORIA_DA_OCORRENCIA)
      .filter(([, nome]) => dobrar(nome) === dobrar(categoria.name))
      .map(([g]) => g);
    return doc.dados().evaluations.flatMap((e) => {
      if (e.mode === "geral" || e.personId !== o.collaboratorId) return [];
      const doGrupo = e.answers.filter((a) => grupos.includes(a.group));
      if (!doGrupo.length) return [];
      const ruins = doGrupo.filter((a) => a.state === "bad").map((a) => a.label);
      return [{ date: e.createdAt.slice(0, 10), mode: e.mode, pct: e.pct, bad: ruins }];
    });
  },
};
