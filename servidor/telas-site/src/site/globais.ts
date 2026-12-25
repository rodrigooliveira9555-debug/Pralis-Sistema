import type { ItemDaCopia, ListaDaCopia } from "../telas/agenda-copia/regras.ts";
import type { GrupoParametroDp } from "@cicluz/shared/dp/parametros-definicoes.ts";
import type { ArquivoGuardado, Prestadores } from "../telas/exames/tipos.ts";
import type { Ficha, Unidade } from "../telas/fichas/tipos.ts";
import type { PONTE as PONTE_CATALOGO } from "../telas/tipos-ocorrencia/index.tsx";
import type { PONTE as PONTE_MATRIZ } from "../telas/tipos-ocorrencia/listaDoDp.ts";
import type { PonteHorario } from "../telas/horario-funcionamento/ponte.ts";
import type { PonteJornada } from "../telas/horarios/ponte.ts";
import type { criarPonte as CriarPonteContratos } from "../telas/contrato-trabalho/site.ts";
import type { criarPonte as CriarPonteDocumentos } from "../telas/documentos/ponte.ts";
import type { PONTE as PONTE_REFERENCIAS } from "../telas/referencias/dados.ts";
import type { PONTE as PONTE_AVALIACOES } from "../telas/avaliacoes/dados.ts";

/** window.CicluzJobCards: a ficha de cada cargo, lida pelas outras telas (Escalas, Contratos, Horas extras, Avaliações, Caixa). */
export type FichasDeCargo = {
  card(sourceId: string): Ficha | null;
  bySourceId(sourceId: string): Ficha | null;
  forJobName(nome: string): { sourceId: string; name: string; full: string; cbo: string; card: Ficha | null } | null;
  liderDoCargo(id: string): string;
  requirementsOf(sourceId: string): { group: string; name: string; items: string[] }[];
  showGlobal(aba?: "matrix" | "ranking"): void;
  /** A ficha que vale para quem está no posto: a da vaga (propria) ou a do cargo. */
  daVaga(postoId: string, cargoId: string): { ficha: Ficha | null; propria: boolean };
  /** Abre a Ficha de Cargos já na vaga ("Ver ficha"). */
  /** Abre a Ficha de Cargos na vaga; não abrindo, devolve o motivo. `ainda`: a pessoa continua na tela do botão. */
  abrirVaga(postoId: string, ainda?: () => boolean): Promise<string | null>;
};

// O que as telas React usam do site (dist/*.js, carregados antes do bundle em dist/index.html). É a fronteira com o JavaScript
// antigo: só o que está tipado aqui pode ser usado, e cada tela migrada tira daqui o que deixar de usar. Os nomes em inglês vêm do
// site (uniforms.js, location-tree.js); não traduza aqui, senão a fronteira deixa de bater com o arquivo de origem.

