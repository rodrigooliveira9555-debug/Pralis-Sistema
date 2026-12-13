import { site } from "../../site/globais.ts";
import type { No } from "./regras.ts";

// O que as telas dos grupos (VND, DES, MER, RET, Tipos de Venda, Bandeiras, Operadoras e Computadores) usam do site. Antes em
// dist/groups.js e dist/financeiro/operadoras-etapas.js, que liam estes nomes globais direto; aqui eles ficam tipados num lugar só.
// As peças prontas (a escolha que abre na linha, o campo de data, as Associações, Excluir/Adicionar da lista, a janela de marcar
// subgrupos, a barra de etapas, a janela de transferir ao excluir) continuam do site: são as mesmas de todas as telas.

/** Um item da escolha que abre na linha (CicluzComprasUI.escolhaNaLinha). */
export type ItemDeEscolha = {
  id: string;
  nome: string;
  detalhe?: string;
  sigla?: string;
  html?: string;
  cor?: string;
  filhos?: ItemDeEscolha[];
};
/** O nó da escolha que abre na linha: .value lê e escreve (o id, ou a lista de ids com varios), "change" avisa. */
export type Escolha = HTMLElement & {
  value: string & string[];
  reportValidity(): boolean;
  focus(): void;
};
type OpcoesDaEscolha = {
  rotulo: string;
  itens: () => ItemDeEscolha[];
  valor?: string | string[];
  textoVazio?: string;
  vazio?: string;
  rotuloBusca?: string;
  modelo?: string;
  obrigatorio?: boolean;
  varios?: boolean;
};
export type CampoData = { caixa: HTMLElement; painel: HTMLElement; input: HTMLInputElement; valor(): string };
type LinhaDeAssociacao = { no: HTMLElement; cor: string; sigla: string; nome: string; obrigatorio?: boolean };
export type AcoesDaLista = {
  vazio: HTMLElement;
  pintar(): void;
  item(o: { aoExcluir: () => void; podeExcluir?: boolean }): HTMLElement;
};
/** As peças de dist/compras/ui.js que estas telas usam. */
export type UX = {
  escolhaNaLinha(o: OpcoesDaEscolha): Escolha;
  campoData(o: { valor: string; rotulo: string }): CampoData;
  blocoAssociacoes(...linhas: LinhaDeAssociacao[]): { titulo: HTMLElement; quadro: HTMLElement };
  acoesDaLista(o: { adicionar?: string; excluir?: string; aoAdicionar?: () => void }): AcoesDaLista;
  notaNaLinha(linha: HTMLElement, ...notas: HTMLElement[]): HTMLElement;
  chipsDoSelect(select: HTMLSelectElement): HTMLElement;
  iconarLinhas(raiz: HTMLElement): void;
  /** O desenho (paths do svg) do ícone de uma linha pelo nome do campo. */
  iconeDoCampo(rotulo: string): string;
  /** Liga o nome dentro do quadro no formulário (padrao-cadastro) e devolve pintar(). */
  rotuloNoCampo(raiz: HTMLElement): () => void;
  /** Cabeçalho do padrão de referência na janela do formulário ou da lista (liga .padrao-piloto). */
  topoDoCartao(no: HTMLElement): void;
  /** Cartão claro grudado no topo da lista (secao-faixa), com a reserva de rolagem. */
  secaoComFaixa(sec: HTMLElement): HTMLElement;
  seletorDeItens(o: {
    titulo: string;
    rotuloBusca: string;
    itens: { id: string; rotulo: string; busca: string; travado: boolean; dica: string }[];
    marcados: Set<string>;
    limite: number;
    cor: string;
    corTexto?: string | undefined;
    aoConfirmar: (escolha: Set<string>) => void;
  }): void;
  botaoAdicionarItem(rotulo: string, acao: () => void): HTMLButtonElement;
  botaoTitulo(titulo: string, rotuloAcao: string, acao: () => void): HTMLButtonElement;
  avisar?(texto: string): void;
};
/** As peças das telas de Transferências (dist/transferencias/transferencias.js) que montam a linha de data. */
type PecasTransferencia = {
  linha(rotulo: string, ...controles: HTMLElement[]): HTMLElement;
  abreAoTocarNaLinha(linha: HTMLElement, input: HTMLInputElement, painel: HTMLElement): HTMLElement;
};
/** Um horário de VND - Horário de Funcionamento, só o que a escolha do subgrupo lê. */
type HorarioDoSubgrupo = {
  id: string;
  nome: string;
  ativo?: boolean;
  faixas?: { dias: string[]; abre: string; fecha: string }[];
  identidade?: unknown;
};
type Preservacao = {
  history(registros: unknown[]): void;
  choose(o: {
    name: string;
    candidates: { label: string; node: No }[];
    onCommit(destino: { node: No }): boolean;
  }): void;
  record(origem: No, destino: No, o: { module: string; parentId: string | null }): unknown;
};
type Stepper = {
  create(o: {
    steps: { label: string }[];
    current: number;
    layout: string;
    label: string;
    onSelect: (i: number) => void;
  }): { el: HTMLElement; set(i: number): void };
  /** O Fixo / Solto do cabeçalho (stepper.js). */
  botaoFixar?(dentro: HTMLElement): HTMLElement & { pintar(): void };
};

