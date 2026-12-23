import { dobrar, hoje } from "../../site/formato.ts";
import { site } from "../../site/globais.ts";

// Os cadastros que as Avaliações leem, sem gravar nada neles: Área / Setor (CicluzOrg), a Ficha de Cargos (cargo ↔ setores),
// Colaboradores (CicluzPeople), Compras (produtos e curva A), a escala da pessoa e as Ocorrências.

type Lugar = {
  id: string;
  name: string;
  level: number;
  parentId: string | null;
  areaName?: string;
  path?: string;
  inactive?: boolean;
};
type Produto = { id: string; descricao: string; status?: string };
export type OcorrenciaDaPessoa = {
  id: string;
  collaboratorId: string;
  matrixCatId?: string | null;
  matrixSubId?: string | null;
  date: string;
  type: string;
  status: string;
};
type DoSite = {
  CicluzOrg?: { flat(): Lugar[]; byId(id: string): Lugar | null | undefined };
  CicluzComprasDados?: {
    dados: { produtos?: Produto[] };
    produto(id: string): { descricao?: string } | null | undefined;
    bolinhas(): { vende?: Set<string> };
  };
  /** Categorias de ocorrência do DP (src/telas/tipos-ocorrencia/listaDoDp.ts). */
  CicluzMatrix?: {
    activeCats(): { id: string; name: string }[];
    catById(id: string): { id: string; name: string } | null;
    label(catId?: string | null, subId?: string | null): string;
  };
  CicluzOccurrences?: { list(): OcorrenciaDaPessoa[] };
};
export const doSite = () => window as unknown as DoSite;
/** O que a peça do site devolver; se ela faltar ou falhar, o padrão (a tela antiga também seguia sem ela). */
const tentar = <T>(ler: () => T | null | undefined, padrao: T): T => {
  try {
    return ler() ?? padrao;
  } catch {
    return padrao;
  }
};
const porNome = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "pt-BR");

const lugares = () => doSite().CicluzOrg?.flat() || [];
const lugar = (id: string) => doSite().CicluzOrg?.byId(id) || null;
export type Opcao = [valor: string, texto: string];
export const setores = (): Opcao[] =>
  lugares()
    .filter((n) => n.level === 2 && !n.inactive)
    .map((n) => [n.id, n.areaName + " › " + n.name]);
export const ambientes = (): Opcao[] =>
  lugares()
    .filter((n) => n.level >= 2 && !n.inactive)
    .map((n) => [n.id, n.path || n.name]);

/** O lugar e tudo o que está abaixo dele. */
function comOsDeBaixo(id: string) {
  const dentro = new Set([id]),
    todos = lugares();
  for (let antes = 0; antes !== dentro.size;) {
    antes = dentro.size;
    for (const n of todos) if (n.parentId && dentro.has(n.parentId)) dentro.add(n.id);
  }
  return dentro;
}
/** Cargos ligados ao setor pela Ficha de Cargos (unitIds do cartão). */
function cargosDe(dentro: Set<string>) {
  type Fichas = {
    roles?: { sourceId: string; jobName?: string }[];
    cards?: Record<string, { unitIds?: string[]; jobName?: string }>;
  };
  const d = tentar<Fichas>(() => JSON.parse(localStorage.getItem("cicluz-job-profiles-v1") || "null"), {});
  const nomes = tentar(
    () =>
      (d.roles || []).flatMap((r) => {
        const c = d.cards?.[r.sourceId];
        return c?.unitIds?.some((u) => dentro.has(u)) ? [c.jobName || r.jobName || ""] : [];
      }),
    [],
  );
  return new Set(nomes.filter(Boolean).map(dobrar));
}
export type PessoaDoSetor = { id: string; name: string; jobName?: string };
/** Colaboradores ativos do setor, pelo cargo ou pela estrutura do próprio cadastro. */
export function pessoasDoSetor(setorId: string): PessoaDoSetor[] {
  const P = site().CicluzPeople!;
  P.load();
  const dentro = comOsDeBaixo(setorId),
    cargos = cargosDe(dentro);
  return P.selectable()
    .filter((x) => x.active)
    .filter(
      (x) =>
        (P.byId(x.id)?.orgUnitIds || []).some((u) => dentro.has(u)) || (!!x.jobName && cargos.has(dobrar(x.jobName))),
    )
    .sort(porNome);
}
export const todasAsPessoas = (): Opcao[] =>
  site()
    .CicluzPeople!.selectable()
    .sort(porNome)
    .map((p) => [p.id, p.name]);
