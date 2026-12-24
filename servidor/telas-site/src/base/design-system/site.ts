// O que o Design System usa do resto do site, tipado aqui (só o que ele chama). As peças continuam em dist/: acessos/modulo.js,
// compras/ui.js, compras/campo-data.js, transferencias/pecas.js e as outras; aqui não há cópia de nenhuma.
import type { conferir } from "./conferencia/regras.ts";
import type { conferirTudo, raizAtual } from "./conferencia/roteiro.ts";
import type { BlocoDosItens, EstadoDosItens, PreviaDosItens } from "./modelos/conferencia-e-grupos.ts";
import type { Topico } from "./tipos.ts";

export type Tela = { view: HTMLElement; body: HTMLElement; ativar(): void };

/** dist/acessos/modulo.js (window.CicluzAcessos). */
type Acessos = {
  COR: string;
  COR_TEXTO: string;
  criarTela(o: { id: string; titulo: string; tela: string }): Tela;
  registrar(nome: string, abrir: () => unknown): void;
};

/** Item de uma escolha na linha; filhos: a lista em níveis. */
export type ItemDeEscolha = {
  id: string;
  nome: string;
  detalhe?: string;
  sigla?: string;
  html?: string;
  cor?: string;
  filhos?: ItemDeEscolha[];
};
export type OpcaoDeCartao = {
  id: string;
  titulo: string;
  detalhe?: string;
  icone?: string;
  html?: string;
  cor?: string;
  marcado?: boolean;
};
/** Opção de uma barra de escolha: [valor, texto, desenho próprio (opcional; dois desenhos = "ícone / ícone")]. */
export type OpcaoDaBarra = [valor: string, texto: string, desenho?: string | string[] | undefined];
/** Coluna de U.roletaDeColunas: os valores, os textos mostrados (opcional), o nome para o leitor de tela e o valor guardado. */
export type ColunaDaRoleta = {
  titulo: string;
  valores: string[];
  textos?: string[] | null | undefined;
  nome(v: string): string;
  pegar(): string;
  por(v: string): void;
};
/** Roleta de colunas (U.roletaDeColunas): o cabeçalho com os títulos, as rodas e a faixa do meio. */
export type RoletaDeColunas = { cabecalho: HTMLElement; rodas: HTMLElement; posicionar(): void; marcar(): void };
/** Roleta lateral (U.barraDeslizante): o escolhido fica no meio. */
export type BarraDeslizante = { barra: HTMLElement; levar(suave: boolean): void; definir(v: string): void };
/** Linha com chave de ligar e desligar (U.quadroSituacao). */
export type LinhaComChave = HTMLElement & { ativo: boolean };
type CampoComPainel = { caixa: HTMLElement; painel: HTMLElement; input: HTMLInputElement };
type CampoDeData = CampoComPainel & {
  valor(): string;
  definir(iso: string): void;
  /** Só os dias em que a regra é verdadeira valem; null libera todos. */
  limitar(regra: ((iso: string) => boolean) | null, motivo?: string): void;
};
type NoDaArvore = { id: string; nome: string; ativo: boolean; filhos?: NoDaArvore[] };

/** O que U.entrada põe no <input> (min aceita número, como o JavaScript antigo passava). */
export type AtributosDoCampo = Partial<Omit<HTMLInputElement, "min">> & { min?: number };

