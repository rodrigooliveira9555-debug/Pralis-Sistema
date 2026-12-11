// O que a lista DES - Cargos C/Salários usa do site. Os cargos (referenceJobs, customJobs, jobOverrides, jobsCurrent com o salário
// vigente), os ícones (jobIcons), o cadastro do cargo (editJob, a view #job-edit) e a gravação (aplicarGravacaoCargos) continuam no
// script do dist/index.html: são "let"/"function" do script (escopo global, fora do window) e outras telas os leem. Lidos como nomes
// globais, como no JS antigo.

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
  icon?: string;
  color?: string;
  identityMode?: string;
  sigla?: string;
};
export type CargoDaLista = { j: Cargo; key: string; inativo?: boolean };

type RegrasDeCargos = {
  montarCargos(
    ref: unknown,
    locais: unknown,
    alteracoes: unknown,
  ): { inativo?: boolean; dados: Cargo; nome: string; chave: string }[];
  nomeRepetido(nome: string, cargos: unknown, chaveEditando: string | null): boolean;
  mudarSituacao(locais: unknown, alteracoes: unknown, chave: string, desativar: boolean): unknown;
};

declare const referenceJobs: unknown;
declare const customJobs: unknown;
declare const jobOverrides: unknown;
declare const jobIcons: Record<string, string>;
declare const jobsCurrent: () => CargoDaLista[];
declare const editJob: (cargo?: Cargo | null) => void;
// Gravado aqui e lido pelo envio do cadastro (job-form) do site: qual cargo está sendo editado.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
declare let jobEditingKey: string | null;
declare const aplicarGravacaoCargos: (gravacao: unknown) => void;
declare const formatSystemName: (texto: string) => string;
declare const createFinancialActions: (o: { label: string; container: Element; onEdit(): void; onDelete(): void }) => {
  arrow: HTMLButtonElement;
  actions: HTMLElement;
};

type Janela = Window & {
  rotuloMenu?: (texto: string) => string;
  CicluzCargosRegras?: RegrasDeCargos;
  CicluzIdentity?: { compact(texto: string | undefined): string };
  CicluzJobCards?: { forJobName(nome: string): { card?: { unitIds?: string[] } } | null | undefined };
  CicluzOrg?: { byId(id: string): { name?: string } | null | undefined };
  CicluzComprasUI?: {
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
    typeof editJob !== "function" ||
    typeof aplicarGravacaoCargos !== "function" ||
    typeof formatSystemName !== "function" ||
    typeof createFinancialActions !== "function"
  )
    return null;
  return {
    /** Os ativos, com o nome e o salário vigentes. */
    ativos: () => jobsCurrent(),
    /** Os inativos (desativados), pelas regras dos cargos. */
    inativos: (): CargoDaLista[] =>
      (janela().CicluzCargosRegras?.montarCargos(referenceJobs, customJobs, jobOverrides) ?? [])
        .filter((c) => c.inativo)
        .map((c) => ({ j: { ...c.dados, nome: c.nome }, key: c.chave, inativo: true })),
    nomeRepetidoAtivo: (nome: string) => {
      const R = janela().CicluzCargosRegras!;
      return R.nomeRepetido(nome, R.montarCargos(referenceJobs, customJobs, jobOverrides), null);
    },
    /** Desativa (desativar = true) ou reativa e grava (aplicarGravacaoCargos); erro de gravação sobe. */
    mudarSituacao: (chave: string, desativar: boolean) =>
      aplicarGravacaoCargos(janela().CicluzCargosRegras!.mudarSituacao(customJobs, jobOverrides, chave, desativar)),
    icone: (nome: string | undefined) => jobIcons[nome || ""] || jobIcons["inherit"] || "",
    formatar: formatSystemName,
    createFinancialActions,
    /** Abre o cadastro do cargo (a view #job-edit do site), como a linha e o "+ Novo cargo" do antigo. */
    abrirCadastro(cargo: CargoDaLista | null) {
      jobEditingKey = cargo ? cargo.key : null;
      editJob(cargo ? cargo.j : undefined);
      (document.getElementById("job-icon") as HTMLSelectElement).value = cargo?.j.icon || "inherit";
      (document.getElementById("job-color") as HTMLSelectElement).value = cargo?.j.color || "#7c3aed";
    },
  };
}
export type PecasDosCargos = NonNullable<ReturnType<typeof pecasDosCargos>>;