/** A pessoa do cadastro (telas/cadastro/registro.ts): o que vem do servidor e o que só este aparelho guarda. */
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
  email?: string;
  jobKey?: string;
  /** O posto (vaga) de hoje, do servidor. */
  postoId?: string;
  /** Áreas e setores marcados no cadastro da pessoa. */
  orgUnitIds?: string[];
  /** 2: passa pelo Período de Teste; sem o número, é cadastro de antes dele. */
  flow?: number | undefined;
  versao?: number;
  createdAt?: string;
  simple?: { status?: string; savedAt?: string; okAt?: string } | undefined;
  activatedAt?: string | undefined;
  /** token e linkAt: o link demonstrativo, que só este aparelho tem. */
  complete?:
    { token?: string; linkAt?: string; status?: string; savedAt?: string; dependents?: number | undefined } | undefined;
  interview?: { date?: string; time?: string; status?: string; continuedAt?: string; notes?: string };
  history?: { at: string; text: string }[];
  /** Período de Teste, do servidor (telas/cadastro/conversao.ts, periodoDoServidor). */
  trial?: Periodo | undefined;
  /** Contrato de experiência (0074, P-89), do servidor (telas/cadastro/conversao.ts, experienciaDoServidor). */
  experience?: ExperienciaSite | undefined;
  /** Desligamentos de cópias antigas do aparelho: saem na próxima leitura. */
  pastDismissals?: unknown;
  dismissal?:
    | {
        status: "andamento" | "concluido" | string;
        startedAt?: string;
        concludedAt?: string | null;
        versao?: number;
        startedDay?: string;
        date?: string;
        examId?: string | null;
        notes?: string;
      }
    | undefined;
};
/** Pessoa para escolher numa lista (P.selectable). */
export type PessoaSelecionavel = { id: string; name: string; jobName?: string; active: boolean; status?: string };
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
export type ExperienciaSite = {
  start: string;
  stage1Days: number;
  stage2Days: number;
  notes: string;
  versao: number;
  updatedAt: string;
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
/** Empresa e quem autorizou exames por ela (guardado neste aparelho pela tela de exames). */
export type Empresa = { name: string; cnpj: string; authorizers?: { name: string; phone?: string }[] };
/** Resposta das gravações do site: texto do erro, ou null quando deu certo (às vezes numa promessa). */
export type Resultado = string | null | Promise<string | null>;

export type CicluzPeople = {
  load(): void;
  get(): { people: Pessoa[]; exams: Exame[]; companies: Empresa[] };
  transact(mudar: (d: { companies: Empresa[] }) => void): boolean;
  examReady(p: Pessoa): boolean;
  isApto(p: Pessoa): boolean;
  /** Grava o exame no servidor (o id e a versão vêm de lá) e relê as pessoas. */
  salvarExame(e: object): Promise<{ id?: string; erro?: string }>;
  excluirExame(e: object): Promise<string | null>;
  generateLink(id: string): string | null;
  byId(id: string): Pessoa | undefined;
  /** Quem já foi admitido, para as listas de escolha (active: ainda trabalha aqui). */
  selectable(aceita?: (p: Pessoa) => boolean): PessoaSelecionavel[];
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
  /** Antecedência do aviso do fim da experiência (parâmetro do DP aviso_experiencia_dias, P-89). */
  avisoExperiencia(): number;
  podeEditar(): boolean;
  /** Grava o contrato de experiência no servidor (0074), com a versão lida. */
  salvarExperiencia(
    id: string,
    e: { start: string; stage1Days: number; stage2Days: number; notes: string; versao: number | null },
  ): Promise<{ erro?: string }>;
  /** Relê o cadastro do servidor (o aviso de experiência vem junto) e avisa as telas (cicluz-pessoas-atualizadas). */
  sincronizar(): Promise<boolean>;
  anotar(id: string, texto: string): void;
  completeReady(p: Pessoa): boolean;
  inAdmission(p: Pessoa): boolean;
  nextStep(p: Pessoa): string;
  /** Linha do tempo das etapas (CicluzStepper), um nó pronto do site. */
  stepper(p: Pessoa): HTMLElement;
  maskCpf(cpf: string | undefined): string;
  activate(id: string): Resultado;
  setInactive(id: string, inativo: boolean): Resultado;
  /** Abre o Cadastro Simples da pessoa (null: pessoa nova). */
  editSimple(id: string | null): void;
  openComplete(id: string): void;
  copyLink(id: string): Promise<boolean>;
};
/** Documentos Colaboradores (src/telas/documentos): o que as outras telas leem e a guarda de arquivos deste navegador. */
export type CicluzDocuments = ReturnType<typeof CriarPonteDocumentos>;
export type CicluzUniformStore = {
  previstoDoColaborador(
    pessoaId: string,
  ): { referencia: unknown; entregue: number; previsto: number } | null | undefined;
  pecasComColaborador(pessoaId: string): number;
  load(): void;
  carregar(): Promise<void>;
  carregado(): boolean;
  /** A última leitura do servidor falhou (o aviso fica no topo da tela, em dist/uniforms.js). */
  failed?(): boolean;
  /** A cópia em memória da última leitura de /api/dp/uniformes (dist/dp/uniformes-api.js, estadoDoServidor). */
  get(): DadosUniformes;
  /** Põe em memória o que o servidor devolveu numa gravação e avisa as telas (cicluz-uniformes-atualizados). */
  aplicar(estado: DadosUniformes): void;
  /** Cargos para o vínculo (os do cadastro e os que só existem no vínculo). */
  jobs(): { key: string; name: string; full: string; cbo: string }[];
  /** Abre a janela "Configurar" da peça no Controle de estoque (dist/uniforms.js, configureStock). */
  configurarPeca?(pecaId: string): void;
};
export type DadosUniformes = {
  hoje?: string | null;
  podeEditar?: boolean;
  movements: MovimentoUniforme[];
  purchases: {
    id: string;
    status: string;
    items: { uniformId: string; quantity: number; unitPrice?: number | null }[];
  }[];
  stock: Record<
    string,
    | {
        initial?: number | null;
        price?: number | null;
        cost?: number | null;
        /** Estoque mínimo (11/12/2026); null = sem mínimo. */
        minimo?: number | null;
        ca?: { caNumero: string | null; caValidade: string | null } | null;
      }
    | undefined
  >;
  references: Record<
    string,
    { jobName?: string; versao?: number | null; items: { uniformId: string; quantity: number }[] } | undefined
  >;
};
/** Peça de uniforme do cadastro DES - Tipos de Uniforme (dist/uniforms-data.js). */
export type PecaUniforme = {
  id: string;
  name: string;
  category: string;
  family: string;
  active?: boolean;
  icon?: string;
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
  id: string;
  collaboratorId: string;
  collaboratorName?: string;
  jobName?: string;
  date: string;
  type: string;
  status: string;
  createdAt?: string;
  returnOf?: string | null;
  termoAssinadoEm?: string | null;
  items: { uniformId: string; quantity: number; unitPrice?: number | null }[];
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
export type PonteAvaliacoes = typeof PONTE_AVALIACOES;
/** Avaliação de uma pessoa, como a Ficha a mostra. */
export type Avaliacao = { createdAt: string; mode: string; category?: string; pct: number | null; bad: number };
export type Anexo = { name: string; type: string; url: string };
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
  /** Abre um endereço externo (WhatsApp, e-mail, mapa) numa aba nova. */
  openExternal(url: string): void;
  uniformName(id: string): string;
  /** Troca o Excluir da gaveta da linha por Desativar ou Reativar. */
  botaoSituacao(linha: HTMLElement, ativo: boolean, nome: string): void;
  /** Campo "Áreas e setores" (CicluzLocationTree.campo): o nó pronto e o conjunto escolhido, que muda enquanto a pessoa marca. */
  unitPicker(selecionados: string[] | undefined, legenda: string): { box: HTMLElement; chosen: Set<string> };
};

/** O que o popup só de leitura recebe (window.CicluzVendasPdvPopup.abrir). */
export type OpcoesDoPopup = {
  titulo: string;
  subtitulo?: string;
  cor?: string;
  corTexto?: string;
  montar(corpo: HTMLElement): void;
};
type Abrir = (opcoes?: Record<string, unknown>) => void;
/** A moldura de tela do Compras (CicluzComprasUI.criarTela). */
export type TelaDoSite = { view: HTMLElement; head: HTMLElement; body: HTMLElement; ativar(): void };
type Janela = Window & {
  CicluzPeople?: CicluzPeople;
  CicluzDocuments?: CicluzDocuments;
  showDocuments?: (opcoes?: { cat?: string; personId?: string }) => void;
  /** Receber Documentos (src/telas/receber-documentos). */
  showDocReceive?: () => void;
  CicluzUniformStore?: CicluzUniformStore;
  /** Só o que o React usa de dist/dp/uniformes-api.js: o uniforme de vários cargos, tudo ou nada. */
  CicluzUniformesApi?: {
    gravarCargos(
      cargos: {
        key: string;
        jobName: string;
        items: { uniformId: string; quantity: number }[];
        versao: number | null | undefined;
      }[],
    ): Promise<{ estado?: DadosUniformes; erro?: string; status?: number }>;
  };
  CicluzUniformUI?: CicluzUniformUI;
  CicluzUniformData?: { readonly uniforms: PecaUniforme[] };
  /** Saldo de cada peça com a pessoa (dist/dp/uniformes-saldo-regras.js). */
  CicluzUniformStock?: { held(movimentos: MovimentoUniforme[], pessoaId: string, pecaId: string): number };
  /** Referências de Pagamento (src/telas/referencias): o valor em vigor de um setor. */
  CicluzPaymentRefs?: typeof PONTE_REFERENCIAS;
  showPaymentRefs?: () => void;
  CicluzExams?: { linkDialog(pessoaId: string): void };
  CicluzExamesCargo?: {
    carregar(): Promise<void>;
    sugestao(chave: string | undefined, postoId?: string): string[];
    aviso(): number | null;
  };
  CicluzProviders?: Prestadores;
  /** Peças das janelas de Transferências (base/financeiro/pecas); a janela padrão só abre com elas. */
  CicluzTransferencias?: { pecas: object };
  CicluzJobCards?: FichasDeCargo;
  CicluzOrg?: {
    byId(id: string): { id: string; parentId?: string | null } | null | undefined;
    namesOf(ids: string[], nivel?: number): string[];
    flat(): Unidade[];
    areas(): Unidade[];
  };
  CicluzFieldRules?: { cpfMask(cpf: string): string; cpfValid(cpf: string): boolean };
  CicluzPhoneBR?: {
    mask(telefone: string): string;
    digits(telefone: string): string;
    valid(telefone: string): boolean;
  };
  CicluzOccurrences?: {
    list(): Ocorrencia[];
    attachments(id: string): Anexo[];
    show(o: { collaboratorId: string }): void;
    /** Abre "Detalhes da ocorrência" (painel de Ocorrências, 10/12/2026). */
    detalhes?(id: string): void;
    /** Se a lista do servidor já chegou (o painel mostra "Carregando…" até lá). */
    pronto?(): boolean;
    erro?(): boolean;
    podeEditar?(): boolean;
  };
  CicluzGP?: {
    /** Quem está usando (a sessão). */
    userName(): string;
    /** Guarda o arquivo no IndexedDB de Documentações (JPG, PNG, WEBP ou PDF, até 10 MB). */
    storeFile(arquivo: File): Promise<{ error?: string; meta?: ArquivoGuardado }>;
    viewFile(titulo: string, arquivo: unknown): void;
    officialWhatsapp?(): string;
    mailLink(para: string, assunto: string, texto: string): string;
    smsLink(para: string, texto: string): string;
    openWhatsApp(numero: string | undefined, texto: string): void;
    openLink(url: string): void;
  };
  /** Avaliações (src/telas/avaliacoes): o que a Ficha do colaborador e as Ocorrências leem, e a tela, que abre no início ou na modalidade. */
  CicluzAvaliacoes?: PonteAvaliacoes;
  showAvaliacoes?: (qual?: string) => void;
  showEntrevistas?: () => void;
  /** Contrato de Trabalho (src/telas/contrato-trabalho). */
  CicluzContracts?: ReturnType<typeof CriarPonteContratos>;
  /** Horários e Escalas (src/telas/horarios): a ponte e as três telas (shifts, links e calendar). */
  CicluzJornada?: PonteJornada;
  showJornada?: (tela: string, opcoes?: { personId?: string }) => void;
  /** Organograma Multifuncional (src/telas/organograma), aberto pelo menu do Compras. */
  CicluzOrganogramaMultifuncional?: { abrir(): void };
  /** O bloco de foto ou anexo de documento (base/pecas/captura-de-documento.ts). */
  CicluzDocCapture?: {
    markup(titulo: string, ajuda: string, opcoes?: { tipos?: string[]; frenteVerso?: boolean }): string;
    create(titulo: string, ajuda: string, opcoes?: { tipos?: string[]; frenteVerso?: boolean }): HTMLElement;
    /** O tipo de documento escolhido no bloco. */
    tipo(bloco: Element): string;
    /** O texto da situação do bloco e se os botões dele estão ligados. */
    estado(bloco: Element, o: { texto?: string; ativo?: boolean }): void;
  };
  /** A conta de 3 letras dos identificadores (base/pecas/icones-da-padaria.ts). */
  CicluzIdentity?: { compact(texto: string): string };
  /** Ícones da padaria (base/pecas/icones-da-padaria.ts) e os importados na biblioteca (base/pecas/biblioteca-de-icones.ts). */
  CicluzBakeryIcons?: { id: string; label: string; path: string }[];
  CicluzIconLibrary?: { custom?: ({ id?: unknown; label?: string; path?: string } | null)[] };
  CicluzComprasUI?: {
    /** A peça única do Identificador (base/financeiro/pecas/identificador.ts): a mesma do Modelo de Lançamento. */
    identificador?: (o: {
      icones: { id: string | number; label: string; path?: string; html?: string }[];
      valor: { modo: string; icone: string | number; letras: string; cor: string };
      comCor?: boolean;
      comTipo?: boolean;
      nomeNaLinha?: boolean;
      rotuloNome?: string;
      compactar?: (texto: string) => string;
      gravar?: boolean;
      aberto?: boolean;
      caixa?: HTMLElement;
    }) => HTMLElement & {
      ler: () => { modo: string; icone: string | number; letras: string; cor: string };
      definirNome: (texto: string, mostrado?: string) => void;
      validar: () => boolean;
    };
    criarTela(o: {
      id: string;
      titulo: string;
      caminho: string;
      icone: string;
      voltar: () => void;
      cor?: string;
      corTexto?: string;
      /** Classes a mais na view (o Sistema comandas usa as de Vendas dos PDVs). */
      classe?: string;
    }): TelaDoSite;
    /** Botão redondo no cabeçalho da tela (criar: é o + do menu rápido). */
    atalho?(
      tela: TelaDoSite,
      rotulo: string,
      path: string,
      acao: () => void,
      o?: { criar?: boolean },
    ): HTMLButtonElement;
    /** Busca pela lupa do rodapé: a caixa (criada uma vez por tela) entra no corpo a cada desenho; aoBuscar recebe o texto. */
    buscaRodape?(tela: TelaDoSite, rotulo: string, aoBuscar: (valor: string) => void): HTMLElement;
    /** Cabeçalho das colunas de uma lista em grade (colunas recolhíveis; a escolha fica no aparelho, na chave preferencia). */
    cabecalhoColunas?(
      grade: string,
      colunas: { chave: string; rotulo: string; ocultavel?: boolean }[],
      o: { lista: HTMLElement; preferencia: string },
    ): HTMLElement & { botaoGeral?: HTMLElement };
    /** Explicação da lista dentro do quadro, que se fecha (a escolha fica no aparelho, por chave). */
    infoDaLista?(sec: HTMLElement, texto: string, chave: string): HTMLElement;
    /** Arrastar com o mouse para rolar a lista para os lados. */
    arrastarParaRolar?(caixa: HTMLElement): void;
    /** Painel flutuante preso a um botão: fecha no Esc e tocando fora; devolve abrir(sim). */
    flutuante?(ancora: HTMLElement, painel: HTMLElement): (sim: boolean) => void;
    /** Põe o ícone nas linhas de campo (.compras-campo) que ainda não têm. */
    iconarLinhas?(raiz: HTMLElement): void;
    /** Desenhos dos ícones do cabeçalho (criarTela({ icone })); a tela pode acrescentar o seu. */
    ICONES?: Record<string, string>;
    /** O ícone (só o <path>) que o site põe na linha do campo, escolhido pelo nome do campo (base/ui). */
    iconeDoCampo?(rotulo: string): string;
    /** Campo de data com calendário (base/ui/campo-data.ts): a caixa e o painel prontos; o valor em AAAA-MM-DD. */
    campoData?(o: { valor: string; rotulo: string }): {
      caixa: HTMLElement;
      painel: HTMLElement;
      input: HTMLInputElement;
      valor(): string;
      /** Troca a data (AAAA-MM-DD) sem avisar (sem "change"). */
      definir(iso: string): void;
    };
    /** Campo de hora com a roleta (base/ui): a caixa e o painel prontos; o valor em input.value ("HH:MM" ou vazio). */
    campoHora?(o: { valor: string; rotulo: string }): {
      caixa: HTMLElement;
      painel: HTMLElement;
      input: HTMLInputElement;
    };
    /** Mensagem curta de retorno no pé da tela. */
    avisar?(texto: string): void;
    corOrigem(origem: string, padrao: string): string;
    /** Janela padrão de edição (base/ui): montar desenha o corpo e devolve o que salvar recebe; salvar devolve o erro ou nada. */
    dialogo<C>(o: {
      titulo: string;
      /** Linha abaixo do título (sem ela, o caminho da tela). */
      subtitulo?: string;
      classe?: string;
      largo?: boolean;
      padrao?: boolean;
      cor?: string;
      corTexto?: string;
      montar(form: HTMLFormElement, d: HTMLDialogElement): C;
      salvar?(ctx: C): string | null | undefined | void | Promise<string | null | undefined | void>;
      aoFechar?(): void;
    }): HTMLDialogElement;
    /** Pergunta antes de fazer; a ação devolve o erro (a janela fica aberta) ou nada. */
    confirmar?(
      titulo: string,
      texto: string,
      rotulo: string,
      acao: () => string | undefined | void,
      cores?: { cor: string; corTexto: string },
    ): void;
    /** Janela de escolha em árvore (base/ui/arvore.ts); aqui, uma lista de um nível para marcar vários. */
    seletorArvore?(o: {
      titulo: string;
      sigla: string;
      cores: { cor: string; corTexto: string };
      rotuloBusca: string;
      nos(): { id: string; nome: string; ativo: boolean; conta: string }[];
      marcados: Set<string>;
      aoConfirmar(escolha: Set<string>): void;
    }): void;
    /** Abre uma tela do /novo (ex.: a ficha de um produto) com a volta para cá (base/ui). */
    abrirTelaNova(caminho: string): void;
  };
  /**
   * Popup só de leitura de Vendas dos PDVs (src/telas/vendas-pdv/Popup.tsx, antes dist/vendas-pdv/popup.js): montar desenha o corpo; Esc,
   * o fundo e Fechar fecham. Publicado por este bundle (o Sistema comandas o chama por aqui; as outras React importam direto).
   */
  CicluzVendasPdvPopup?: { abrir(o: OpcoesDoPopup): () => void };
  /** VND - API Cartões TNP / HORA / LI (src/telas/cartao-api): o menu de Entradas › API lê os cartões e abre pela fonte (index.html). */
  CicluzCartaoApi?: { cards(): string[][]; abrir(id: string): void };
  /** VND - API Vendas Geral TNP (src/telas/vendas-pdv): o menu de Entradas › API lê os cartões e abre pelo id (index.html). */
  CicluzVendasPdv?: { cards(): string[][]; abrir(id: string): void };
  /** Os dados de Vendas dos PDVs (src/telas/vendas-pdv/dados.ts); groups.js lê estado.opcoes.pdvs e chama carregarOpcoes(). */
  CicluzVendasPdvDados?: object;
  /** Feriados cadastrados (dist/acessos/feriados.js): o feriado do dia (AAAA-MM-DD) ou nada. */
  CicluzFeriados?: { feriadoEm?(iso: string): unknown };
  /** Horários Empresa (shared/horarios-empresa.ts, publicado por base/agenda/feriados.ts): o quadro normalizado. */
  CicluzHorariosEmpresaDominio?: { normalizar(doc: unknown): unknown };
  /**
   * VND - Horário de Funcionamento (src/telas/horario-funcionamento, antes dist/compras/horario-funcionamento.js): os horários deste
   * aparelho e o cadastro; lida por caixa/dados.js, groups.js, base/compras/modulo.ts, compras/horarios-dos-caixas.js e Vendas dos PDVs.
   */
  CicluzHorarioFuncionamento?: PonteHorario;
  /** Patrimônio (src/base/producao/patrimonio.ts): o nome da máquina de um bem. */
  CicluzProducaoServico?: { nomeDaMaquina(patrimonioId: string): string };
  /** Sistema comandas (src/telas/comandas-creare): o menu de Entradas › API lê os cartões e abre pelo id (index.html). */
  CicluzComandasCreare?: { cards(): string[][]; abrir(id: string): void };
  /** Módulo de Compras (base/compras/modulo.ts): abrir("produtos") abre o MER - Produtos. */
  CicluzCompras?: { abrir(nome: string): void };
  /** Endereço de cada tela (base/enderecos): abre a tela repetindo os cliques do menu. */
  CicluzRotas?: { abrir(endereco: string): Promise<void> };
  /** A ajuda da tela (o "?", src/ajuda/), publicada para o "Ajuda" de Mais atalhos (dist/people-header-pilot.js). */
  CicluzAjudaTela?: { abrir(view?: Element | null): boolean; tem(view?: Element | null): boolean };
  showDismissal?: Abrir;
  showQuadroLotacao?: () => void;
  /** DES - Mapa da Loja (bloco 11, provisório, src/telas/mapa). */
  showMapaLoja?: () => void;
  /** DES - PGR / Riscos (bloco 13, src/telas/pgr). */
  showPgr?: () => void;
  showCapacitacao?: () => void;
  /** DES - Plano de Cargos (DP 3.8, src/telas/plano-cargos). */
  showPlanoCargos?: () => void;
  /** Cadastro Simples de uma pessoa (telas/cadastro): onde se troca o posto. */
  CicluzSimpleForm?: { edit(id: string): void };
  showPontoEletronico?: () => void;
  /** Custo da folha (src/telas/folha): o relatório e a importação da planilha da contabilidade. */
  showFolhaCustos?: () => void;
  showFolhaImportacao?: () => void;
  /** DES - Despesas Colaboradores (src/telas/despesas-colaboradores). */
  CicluzDespesasColaboradores?: { abrir(o?: { colaboradorId?: string }): void };
  /** DES - Ocorrências (src/telas/ocorrencias) e DES - Tipos de Ocorrência (src/telas/tipos-ocorrencia). */
  showOccurrences?: (o?: { collaboratorId?: string }) => void;
  showOccurrenceCatalog?: () => void;
  /** O catálogo de tipos, que a tela de Ocorrências e os painéis leem. */
  CicluzOccurrenceCatalog?: typeof PONTE_CATALOGO;
  /** A lista de categorias do DP (só os nomes), que as Ocorrências e as Avaliações leem. */
  CicluzMatrix?: typeof PONTE_MATRIZ;
  /** Parâmetros do DP de cada tela (dist/dp/parametros-dp.js, 15/12/2026): montar registra a caixa; atualizar lê o servidor. */
  CicluzParametrosDp?: {
    montar(caixa: HTMLElement, grupos: readonly GrupoParametroDp[]): void;
    atualizar(): Promise<boolean>;
  };
  /** Cadastro de produtos de Compras (base/compras/dados.ts): só a unidade do estoque. */
  CicluzComprasDados?: {
    produto(id: string): { unidade?: string } | null | undefined;
    /** Os dados do Compras neste aparelho; Vendas dos PDVs lê só os Horários Empresa. */
    dados?: { horariosEmpresa?: unknown };
  };
  /** Avaliações › Avaliação do setor (bloco 14c, src/telas/avaliacao-setor). */
  showAvaliacaoSetor?: () => void;
  CicluzAgendaRotina?: { integracaoDoColaborador(d: { colaboradorId: string; nome: string; inicio: string }): void };
  /** Agenda (base/agenda/porta.ts): abrir(listaId) abre a Agenda numa lista (ex.: "lista-rotina-do-setor"). */
  CicluzAgenda?: { abrir(listaId?: string): void };
  /** A Agenda que o site guarda (base/agenda/dados.ts); aqui só o que a consulta sem internet lê. */
  CicluzAgendaDados?: {
    dados: { listas: ListaDaCopia[] };
    situacao: string;
    motivoBloqueio: string;
    copiadaEm: string;
    visiveis(): ItemDaCopia[];
    usuarioAtual(): string;
  };
  /** Agenda sem internet (src/telas/agenda-copia): a última cópia deste aparelho, só para consulta. */
  CicluzAgendaCopia?: { abrir(listaId?: string): void };
  /** DES - Emissão da Guia; { personId, type } abre a guia nova e { editId } a edição. */
  showExams?: Abrir;
  /** DES - Resultado de Exames; { examId } abre o registro do resultado e { personId } o exame da pessoa. */
  showExamsResult?: Abrir;
  /** DES - Vinculação Rápida (src/telas/vinculacao): abre na aba e no cargo pedidos; voltar: a tela de onde veio. */
  showQuickLink?: (o?: { aba?: "uniforme" | "epi" | "risco" | "exame"; busca?: string; voltar?: () => void }) => void;
  /** DES - Tipos de Exame. */
  showExamTypes?: () => void;
  /** DES - Prestadores de Serviços (src/telas/prestadores): as clínicas; sem cartão no menu, abre de DES - Tipos de Exame. */
  showPrestadores?: () => void;
  showExamsReport?: () => void;
  showJobProfiles?: () => void;
  showTrial?: Abrir;
  /** DES - Contrato de Trabalho (src/telas/contrato-trabalho); { personId } abre na pessoa. */
  showContracts?: Abrir;
  showCollaborators?: Abrir;
  showUniforms?: (aba?: string, opcoes?: Record<string, unknown>) => void;
  showUniformTypes?: () => void;
};

// Moldura das telas: menuCrumb e menuBack são "const" do script do dist/index.html (escopo global, mas fora do window);
// addShortcuts e normalizeHeaderActions são funções de base/financeiro/componentes.ts. Lidos como nomes globais, como no JS antigo.
declare const menuCrumb: ((nivel: number, grupo: string, titulo: string) => string) | undefined;
declare const menuBack: ((nivel: number, grupo: string) => () => void) | undefined;
// openSection e sections: o menu de cartões do script do dist/index.html (voltar do Sistema comandas para Entradas › API).
declare const openSection: ((pai: string, secao: string, tipo: string, cor: string) => void) | undefined;
declare const sections: [string, ...unknown[]][] | undefined;
/** Volta ao menu de cartões de uma seção de Entradas (sections[0]); sem o script do site, nada. */
export function abrirSecaoDeEntradas(secao: string, cor: string) {
  if (typeof openSection === "function" && typeof sections !== "undefined" && sections[0])
    openSection(sections[0][0], secao, "tree", cor);
}
/** Subgrupo de uma hierarquia financeira (dist/groups.js); só os campos lidos pelas telas React. */
export type NoFinanceiro = {
  id: string;
  name: string;
  active?: boolean;
  computerId?: string;
  patrimonioId?: string;
  horarioId?: string;
  nomeHistorico?: string;
  children?: NoFinanceiro[];
};
// financialGroups: window.financialGroups (publicado por src/telas/grupos/dados.ts), as hierarquias financeiras deste aparelho.
export type Hierarquias = { vendas?: NoFinanceiro[]; computadores?: NoFinanceiro[]; despesas?: NoFinanceiro[] };
declare const financialGroups: Hierarquias | undefined;
/** As hierarquias financeiras (VND - Grupos de Vendas, VND - Computadores…): as carregadas pelo motor dos cadastros; sem ele, as gravadas no aparelho. */
export function hierarquiaFinanceira(): Hierarquias {
  try {
    if (typeof financialGroups !== "undefined" && financialGroups) return financialGroups;
  } catch {
    /* fora do escopo */
  }
  try {
    return JSON.parse(localStorage.getItem("cicluz-financial-hierarchy-v1") || "null") || {};
  } catch {
    return {};
  }
}
declare const addShortcuts: ((viewId: string, voltar: () => void) => void) | undefined;
declare const normalizeHeaderActions: ((view: HTMLElement) => void) | undefined;
// Cargos vigentes da tela de cargos (dist/index.html): a chave é a mesma do posto e do servidor.
declare const jobsCurrent:
  | (() => { id: string; key: string; j: { nome: string; cbo?: string; titulo?: string; nomeReduzido?: string } }[])
  | undefined;
/** Cargos vigentes (jobsCurrent do site); sem a tela de cargos, nenhum. */
export function cargosVigentes() {
  try {
    return typeof jobsCurrent === "function" ? jobsCurrent() : [];
  } catch {
    return [];
  }
}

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