export const nomeDaPessoa = (id: string) => site().CicluzPeople!.byId(id)?.name;

const curvaA = () => tentar(() => doSite().CicluzComprasDados?.bolinhas().vende, new Set<string>());
const nomeDoProduto = (id: string) =>
  tentar(() => doSite().CicluzComprasDados?.produto(id)?.descricao, "Produto não encontrado");
/** Produtos ativos do cadastro, com os da curva A primeiro. */
export function produtosAtivos() {
  const vende = curvaA();
  return tentar<Produto[]>(() => doSite().CicluzComprasDados?.dados.produtos, [])
    .filter((p) => p.status !== "inativo")
    .map((p) => ({ id: p.id, name: p.descricao, curvaA: vende.has(p.id) }))
    .sort((a, b) => Number(b.curvaA) - Number(a.curvaA) || porNome(a, b));
}

type Quem = { sectorId: string; personId?: string; productId?: string; mode: string };
/** De quem é a avaliação, em pares (o quadro acima dos critérios). */
export function linhasDoContexto(c: Quem): [string, string][] {
  const linhas: [string, string][] = [];
  const setor = lugar(c.sectorId);
  if (setor) linhas.push(["Setor", setor.path || setor.name]);
  if (c.personId) {
    const p = site().CicluzPeople!.byId(c.personId);
    linhas.push(["Colaborador", p?.name || "—"], ["Cargo", p?.jobName || "—"]);
    const J = site().CicluzJornada;
    if (c.mode === "individual" && J)
      try {
        J.load();
        const { scale } = J.effective(c.personId, hoje());
        linhas.push(
          ["Escala vinculada", scale ? scale.name + " · " + J.daysText(scale.days) : "Nenhuma escala vinculada"],
          ["Ponto", "Ainda não integrado: o cumprimento do horário é marcado manualmente neste esboço"],
        );
      } catch {
        // Sem a escala, o quadro fica com o setor, a pessoa e o cargo.
      }
  }
  if (c.productId)
    linhas.push(["Produto", nomeDoProduto(c.productId) + (curvaA().has(c.productId) ? " (Curva A)" : "")]);
  return linhas;
}
/** "Copa · Ana Teste": o setor, a pessoa e o produto. */
export function descrever(c: Omit<Quem, "mode">) {
  const partes: string[] = [];
  const setor = lugar(c.sectorId);
  if (setor) partes.push(setor.name);
  if (c.personId) partes.push(nomeDaPessoa(c.personId) || "colaborador");
  if (c.productId) partes.push(nomeDoProduto(c.productId));
  return partes.join(" · ");
}

/** Empresas dos exames já feitos, para sugerir na Avaliação Geral. */
export function empresasDosExames(): string[] {
  type Exame = { companyName?: string; company?: { name?: string } };
  const exames = tentar(() => site().CicluzPeople!.get().exams as unknown as Exame[], []);
  return [...new Set(exames.map((x) => x.companyName || x.company?.name || "").filter(Boolean))];
}
/** Ocorrências da pessoa numa categoria (pelo nome), da mais nova à mais antiga, já em texto. */
export function ocorrenciasDaCategoria(pessoaId: string, categoria: string) {
  const M = doSite().CicluzMatrix;
  const id = tentar(() => M?.activeCats(), [])?.find((c) => dobrar(c.name) === dobrar(categoria))?.id || "";
  return (doSite().CicluzOccurrences?.list() || [])
    .filter((r) => r.collaboratorId === pessoaId && r.matrixCatId && r.matrixCatId === id)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((r) => ({ ...r, assunto: M?.label(r.matrixCatId, r.matrixSubId) || "" }));
}