/** dist/compras/ui.js e dist/compras/campo-data.js (window.CicluzComprasUI). */
type ComprasUI = {
  ICONES: Record<string, string>;
  COR: string;
  el<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    classe?: string | null,
    texto?: string | null,
  ): HTMLElementTagNameMap[K];
  botao(texto: string, acao: () => void, classe?: string): HTMLButtonElement;
  entrada(tipo?: string, valor?: string, extra?: AtributosDoCampo): HTMLInputElement;
  seletor(opcoes: ([string, string] | string)[], valor?: string, vazioTexto?: string): HTMLSelectElement;
  /** Desenho de cada opção das barras de escolha (relógio, sol, semana, mesGrade…). */
  DESENHOS_OPCAO: Record<string, string>;
  /** Linha do cadastro com a barra de escolha: ícone e nome em cima, a barra de ponta a ponta embaixo. */
  campoEmBarra(
    rotulo: string,
    sel: HTMLSelectElement,
    curtos?: Record<string, string>,
    desenhos?: Record<string, string | undefined>,
  ): HTMLElement;
  svg(desenho: string): string;
  campo(rotulo: string, no: HTMLElement, dica?: string): HTMLElement;
  campoHora(o: { rotulo: string; valor?: string; aoFechar?: () => void }): CampoComPainel;
  campoData(o: { rotulo: string; valor: string }): CampoDeData;
  roletaNumero(o: { rotulo: string; titulo: string; min: number; max: number; valor: string }): {
    input: HTMLInputElement;
    painel: HTMLElement;
    definir(n: string): void;
  };
  roletaDeColunas(defs: ColunaDaRoleta[], o?: { aoMudar?: () => void; aoEnter?: () => void }): RoletaDeColunas;
  /** A roleta lateral (peça única de compras/ui.js); largura: a de cada item, em px. */
  barraDeslizante(
    itens: OpcaoDaBarra[],
    rotulo: string,
    inicial: string,
    aoTrocar: (v: string) => void,
    largura: number,
  ): BarraDeslizante;
  /** Barra de várias escolhas: .value é a lista dos marcados. */
  campoEmBarraDeVarios(
    rotulo: string,
    opcoes: [string, string][],
    marcados?: string[],
  ): HTMLElement & { value: string[] };
  /** Folha que sobe de baixo (data, hora, Repetir). */
  mostrarFolha(folha: HTMLElement, sim: boolean, aoFim?: () => void): void;
  alturaDaFolha(caixa: HTMLElement, doZero?: boolean): void;
  cabecalhoFolha(
    titulo: string,
    o: {
      aoFechar: () => void;
      aoConfirmar?: () => void;
      extra?: HTMLElement | null;
      rodape?: HTMLElement | null;
      icone?: HTMLElement | null;
      centro?: HTMLElement | null;
    },
  ): HTMLElement;
  botaoDaFolha(classe: string, titulo: string, desenho: string, acao: () => void): HTMLButtonElement;
  /** A peça única do Identificador (dist/compras/identificador.js). */
  identificador(o: { repintar?: () => void }): HTMLElement;
  escolhaNaLinha(o: {
    rotulo: string;
    itens: () => ItemDeEscolha[];
    valor?: string | string[];
    textoVazio?: string;
    vazio?: string;
    rotuloBusca?: string;
    varios?: boolean;
  }): HTMLElement;
  cartoesEscolha(o: { rotulo: string; multiplo: boolean; desmarcavel: boolean; opcoes: OpcaoDeCartao[] }): HTMLElement;
  quadroSituacao(
    titulo: string,
    ativo: boolean,
    o?: { dica?: string; textos?: [string, string]; aoMudar?: (ligado: boolean) => void },
  ): LinhaComChave;
  mensagemEnvio(padrao: string): { campos: [HTMLElement, ...HTMLElement[]] };
  mascaraPercentual(input: HTMLInputElement): void;
  corOrigem(chave: string, padrao: string): string;
  iconeDoCampo(rotulo: string): string;
  iconarLinhas(raiz: HTMLElement): void;
  sinalizarObrigatorios(raiz: HTMLElement): number;
  botaoTitulo(titulo: string, rotuloAcao: string, acao: () => void, desenho?: string): HTMLButtonElement;
  botaoEditarBloco(titulo: string, acao: () => void): HTMLButtonElement;
  botaoSalvarECriar(dlg: HTMLDialogElement, form: HTMLFormElement): void;
  listaDaRevisao(linhas: [string, string][]): HTMLElement;
  quadroComEditar(quadro: HTMLElement, titulo: string, acao: () => void): HTMLElement;
  topoDoCartao(form: HTMLFormElement): void;
  subirAoTopo(no: HTMLElement, form: HTMLFormElement): void;
  nota(texto: string): HTMLElement;
  avisar(texto: string): void;
  confirmar(
    titulo: string,
    texto: string,
    rotulo: string,
    acao: () => void,
    cores: { cor: string; corTexto: string },
  ): void;
  /** montar desenha o corpo; salvar devolve o erro (a janela fica aberta) ou nada (fecha). */
  dialogo(o: {
    titulo: string;
    subtitulo: string;
    largo: boolean;
    padrao: boolean;
    classe: string;
    cor: string;
    corTexto: string;
    rotuloSalvar: string;
    montar(form: HTMLFormElement, d: HTMLDialogElement): object;
    salvar(): string | void;
  }): HTMLDialogElement;
  seletorArvore(o: {
    titulo: string;
    sigla: string;
    nos: () => NoDaArvore[];
    marcados: Set<string>;
    aoConfirmar: () => void;
  }): void;
};

