// A fronteira de VND - Clientes com o JavaScript do site: só o que está tipado aqui é usado pela tela (dist/compras/ui.js, dominio.js,
// dados.js, cadastros.js, contratos.js, convite-link.js, consultas-publicas.js, acessos/empresa.js, stepper.js, financial-components.js
// e o script do dist/index.html). Os scripts do site carregam depois do bundle: tudo é lido na hora do uso.

/** Uma linha com chave (U.quadroSituacao): o nó e o estado. */
export type QuadroSituacao = HTMLElement & { ativo: boolean };
/** Dia e mês do aniversário (CicluzComprasCadastros.seletoresAniversario): a linha pronta, o campo e o valor "MM-DD". */
export type Aniversario = { no: HTMLElement; input: HTMLInputElement; valor(): string };
/** O responsável (assinante ou o próprio cliente PF) que o bloco de Dados da Empresa edita no lugar. */
export type Responsavel = Record<string, unknown> & {
  nome?: string;
  whatsapp?: string;
  email?: string;
  endereco?: Record<string, string>;
};
/** A etapa Contrato em blocos (CicluzContratos.etapaContrato), a mesma do fornecedor. */
export type EtapaContrato = {
  nos: HTMLElement[];
  ler(): Record<string, unknown>;
  pintar(): void;
  datas(): HTMLInputElement[];
};
export type Barra = { el: HTMLElement; update(passos: { label: string }[], atual: number): void };
type Consulta = {
  erro?: "nao-encontrado" | "indisponivel";
  motivo?: string;
  dados?: Record<string, string> & { endereco?: Record<string, string> };
};

