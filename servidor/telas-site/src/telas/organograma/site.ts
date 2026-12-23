import type { UI } from "../../base/ui/index.ts";
import type { Produto } from "../../base/compras/tipos.ts";
import { cargosVigentes, site } from "../../site/globais.ts";
import { dobrar } from "../../site/formato.ts";
import type { Cargo } from "../cargos/site.ts";

// O que o DES - Organograma Multifuncional usa do site: a árvore de lugares (dist/location-tree.js), os cargos, as pessoas (dist/people.js), o
// Patrimônio, os Produtos e as peças de base/ui. O pacote das telas carrega antes de quase todos eles: tudo é lido na hora de usar.

/** O cargo no lugar (posto): do cadastro de Cargos, com UM horário / escala. */
export type Posto = {
  id: string;
  cargoId: string;
  horarioId?: string;
  contratacao?: string;
  pagamento?: string;
  vagas?: number;
};
export type Lugar = {
  id: string;
  nome: string;
  sigla: string;
  cor: string;
  /** 1 área, 2 setor, 3 e 4 subsetor. */
  nivel: number;
  paiId: string | null;
  inativo: boolean;
  /** Fora do organograma: some só do desenho. */
  fora: boolean;
  /** Cargos ligados direto na área, de antes do organograma real. */
  cargoIds: string[];
  postos: Posto[];
};
type ArvoreDeLugares = {
  lugares(): Lugar[];
  postosDe(id: string): Posto[];
  definirPostos(id: string, postos: (Omit<Posto, "id"> & { id?: string })[]): boolean;
  cargosDaArea(id: string): string[];
  definirCargosDaArea(id: string, cargos: string[]): boolean;
  definirNoOrganograma(id: string, mostrar: boolean): boolean;
  editarLugar(o: {
    id?: string;
    paiId?: string | null;
    aoSalvar?: (id: string) => void;
    excluir?: { legenda: string; rotulo: string; acao: () => void };
  }): void;
};
export type Colaborador = {
  id: string;
  name: string;
  active: boolean;
  /** O cargo e os lugares do cadastro dela, e o posto aberto no servidor. */
  jobKey?: string;
  orgUnitIds?: string[];
  postoId?: string;
};
export type Bem = {
  id: string;
  nome?: string;
  numeroPatrimonio?: string;
  ativo?: boolean;
  localId?: string;
  atualizadoEm?: string;
};
/** Um lugar como o cadastro de Produtos o conhece (base/compras/dados.ts). */
type No = { id: string; nome: string; nivel: number };
type Janela = {
  CicluzComprasUI: typeof UI;
  CicluzLocationTree?: ArvoreDeLugares;
  CicluzHierarquia?: { cargos(): { id: string | number; nome: string }[] };
  CicluzPeople?: {
    selectable(): Colaborador[];
    vincularPosto(id: string, postoId: string | null): Promise<string | null>;
  };
  CicluzProducaoDados?: {
    patrimonio: { dados: { bens: Bem[] }; transacao(mudar: (d: { bens: Bem[] }) => void): boolean };
  };
  CicluzComprasDados?: {
    dados: { produtos: Produto[]; horariosEmpresa?: unknown };
    /** nos: a árvore já lida (nosDosLugares); sem ela, o Compras lê de novo. */
    lugaresDoProduto(p: Produto, nos?: readonly No[]): string[];
    arvoreLocais(): unknown;
    emModoServidor(): boolean;
  };
  CicluzProdutoImportacao?: { nosDaArvore(arvore: unknown): No[] };
  CicluzProdutos?: { conectado(): boolean; editar(p: Produto): Promise<unknown> };
  CicluzCompras?: { abrir(tela: string): void };
};
const janela = () => site() as unknown as Janela;

export const ui = () => janela().CicluzComprasUI;
export const arvoreDeLugares = () => janela().CicluzLocationTree!;
export const temLugares = () => Boolean(janela().CicluzLocationTree?.lugares);
export const pessoasDoSite = () => janela().CicluzPeople!;
export const patrimonio = () => janela().CicluzProducaoDados!.patrimonio;
export const compras = () => janela().CicluzComprasDados!;
/** Os lugares como o cadastro de Produtos os conhece, numa leitura só. */
export const nosDosLugares = () => janela().CicluzProdutoImportacao!.nosDaArvore(compras().arvoreLocais());
export const produtosDoServidor = () => janela().CicluzProdutos;
export const abrirOrganograma = () => janela().CicluzCompras?.abrir("organograma-multifuncional");