// Nomes globais do script do dist/index.html, de dist/financial-components.js, dist/payment-marks.js e dist/preserve-history.js.
declare const icons: Record<string, string> | undefined;
declare const moneyMark: ((i: number) => string) | undefined;
declare const getPaymentMark: ((tipo: string, nome: unknown) => string | null) | undefined;
declare const paymentMarks: Record<string, string> | undefined;
declare const paymentOperatorPrefixes: Record<string, string> | undefined;
declare const formatFinancialName: ((v: unknown) => string) | undefined;
declare const tiOrigem: Record<string, number> | undefined;
declare const menuCrumb: ((nivel: number, grupo: string, titulo?: string) => string) | undefined;
declare const menuBack: ((nivel: number, grupo: string) => () => void) | undefined;
declare const setViewOriginColor: ((view: HTMLElement, cor: string) => void) | undefined;
declare const setSectorBack: ((voltar: () => void) => void) | undefined;
declare const createFinancialActions:
  | ((o: { label: string; container: Element; onEdit(): void; onDelete(): void }) => {
      arrow: HTMLButtonElement;
      actions: HTMLElement;
    })
  | undefined;
declare const enableContinuousReorder:
  ((alca: HTMLElement, o: { item: () => Element | null; items(): Element[]; onCommit(): void }) => void) | undefined;
declare const CicluzPreservation: Preservacao | undefined;
declare const accountDetails: Record<string, { status?: string } | undefined> | undefined;
declare const contasAtivas: ((manter: string | undefined) => string[]) | undefined;
declare const telaIcone: Record<string, unknown> | undefined;
declare const iconeP: ((x: unknown) => () => string) | undefined;
declare const showTiGroup: ((chave: string, titulo: string, icone: string) => void) | undefined;
declare const openSection: ((...args: unknown[]) => unknown) | undefined;

/** As peças sem as quais as telas dos grupos não abrem (o groups.js antigo quebrava ao carregar sem elas). */
export function pecasDosGrupos() {
  const w = site() as unknown as Record<string, unknown>;
  if (
    typeof icons !== "object" ||
    typeof moneyMark !== "function" ||
    typeof getPaymentMark !== "function" ||
    typeof formatFinancialName !== "function" ||
    typeof tiOrigem !== "object" ||
    typeof menuCrumb !== "function" ||
    typeof menuBack !== "function" ||
    typeof setViewOriginColor !== "function" ||
    typeof setSectorBack !== "function" ||
    typeof createFinancialActions !== "function" ||
    typeof enableContinuousReorder !== "function" ||
    typeof CicluzPreservation !== "object" ||
    typeof showTiGroup !== "function" ||
    typeof openSection !== "function"
  )
    return null;
  return {
    icons: icons!,
    moneyMark: moneyMark!,
    getPaymentMark: getPaymentMark!,
    paymentMarks: (typeof paymentMarks === "object" && paymentMarks) || {},
    paymentOperatorPrefixes: (typeof paymentOperatorPrefixes === "object" && paymentOperatorPrefixes) || {},
    formatFinancialName: formatFinancialName!,
    tiOrigem: tiOrigem!,
    menuCrumb: menuCrumb!,
    menuBack: menuBack!,
    setViewOriginColor: setViewOriginColor!,
    setSectorBack: setSectorBack!,
    createFinancialActions: createFinancialActions!,
    enableContinuousReorder: enableContinuousReorder!,
    preservacao: CicluzPreservation!,
    showTiGroup: showTiGroup!,
    openSection: openSection!,
    /** A peça do Compras (lida na hora: o dist/compras/ui.js carrega depois deste bundle). */
    ux: () => w["CicluzComprasUI"] as UX | undefined,
    transferencias: () => (w["CicluzTransferencias"] as { pecas?: PecasTransferencia } | undefined)?.pecas,
    stepper: () => w["CicluzStepper"] as Stepper | undefined,
    moneyNumber: (t: string) =>
      (w["CicluzFieldRules"] as { moneyNumber(t: string): number } | undefined)!.moneyNumber(t),
    horarios: () =>
      w["CicluzHorarioFuncionamento"] as
        | {
            itens(): HorarioDoSubgrupo[];
            textoDaFaixa(f: { dias: string[]; abre: string; fecha: string }): string;
            selo(h: HorarioDoSubgrupo): string;
            novo?(aoSalvar: (h: HorarioDoSubgrupo | undefined) => void): void;
            cartoesDasFaixas?(h: HorarioDoSubgrupo): HTMLElement;
          }
        | undefined,
    patrimonio: () =>
      w["CicluzProducaoServico"] as
        | {
            bensParaEquipamento(atual: string | undefined): {
              id: string;
              nome: string;
              ativo?: boolean;
              tipo?: string;
              nomeMaquina?: string;
            }[];
            nomeDaMaquina(id: string): string;
            definirNomeMaquina(id: string, nome: string): { ok: boolean; erro?: string };
          }
        | undefined,
    patrimonioApi: () => w["CicluzPatrimonioApi"] as { atualizar(): Promise<unknown> } | undefined,
    vendasPdv: () =>
      w["CicluzVendasPdvDados"] as
        | {
            estado?: { opcoes?: { pdvs?: { nome?: unknown; ativo?: boolean }[] } };
            carregarOpcoes?(): Promise<unknown>;
          }
        | undefined,
    contasAtivas: (manter: string | undefined) => (typeof contasAtivas === "function" ? contasAtivas(manter) : []),
    statusDaConta: (n: string) => (typeof accountDetails === "object" ? accountDetails?.[n]?.status : undefined),
    /** A maquininha do menu (a mesma da lista de operadoras), para a operadora sem ícone próprio. */
    maquininha: () =>
      typeof telaIcone !== "undefined" && typeof iconeP === "function"
        ? '<svg viewBox="0 0 24 24">' + iconeP(telaIcone["maquininha"])() + "</svg>"
        : undefined,
  };
}
export type PecasDosGrupos = NonNullable<ReturnType<typeof pecasDosGrupos>>;
