import * as Regras from "@cicluz/shared/dp/cargos.ts";

// O que DES - Cargos C/Salários (a lista e o cadastro) usa do site. Os dados dos cargos (referenceJobs, customJobs, jobOverrides,
// jobsCurrent com o salário vigente), os ícones (jobIcons, iconSelectOptions) e a gravação nos documentos (aplicarGravacaoCargos)
// continuam no script do dist/index.html: são "let"/"function" do script (escopo global, fora do window) e outras telas os leem.

/** Cargo como gravado (cicluz-cargos-v1 / referência), já com o nome no formato do sistema quando vem de jobsCurrent. */
export type Cargo = {
  /** Id próprio do cargo cadastrado aqui (cicluz-cargos-v1); o de referência não tem. */
  id?: string;
  nome: string;
  nomeReduzido?: string;
  categoria?: string;
  cbo?: string;
  valor?: string;
  ano?: string;
  /** Início da vigência do salário (jobsCurrent), quando ele vem da Atualização Salários. */
  vigencia?: string;
  titulo?: string;
  sinonimos?: string;
  descricao?: string;
  nivel?: string;
  icon?: string;
  color?: string;
  identityMode?: string;
  sigla?: string;
};
export type CargoDaLista = { j: Cargo; key: string; inativo?: boolean };

declare const referenceJobs: Regras.DadosCargo[];
declare const customJobs: unknown[];
declare const jobOverrides: Regras.AlteracoesReferencia;
declare const jobIcons: Record<string, string>;
declare const iconSelectOptions: [string, string][];
declare const jobsCurrent: () => CargoDaLista[];
declare const novoIdDeCargo: () => string;
declare const aplicarGravacaoCargos: (gravacao: Regras.Gravacao) => void;
declare const formatSystemName: (texto: string) => string;
declare const createFinancialActions: (o: { label: string; container: Element; onEdit(): void; onDelete(): void }) => {
  arrow: HTMLButtonElement;
  actions: HTMLElement;
};

/** Um ícone importado para a biblioteca do site (base/pecas/biblioteca-de-icones.ts). */
export type IconeImportado = { id: string; label: string; path: string };

type Janela = Window & {
  rotuloMenu?: (texto: string) => string;
  setViewOriginColor?: (tela: HTMLElement, cor: string) => void;
  CicluzIconLibrary?: { custom: IconeImportado[] };
  CicluzIdentity?: { compact(texto: string | undefined): string };
  CicluzJobCards?: { forJobName(nome: string): { card?: { unitIds?: string[] } } | null | undefined };
  CicluzOrg?: { byId(id: string): { name?: string } | null | undefined };
  CicluzComprasUI?: {
    chipsDoSelect?(select: HTMLSelectElement): void;
    iconarLinhas?(raiz: HTMLElement): void;
    cabecalhoColunas(
      grade: string,
      colunas: { chave: string; rotulo: string; ocultavel?: boolean }[],
      o: { lista: HTMLElement; preferencia: string },
    ): HTMLElement & { botaoGeral?: HTMLElement };
  };
  showJobs?: () => void;
};
export const janela = () => window as Janela;

/** As peças da lista; sem alguma delas a tela não monta (como o antigo, que quebrava ao carregar). */
export function pecasDosCargos() {
  if (
    typeof jobsCurrent !== "function" ||
    typeof aplicarGravacaoCargos !== "function" ||
    typeof formatSystemName !== "function" ||
    typeof createFinancialActions !== "function"
  )
    return null;
  const todos = () => Regras.montarCargos(referenceJobs, customJobs, jobOverrides);
  return {
    /** Os ativos, com o nome e o salário vigentes. */
    ativos: () => jobsCurrent(),
    /** Os inativos (desativados), pelas regras dos cargos. */
    inativos: (): CargoDaLista[] =>
      todos()
        .filter((c) => c.inativo)
        .map((c) => ({ j: { ...c.dados, nome: c.nome } as Cargo, key: c.chave, inativo: true })),
    /** Outro cargo ativo com esse nome (editando = a chave do cargo aberto, que não conta). */
    nomeRepetidoAtivo: (nome: string, editando: string | null = null) => Regras.nomeRepetido(nome, todos(), editando),
    /** Desativa (desativar = true) ou reativa e grava (aplicarGravacaoCargos); erro de gravação sobe. */
    mudarSituacao: (chave: string, desativar: boolean) =>
      aplicarGravacaoCargos(Regras.mudarSituacao(customJobs, jobOverrides, chave, desativar)),
    /** Grava o cadastro: sem chave é cargo novo, que entra no fim. Erro de gravação sobe. */
    gravar: (dados: Cargo & { origem: "local" }, chave: string | null) =>
      aplicarGravacaoCargos(
        Regras.gravarCargo(referenceJobs, customJobs, jobOverrides, chave, dados, novoIdDeCargo),
      ),
    /** Os ícones que o cargo pode usar, na ordem da biblioteca: os de sempre, os por atividade e os importados. */
    opcoesDeIcone: (): [string, string][] =>
      [
        ...iconSelectOptions,
        ...(janela().CicluzIconLibrary?.custom ?? []).map((i): [string, string] => [i.id, i.label]),
      ].filter(([id], i, lista) => lista.findIndex(([x]) => x === id) === i),
    icone: (nome: string | undefined) => jobIcons[nome || ""] || jobIcons["inherit"] || "",
    formatar: formatSystemName,
    createFinancialActions,
  };
}
export type PecasDosCargos = NonNullable<ReturnType<typeof pecasDosCargos>>;
