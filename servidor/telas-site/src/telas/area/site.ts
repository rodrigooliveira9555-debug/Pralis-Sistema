// O que a DES - Área / Setor usa do site. A árvore e a janela de cadastro do lugar continuam em dist/location-tree.js
// (CicluzLocationTree), porque Compras, Organograma, Uniformes, Lotação e Hierarquia leem a mesma árvore e abrem a mesma janela.

/** Área, setor ou subsetor como gravado em cicluz-location-tree-v1. */
export type Lugar = {
  id: string;
  name: string;
  sigla?: string;
  identityMode?: string;
  icon?: number | string;
  color?: string;
  inactive?: boolean;
  children: Lugar[];
};

export type ArvoreDoSite = {
  NIVEIS: string[];
  CORES: string[];
  /** A árvore viva (o mesmo array que a janela de cadastro altera). */
  arvore(): Lugar[];
  /** Histórico das transferências (exclusões com destino), vivo. */
  transferencias(): unknown[];
  gravar(): boolean;
  restaurar(arvore: Lugar[], transferencias: unknown[]): void;
  editarLugar(o: { id?: string; paiId?: string; aoSalvar?: (id: string) => void }): void;
  iniciais(lugar: Lugar): string;
  tinta(cor: string): string;
  iconeDe(icone: unknown): string;
  contagem(lugar: Lugar): string;
};

type Preservacao = {
  history(registros: unknown[]): void;
  choose(o: {
    name: string;
    candidates: { label: string; node: Lugar }[];
    onCommit(destino: { node: Lugar }): boolean;
  }): void;
  record(origem: Lugar, destino: Lugar, o: { level: number }): unknown;
};

// Funções de base/financeiro/componentes.ts e do dist/index.html, lidas como nomes globais, como no JS antigo.
declare const setSectorBack: ((voltar: () => void) => void) | undefined;
declare const createFinancialActions:
  | ((o: { label: string; container: Element; onEdit(): void; onDelete(): void }) => {
      arrow: HTMLButtonElement;
      actions: HTMLElement;
    })
  | undefined;
declare const enableContinuousReorder:
  ((alca: HTMLElement, o: { item: HTMLElement; items(): HTMLElement[]; onCommit(): void }) => void) | undefined;
declare const createAlphabetizeButton: ((ordenar: () => void) => HTMLButtonElement) | undefined;
declare const mountAlphabetizeButton: ((view: HTMLElement, botao: HTMLButtonElement) => void) | undefined;
declare const CicluzPreservation: Preservacao | undefined;

/** As peças da tela; sem alguma delas a tela não abre (como o antigo, que quebrava). */
export function pecasDaArea() {
  const L = (window as Window & { CicluzLocationTree?: ArvoreDoSite }).CicluzLocationTree;
  if (
    !L?.arvore ||
    typeof setSectorBack !== "function" ||
    typeof createFinancialActions !== "function" ||
    typeof enableContinuousReorder !== "function" ||
    typeof createAlphabetizeButton !== "function" ||
    typeof mountAlphabetizeButton !== "function" ||
    typeof CicluzPreservation !== "object" ||
    !CicluzPreservation
  )
    return null;
  return {
    L,
    setSectorBack,
    createFinancialActions,
    enableContinuousReorder,
    createAlphabetizeButton,
    mountAlphabetizeButton,
    preservacao: CicluzPreservation,
  };
}
export type PecasDaArea = NonNullable<ReturnType<typeof pecasDaArea>>;
