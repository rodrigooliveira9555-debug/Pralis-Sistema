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
  cpf?: string;
  rg?: string;
  birthDate?: string;
  admissionDate?: string;
  whatsapp?: string;
  activatedAt?: string;
  complete?: { token?: string; status?: string };
  interview?: { date?: string; time?: string; status?: string; continuedAt?: string; notes?: string };
  history?: { at: string; text: string }[];
  /** Período de Teste como people.js monta a partir do servidor (dist/dp/admissao-api.js, periodoDoServidor). */
  trial?: Periodo;
  dismissal?: {
    status: "andamento" | "concluido" | string;
    startedDay?: string;
    date?: string;
    examId?: string | null;
    notes?: string;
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
  personId?: string;
  createdAt?: string;
};
/** Etapa da admissão (P.stages): a situação já calculada pelo site. */
export type Etapa = { key: string; state: string; text: string; label: string };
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
  completeReady(p: Pessoa): boolean;
  inAdmission(p: Pessoa): boolean;
  nextStep(p: Pessoa): string;
  /** Linha do tempo das etapas (CicluzStepper), um nó pronto do site. */
  stepper(p: Pessoa): HTMLElement;
  maskCpf(cpf: string | undefined): string;
  activate(id: string): Resultado;
  setInactive(id: string, inativo: boolean): Resultado;
  editSimple(id: string): void;
  openComplete(id: string): void;
  copyLink(id: string): Promise<boolean>;
};
export type CicluzDocuments = {
  CATS: { id: string; name: string }[];
  records(pessoaId: string, categoria: string): RegistroDocumento[];
  /** Seção "Documentações" da ficha, um nó pronto do site. */
  section(p: Pessoa): HTMLElement;
  catState(pessoaId: string, categoria: string): "done" | "na" | "review" | string | undefined;
  show(opcoes?: { cat?: string; personId?: string }): void;
};
export type CicluzUniformStore = {
  previstoDoColaborador(
    pessoaId: string,
  ): { referencia: unknown; entregue: number; previsto: number } | null | undefined;
  pecasComColaborador(pessoaId: string): number;
  load(): void;
  get(): { movements: MovimentoUniforme[] };
};
export type RegistroDocumento = {
  label?: string;
  signMode?: string;
  printedAt?: string;
  esign?: { signedAt?: string };
  signedCollectedAt?: string;
  state?: string;
};
export type MovimentoUniforme = {
  collaboratorId: string;
  date: string;
  type: string;
  status: string;
  createdAt?: string;
  items: { uniformId: string; quantity: number; unitPrice?: number }[];
};
export type Ocorrencia = {
  id: string;
  collaboratorId: string;
  date: string;
  type: string;
  matrixLabel?: string;
  days?: number;
  status: string;
  communicated?: string;
  reason?: string;
  createdAt?: string;
};
export type Anexo = { name: string; type: string; url: string };
export type Avaliacao = { createdAt: string; mode: string; category?: string; pct: number | null; bad: number };
export type LinhaDeExame = {
  id: string;
  date?: string;
  type: string;
  provider?: string;
  address?: string;
  status: string;
  result: string;
  aso: string;
  file?: unknown;
};
/** Peças de dist/uniforms.js usadas como estão: a janela de edição de formulário (move o <form> para um <dialog>) e o dinheiro. */
export type CicluzUniformUI = {
  openEditor(form: HTMLFormElement, titulo: string, aoCancelar: () => void): void;
  closeEditor(form: HTMLFormElement): void;
  money(centavos: number): string;
  uniformName(id: string): string;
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
  CicluzFieldRules?: { cpfMask(cpf: string): string };
  CicluzPhoneBR?: { mask(telefone: string): string };
  CicluzOccurrences?: {
    list(): Ocorrencia[];
    attachments(id: string): Anexo[];
    show(o: { collaboratorId: string }): void;
  };
  CicluzExamFlow?: { historyRows(pessoaId: string): LinhaDeExame[] };
  CicluzGP?: { viewFile(titulo: string, arquivo: unknown): void };
  CicluzAvaliacoes?: { evaluationsOf(o: { personId: string }): Avaliacao[] };
  CicluzContracts?: { versionsOf(pessoaId: string): { number: number; at: string; modelName?: string }[] };
  /** Seção "Jornada" da ficha, um nó pronto do site. */
  CicluzJornada?: { section(p: Pessoa): HTMLElement };
  CicluzCadastroCompleto?: {
    ler(
      pessoaId: string,
    ): Promise<{ ok: true; data: { completo?: { dados?: unknown } } } | { ok: false; erro: string }>;
    linhas(dados: unknown): { resumo: [string, string][]; dependentes: [string, string][][] };
  };
  CicluzComprasUI?: {
    criarTela(o: {
      id: string;
      titulo: string;
      caminho: string;
      icone: string;
      voltar: () => void;
      cor?: string;
      corTexto?: string;
    }): { view: HTMLElement; body: HTMLElement; ativar(): void };
    corOrigem(origem: string, padrao: string): string;
  };
  showDismissal?: Abrir;
  showQuadroLotacao?: () => void;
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