export type UI = {
  ICONES: Record<string, string>;
  svg(path: string): string;
  dobrar(s: unknown): string;
  criarTela(o: {
    id: string;
    titulo: string;
    caminho: string;
    icone: string;
    voltar(): void;
    cor: string;
    corTexto: string;
  }): {
    view: HTMLElement;
    head: HTMLElement;
    body: HTMLElement;
    ativar(): void;
  };
  atalho(tela: object, rotulo: string, path: string, acao: () => void, o?: { criar?: boolean }): HTMLButtonElement;
  topoDoCartao(janela: HTMLElement): void;
  buscaRodape(tela: object, rotulo: string, aoBuscar: (v: string) => void): HTMLElement;
  arrastarParaRolar(caixa: HTMLElement): void;
  secaoComFaixa(sec: HTMLElement): HTMLElement;
  cabecalhoColunas(
    grade: string,
    colunas: { chave: string; rotulo: string; ocultavel?: boolean }[],
    o: { lista: HTMLElement; preferencia: string },
  ): HTMLElement & { botaoGeral?: HTMLElement };
  infoDaLista(sec: HTMLElement, texto: string, chave: string): HTMLElement;
  umOuDoisToques(um: () => void, dois: () => void): () => void;
  dialogo<C>(o: {
    titulo: string;
    cor: string;
    corTexto: string;
    largo?: boolean;
    classe?: string;
    rotuloSalvar?: string;
    montar(form: HTMLFormElement, d: HTMLDialogElement): C;
    salvar?(ctx: C): string | null | undefined | void | Promise<string | null | undefined | void>;
    aoFechar?(): void;
  }): HTMLDialogElement;
  confirmar(
    titulo: string,
    texto: string,
    rotulo: string,
    acao: () => unknown,
    o: { cor: string; corTexto: string },
  ): void;
  avisar(texto: string): void;
  seletor(
    opcoes: readonly (readonly [string, string])[] | readonly string[],
    valor: string,
    vazio?: string,
  ): HTMLSelectElement;
  campo(rotulo: string, no: HTMLElement): HTMLLabelElement;
  rotuloNoCampo(raiz: HTMLElement): () => void;
  quadroSituacao(
    titulo: string,
    ativo: boolean,
    o?: { dica?: string; textos?: [string, string]; aoMudar?: (ligado: boolean) => void },
  ): QuadroSituacao;
  sinalizarObrigatorios(raiz: HTMLElement): number;
  subirAoTopo(no: HTMLElement, form: HTMLElement): void;
};
export type Dominio = {
  moeda(v: number): string;
  aniversarioTexto(v: unknown): string;
  digitos(v: unknown): string;
};
export type DadosCompras = {
  dados: { clientes?: unknown };
  transacao(fn: (d: { clientes?: unknown }) => void): boolean;
  agoraIso(): string;
  novoId(prefixo: string): string;
};
export type Empresa = {
  CARGOS_EMPRESA: [string, string][];
  ESTADOS_CIVIS: [string, string][];
  responsaveisDe(x: { responsaveis: Record<string, unknown>[] }): Responsavel[];
  blocoResponsavel(r: Responsavel, o: Record<string, unknown>): HTMLElement;
  lerResponsavel(
    r: Responsavel,
  ): Record<string, unknown> & { cargo?: string; endereco?: Record<string, string>; nascimento?: string };
};
export type Contratos = {
  etapaContrato(o: {
    contrato: Record<string, unknown>;
    papel: "cliente";
    lerRegistro(): Record<string, unknown>;
    cores(): { cor: string; corTexto: string };
    mensal(): boolean;
    temExterno(): boolean;
  }): EtapaContrato;
  partesDoContrato(c: object, papel: "cliente"): { contratado: { nome?: string } };
  enderecoTexto(e: unknown): string;
};
export type Stepper = {
  create(o: {
    layout: "anel";
    steps: { label: string }[];
    current: number;
    label: string;
    podeIr(i: number): boolean;
    vigiar: HTMLElement;
    onSelect(i: number): void;
  }): Barra;
  botaoFixar?(sec: HTMLElement): HTMLElement & { pintar(): void };
};
export type ConviteLink = {
  botao(o: {
    emFolhas: boolean;
    rotuloModelo: string;
    modelos: { id: string; titulo: string }[];
    visualizar(id: string): void;
  }): HTMLElement;
  sairModoExterno(): void;
  confirmarRecebimento(cores: { cor: string; corTexto: string }): void;
};
export type Consultas = {
  UFS: readonly string[];
  cepMask(v: string): string;
  cep(n: string): Promise<Consulta>;
  cnpj(n: string): Promise<Consulta>;
};
export type RegrasDeCampo = {
  cpfMask(v: string): string;
  cnpjMask(v: string): string;
  cpfValid(v: string): boolean;
  cnpjValid(v: string): boolean;
};
type Acoes = (o: { label: string; container: HTMLElement; onEdit(): void; onDelete(): void }) => {
  arrow: HTMLButtonElement;
  actions: HTMLElement;
};

type Janela = Window & {
  CicluzComprasUI?: UI;
  CicluzComprasDominio?: Dominio;
  CicluzComprasDados?: DadosCompras;
  CicluzComprasCadastros?: {
    seletoresAniversario(v: string, o: { rotulo: string }): Aniversario;
    mascaraTelefone(v: string): string;
  };
  CicluzEmpresa?: Empresa;
  CicluzContratos?: Contratos;
  CicluzStepper?: Stepper;
  CicluzConviteLink?: ConviteLink;
  CicluzConsultas?: Consultas;
  CicluzFieldRules?: RegrasDeCampo;
  CicluzDateFields?: { display(iso: string): string };
  createFinancialActions?: Acoes;
};
export const w = () => window as Janela;

// Constantes do script do dist/index.html (escopo global, fora do window): a cor do menu, as seções e o voltar.
declare const menuColor: string[] | undefined;
declare const sections: [string, ...unknown[]][] | undefined;
declare const menuBack: ((secao: number, nome: string) => () => void) | undefined;
export const cor = () => (typeof menuColor !== "undefined" && menuColor[0]) || "#eab308";
/** Cor da seção Entradas (a do menu, índice 0) e o texto escuro correspondente. */
export const cores = () => ({ cor: cor(), corTexto: "#785600" });
export const nomeDeEntradas = () =>
  typeof sections !== "undefined" && sections[0] ? String(sections[0][0]) : "Entradas · Vendas";
export const voltarAosCadastros = () => {
  if (typeof menuBack !== "undefined") menuBack(0, "Cadastros Geral")();
};
