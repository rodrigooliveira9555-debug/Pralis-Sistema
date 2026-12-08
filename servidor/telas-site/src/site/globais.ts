// O que as telas React usam do site (dist/*.js, carregados antes do bundle em dist/index.html). É a fronteira com o JavaScript
// antigo: só o que está tipado aqui pode ser usado, e cada tela migrada tira daqui o que deixar de usar. Os nomes em inglês vêm do
// site (people.js, documents.js, uniforms.js); não traduza aqui, senão a fronteira deixa de bater com o arquivo de origem.

/** Pessoa como a tela de pessoas do site guarda (dist/people.js). Só os campos usados pelas telas React. */
export type Pessoa = {
  id: string;
  name: string;
  status: "CANDIDATO" | "ATIVO" | "INATIVO" | string;
  jobName?: string;
  demo?: boolean;
  dismissal?: {
    status: "andamento" | "concluido" | string;
    startedDay?: string;
    date?: string;
    examId?: string | null;
  };
};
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

type Abrir = (opcoes?: Record<string, unknown>) => void;
type Janela = Window & {
  CicluzPeople?: CicluzPeople;
  CicluzDocuments?: CicluzDocuments;
  CicluzUniformStore?: CicluzUniformStore;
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
