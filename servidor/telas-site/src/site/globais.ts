// O que as telas React usam do site (dist/*.js, carregados antes do bundle em dist/index.html). É a fronteira com o JavaScript
// antigo: só o que está tipado aqui pode ser usado, e cada tela migrada tira daqui o que deixar de usar. Os nomes em inglês vêm do
// site (people.js, documents.js, uniforms.js); não traduza aqui, senão a fronteira deixa de bater com o arquivo de origem.

/** Pessoa como a tela de pessoas do site guarda (dist/people.js). Só os campos usados pelas telas React. */
export type Pessoa = {
  id: string;
  name: string;
  status: "CANDIDATO" | "ATIVO" | "INATIVO" | string;
  jobName?: string;
  shift?: string;
  sector?: string;
  demo?: boolean;
  complete?: { token?: string };
  /** Período de Teste como people.js monta a partir do servidor (dist/dp/admissao-api.js, periodoDoServidor). */
  trial?: Periodo;
  dismissal?: {
    status: "andamento" | "concluido" | string;
    startedDay?: string;
    date?: string;
    examId?: string | null;
  };
};
export type Periodo = {
  start: string;
  end: string;
  days: number;
  status: string;
  notes: string;
  versao?: number;
  decision?: "aprovado" | "reprovado";
  decidedAt?: string;
};
/** Prazo do período (P.trialInfo): kind dá a cor; alert é o aviso quando o prazo pede decisão. */
export type InfoPeriodo = { kind: string; text: string; alert?: string };
export type Exame = {
  id: string;
  type: string;
  scheduleStatus: string;
  date?: string;
  time?: string;
  result: string;
};
/** Etapa da admissão (P.stages): a situação já calculada pelo site. */
export type Etapa = { key: string; state: string; text: string };
/** Resposta das gravações do site: texto do erro, ou null quando deu certo (às vezes numa promessa). */
export type Resultado = string | null | Promise<string | null>;

export type CicluzPeople = {
  load(): void;
  get(): { people: Pessoa[]; exams: Exame[] };
  byId(id: string): Pessoa | undefined;
  stages(p: Pessoa): Etapa[];
  podeVerSaude(): boolean;
  inDismissal(p: Pessoa | undefined): boolean;
  dismissalExams(p: Pessoa): Exame[];
  startDismissal(id: string): Resultado;
  cancelDismissal(id: string): Resultado;
  concludeDismissal(id: string, dados: { date: string; notes: string; ciente: boolean }): Resultado;
  isFlow2(p: Pessoa): boolean;
  trialReady(p: Pessoa): boolean;
  trialDays(inicio: string, fim: string): number | null;
  trialInfo(p: Pessoa): InfoPeriodo | null;
  trialAlerts(): { p: Pessoa; info: InfoPeriodo }[];
  salvarPeriodo(
    id: string,
    dados: { inicio: string; fim: string; cancelado: boolean; observacoes: string; versao: number | null },
  ): Promise<{ erro?: string; primeiro?: boolean }>;
  decidirPeriodo(id: string, aprovado: boolean): Promise<string | null>;
  anotar(id: string, texto: string): void;
};
export type CicluzDocuments = {
  CATS: { id: string }[];
  catState(pessoaId: string, categoria: string): "done" | "na" | "review" | string | undefined;
  show(opcoes?: { cat?: string; personId?: string }): void;
};
export type CicluzUniformStore = {
  previstoDoColaborador(
    pessoaId: string,
  ): { referencia: unknown; entregue: number; previsto: number } | null | undefined;
  pecasComColaborador(pessoaId: string): number;
};
/** Peças de dist/uniforms.js usadas como estão: a janela de edição de formulário (move o <form> para um <dialog>) e o dinheiro. */
export type CicluzUniformUI = {
  openEditor(form: HTMLFormElement, titulo: string, aoCancelar: () => void): void;
  closeEditor(form: HTMLFormElement): void;
  money(centavos: number): string;
};

type Abrir = (opcoes?: Record<string, unknown>) => void;
type Janela = Window & {
  CicluzPeople?: CicluzPeople;
  CicluzDocuments?: CicluzDocuments;
  CicluzUniformStore?: CicluzUniformStore;
  CicluzUniformUI?: CicluzUniformUI;
  CicluzPaymentRefs?: {
    current(setor: string, tipo: string): { valueCents: number; from: string; source: string } | null | undefined;
  };
  CicluzExams?: { linkDialog(pessoaId: string): void };
  CicluzAgendaRotina?: { integracaoDoColaborador(d: { colaboradorId: string; nome: string; inicio: string }): void };
  showExams?: Abrir;
  showTrial?: Abrir;
  showCollaborators?: Abrir;
  showUniforms?: (aba: string, opcoes?: Record<string, unknown>) => void;
};

// Moldura das telas: menuCrumb e menuBack são "const" do script do dist/index.html (escopo global, mas fora do window);
// addShortcuts e normalizeHeaderActions são funções de dist/financial-components.js. Lidos como nomes globais, como no JS antigo.
declare const menuCrumb: ((nivel: number, grupo: string, titulo: string) => string) | undefined;
declare const menuBack: ((nivel: number, grupo: string) => () => void) | undefined;
declare const addShortcuts: ((viewId: string, voltar: () => void) => void) | undefined;
declare const normalizeHeaderActions: ((view: HTMLElement) => void) | undefined;

export const site = () => window as Janela;

/** As peças sem as quais a tela não monta (o site antigo também desistia em silêncio se faltasse alguma). */
export function pecasDoSite() {
  const w = site();
  if (
    !w.CicluzPeople ||
    typeof menuCrumb !== "function" ||
    typeof menuBack !== "function" ||
    typeof addShortcuts !== "function" ||
    typeof normalizeHeaderActions !== "function"
  )
    return null;
  return { pessoas: w.CicluzPeople, menuCrumb, menuBack, addShortcuts, normalizeHeaderActions };
}
export type PecasDoSite = NonNullable<ReturnType<typeof pecasDoSite>>;