/** As peças "linha por linha" de dist/transferencias/pecas.js (CicluzTransferencias.pecas). */
export type PecasDaTransferencia = {
  linha(rotulo: string, ...controles: HTMLElement[]): HTMLElement;
  linhaDe(rotulo: string, controle: HTMLElement): HTMLElement;
  quadro(...linhas: HTMLElement[]): HTMLElement;
  secao(titulo: string, ...filhos: HTMLElement[]): HTMLElement;
  chave(titulo: string, ligada: boolean, textos: [string, string], aoMudar: () => void): HTMLElement;
  linhaQueAbre(rotulo: string, aoToque: () => void): { no: HTMLElement; resumo: HTMLElement };
  abreAoTocarNaLinha(linha: HTMLElement, input: HTMLInputElement, painel: HTMLElement): HTMLElement;
  opcaoAceite(titulo: string): { no: HTMLElement };
  campoDeData(rotulo: string, valor?: string): CampoDeData;
  ICONE: { foto: string; lixeira: string };
};
/** Escolha curta em barra (padrao.barra): .value é o escolhido ('' = nenhum). */
export type BarraDeEscolha = { no: HTMLElement; value: string };
/** As peças do padrão de referência (CicluzTransferencias.padrao): quadro = fieldset, linha = .compras-campo. */
export type PadraoDoFormulario = {
  quadro(titulo: string, ...linhas: HTMLElement[]): HTMLElement;
  repor(quadro: HTMLElement, ...linhas: HTMLElement[]): void;
  campo(rotulo: string, controle: HTMLElement): HTMLElement;
  linha(rotulo: string, ...controles: HTMLElement[]): HTMLElement;
  leitura(rotulo: string, texto: string): HTMLElement & { valor: HTMLElement };
  data(rotulo: string, valor?: string): CampoDeData & { no: HTMLElement };
  hora(rotulo: string): CampoComPainel & { no: HTMLElement };
  chave(titulo: string, ligada: boolean, textos: [string, string], aoMudar?: (ligado: boolean) => void): LinhaComChave;
  barra(
    rotulo: string,
    opcoes: OpcaoDaBarra[],
    valor?: string,
    aoMudar?: ((valor: string) => void) | null,
    vazioTexto?: string,
    comValor?: boolean,
  ): BarraDeEscolha;
  lacre(
    nome: string,
    guarda: { com: boolean; numero: string },
    aoChavear: (com: boolean) => void,
  ): HTMLElement & { pintar(): void; campo: HTMLInputElement };
  retornos(titulo: string, lista: { com: boolean; numero: string }[], repintar: () => void): HTMLElement;
  linhaAdicionar(
    rotulo: string,
    textoBotao: string,
    aoAdicionar: () => void,
    aoAlternar: () => void,
  ): HTMLElement & {
    botao: HTMLButtonElement;
    contar(n: number, aberto: boolean, singular: string, plural: string): void;
  };
  linhaDeAcao(
    rotulo: string,
    desenho: string,
    nomeDaAcao: string,
    acao: () => void,
  ): { no: HTMLElement; botao: HTMLButtonElement };
  seloDoMenu(linha: HTMLElement, sinal: "mais" | "menos" | "mais_menos", cor: string): HTMLElement;
  /** A setinha no canto que faz sair Editar (quando há aoEditar) e Excluir. */
  acoesPelaSeta(nome: string, o: { aoExcluir: () => void; aoEditar?: (() => void) | undefined }): HTMLElement;
  itensDeContas?(nomes: string[]): ItemDeEscolha[];
};
/** dist/transferencias/pecas.js (window.CicluzTransferencias). */
export type Transferencias = {
  pecas: PecasDaTransferencia;
  padrao: PadraoDoFormulario;
  calculadora(rotulo: string): { no: HTMLElement };
  quadroAnexar(): { no: HTMLElement };
  subirAoAbrir?(form: HTMLFormElement): void;
};