/* ---------- Menu ---------- */
declare const menuColor: string[] | undefined;
declare const menuBack: ((nivel: number, grupo: string) => () => void) | undefined;
declare const menuCrumb: ((menu: number, grupo: string, tela: string) => string) | undefined;
export const TITULO = "DES - Organograma Multifuncional";
const GRUPO = "Cadastros Geral Colaboradores";
export const COR_TEXTO = "#9c1c1c";
export const cor = () => (typeof menuColor !== "undefined" && menuColor[2]) || "#ef4444";
export const cores = () => ({ cor: cor(), corTexto: COR_TEXTO });
export const caminho = () =>
  typeof menuCrumb === "function" ? menuCrumb(2, GRUPO, TITULO) : "Saídas · Despesas / " + GRUPO + " / " + TITULO;
export const voltar = () => {
  if (typeof menuBack === "function") menuBack(2, GRUPO)();
};

export const NAO_SALVOU = "Não foi possível salvar neste aparelho. Nada foi alterado.";
/** Pergunta antes de fazer, na cor do menu; a ação devolve o erro (a janela fica aberta) ou nada. */
export const confirmar = (titulo: string, texto: string, rotulo: string, acao: () => string | null | undefined) =>
  ui().confirmar(titulo, texto, rotulo, acao, cores());

/* ---------- Nomes ---------- */
export const mesmoNome = (a: string, b: string) => dobrar(a).trim() === dobrar(b).trim();
export const siglaDoNome = (nome: string) => {
  const junto = nome.replace(/\s+/g, "");
  const sigla = site().CicluzIdentity?.compact(junto) ?? Array.from(junto).slice(0, 3).join("");
  return sigla.toLocaleUpperCase("pt-BR");
};

/* ---------- Cargos (DES - Cargos C/Salários), só para ler ---------- */
declare const jobIcons: Record<string, string> | undefined;
export const ICONE_CARGO = '<circle cx="12" cy="8" r="3.5"/><path d="M5 20v-1a6 6 0 0 1 14 0v1"/>';
export function cargosReais(): { id: string; nome: string }[] {
  try {
    return (janela().CicluzHierarquia?.cargos() ?? [])
      .map((c) => ({ id: String(c.id), nome: c.nome }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  } catch {
    return [];
  }
}
export const nomeDoCargo = (id: string) =>
  cargosReais().find((x) => x.id === String(id))?.nome ?? "Cargo fora do cadastro";
/** O cargo como está no cadastro: ícone, salário, CBO e o ano de referência. */
const dadosDoCargo = (id: string) =>
  (cargosVigentes().find((e) => String(e.id) === String(id))?.j as Cargo | undefined) ?? null;
/** O desenho de dentro do ícone do cargo (para pôr num <svg> do mapa). */
export function desenhoDoCargo(cargoId: string): string {
  const j = dadosDoCargo(cargoId);
  if (typeof jobIcons === "undefined" || !j || j.identityMode === "text") return ICONE_CARGO;
  const icone = String(jobIcons[j.icon ?? ""] || jobIcons["inherit"] || "");
  return icone.replace(/^\s*<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "") || ICONE_CARGO;
}
const ESCAPE: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
function iconeDoCargo(j: Cargo | null): string {
  const identidade = site().CicluzIdentity;
  if (j?.identityMode === "text" && identidade)
    return (
      '<span class="sigla-text">' +
      identidade.compact(j.sigla || "").replace(/[&<>"]/g, (c) => ESCAPE[c] ?? "") +
      "</span>"
    );
  if (typeof jobIcons === "undefined") return ui().svg(ICONE_CARGO);
  return jobIcons[j?.icon ?? ""] || jobIcons["inherit"] || "";
}
/** Embaixo do nome do cargo: salário, CBO e o ano de referência, como estão no cadastro. */
const detalheDoCargo = (j: Cargo | null) =>
  j
    ? [j.valor ? "R$ " + j.valor : "", j.cbo ? "CBO " + j.cbo : "CBO a conferir", j.ano ? "ref. " + j.ano : ""]
        .filter(Boolean)
        .join(" · ")
    : "";
/** O cargo para a lista de escolha. */
export function itemDoCargo({ id, nome }: { id: string; nome: string }) {
  const j = dadosDoCargo(id);
  return { id, nome, html: iconeDoCargo(j), detalhe: detalheDoCargo(j) };
}
export const nomeDoProduto = (p: Produto) => p.nomeCatalogo || p.descricao || "Produto";
export const nomeNivel = (nivel: number) => ["Área", "Setor", "Subsetor", "Subsetor"][nivel - 1] ?? "";
/** Cargo, patrimônio e produto entram no setor e no subsetor, nunca na área. */
export const recebeVinculo = (l: Lugar) => l.nivel > 1;