type Mascara = (texto: string) => string;
type GrupoDeDespesa = {
  id: string;
  nome: string;
  ativo: boolean;
  subgrupos?: { id: string; nome: string; ativo: boolean }[];
};
type JanelaDoSite = {
  CicluzAcessos?: Acessos;
  CicluzComprasUI?: ComprasUI;
  CicluzTransferencias?: Transferencias;
  CicluzFieldRules?: { cpfMask?: Mascara; cnpjMask?: Mascara; moneyMask?: Mascara };
  CicluzConsultas?: { cepMask?: Mascara; UFS?: ([string, string] | string)[] };
  CicluzComprasCadastros?: { mascaraTelefone?: Mascara };
  CicluzPhoneBR?: { mask: Mascara };
  CicluzBakeryIcons?: { path: string; label?: string }[];
  CicluzUniformTypes?: { NOMES_PECA: [string, string][]; ICONES_PECA: Record<string, string> };
  CicluzHierarquia?: { filtrarContas?(nomes: string[], lado: string): string[] };
  CicluzProducaoDados?: { gruposDespesa?(): GrupoDeDespesa[] };
  CicluzCaixaDados?: {
    gruposDeVendas?(): { id: string; nome: string; subgrupos: { id: string; nome: string }[] }[];
  };
  CicluzComprasDados?: { gruposMercadoria?(): GrupoDeDespesa[]; gruposRetirada?(): GrupoDeDespesa[] };
  /** dist/lancamentos/itens-da-nota.js: a peça dos itens da Lançar Mercadoria (só o que o Modelo usa). */
  CicluzItensDaNota?: {
    calcular(estado: EstadoDosItens): {
      descontoGeralCentavos: number;
      totalItensCentavos: number;
      itens: { valorTotalCentavos: number }[];
    };
    reais(centavos: number): string;
    criar(ctx: {
      estado: EstadoDosItens;
      P: PadraoDoFormulario;
      ICONE: PecasDaTransferencia["ICONE"];
      repintar: () => void;
      recalcular: () => void;
      previa: () => PreviaDosItens;
      totaisLinha: HTMLInputElement[];
      itensBox: HTMLElement;
      avisoSoma: HTMLElement;
      cadastros: { grupos: unknown[] };
      comAtual: <L>(lista: L) => L;
      redesenhar: () => void;
      textos: { itens: string; totalNota: string; vazio: string };
    }): BlocoDosItens;
  };
  CicluzStepper?: {
    create(o: {
      layout: string;
      steps: { label: string }[];
      current: number;
      label: string;
      onSelect: (i: number) => void;
      vigiar: HTMLElement;
    }): { el: HTMLElement; set(i: number): void };
  };
  /** Publicados por este pacote, com os nomes de sempre. */
  CicluzDesignSystem?: { TOPICOS: Topico[] };
  CicluzDsModelos?: { modeloFinanceiro(): unknown; modeloPreenchimento(): unknown };
  CicluzDesignCheck?: {
    conferir: typeof conferir;
    conferirTudo: typeof conferirTudo;
    raizAtual: typeof raizAtual;
    painel(): HTMLElement;
    REGRAS: string[];
    ROTEIRO: string[];
  };
};
/** O site, lido na hora do uso. */
export const janela = () => window as unknown as JanelaDoSite;

// Lidos uma vez, ao carregar o pacote, como o site antigo fazia. Sem eles (página que não carrega o Compras ou os Acessos),
// base/design-system.ts não liga os tópicos nem os modelos, então nada daqui chega a ser chamado.
export const A = janela().CicluzAcessos as Acessos;
export const U = janela().CicluzComprasUI as ComprasUI;
export const { el, entrada, seletor, botao } = (U || {}) as ComprasUI;
