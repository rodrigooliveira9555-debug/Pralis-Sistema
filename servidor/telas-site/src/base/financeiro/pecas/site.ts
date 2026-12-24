// O que as peças de formulário usam do site: as funções de dist/compras/ui.js (CicluzComprasUI), carregado antes. As peças só são ligadas
// quando ele existe (pecas/index.ts).

export type Tocavel = HTMLElement & { _aoTocar?: () => void };
export type Chips = HTMLElement & { atualizar(valor: string): void };
export type CampoComPainel = {
  input: HTMLInputElement;
  caixa: HTMLElement;
  painel: HTMLElement;
  valor(): string;
  definir(valor: string): void;
  no: Tocavel;
};
type Opcao = readonly [valor: string, texto: string];
export type OpcoesDaChave = { textos?: string[]; aoMudar?: (ligado: boolean) => void; dica?: string };
type UI = {
  el<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    classe?: string | null,
    texto?: string | null,
  ): HTMLElementTagNameMap[K];
  svg(desenho: string): string;
  botao(texto: string, acao: () => void, classe?: string): HTMLButtonElement;
  campo(rotulo: string, no: HTMLElement, dica?: string): HTMLElement;
  entrada(tipo: string, valor: string, extra?: Partial<HTMLInputElement>): HTMLInputElement;
  seletor(opcoes: readonly Opcao[], valor: string): HTMLSelectElement;
  chips(opcoes: readonly Opcao[], valor: string, aoMudar: (valor: string) => void): Chips;
  campoData(o: { rotulo: string; valor: string }): CampoComPainel;
  campoHora(o: { rotulo: string; valor: string }): CampoComPainel;
  /** curtos: o texto curto de cada opção; desenhos: o desenho próprio de cada opção (pelo valor). */
  campoEmBarra(
    rotulo: string,
    sel: HTMLSelectElement,
    curtos?: Record<string, string>,
    desenhos?: Record<string, string>,
  ): HTMLElement;
  quadroSituacao(titulo: string, ligada: boolean, o: OpcoesDaChave): HTMLElement;
  iconarLinhas(raiz: HTMLElement): void;
  roletaNumero(o: { rotulo: string; titulo: string; min: number; max: number; valor: string }): {
    input: HTMLInputElement;
    painel: HTMLElement;
    valor(): number;
    definir(n: number): void;
  };
  flutuante(ancora: HTMLElement, painel: HTMLElement): (abrir: boolean) => void;
  botaoRemover(rotulo: string, acao: () => void): HTMLButtonElement;
  avisar(texto: string): void;
};
type Gravador = {
  suporta: boolean;
  gravando(): boolean;
  iniciar(): Promise<void>;
  parar(): Promise<{ blob: Blob; segundos: number } | null>;
  segundos(): number;
};
type Fixar = HTMLElement & { pintar(): void };
export type Site = {
  CicluzComprasUI?: UI;
  CicluzStepper?: { botaoFixar?(no: HTMLElement): Fixar };
  CicluzAudioNota?: {
    gravador?(): Gravador;
  };
};
export type { Gravador };
export const site = () => window as unknown as Site;
/** As funções de dist/compras/ui.js, lidas na hora do uso. */
export const ui = () => site().CicluzComprasUI!;
export const el: UI["el"] = (tag, classe, texto) => ui().el(tag, classe, texto);

/** Um nó só de enfeite (o leitor de tela pula), com o desenho dentro. */
export function enfeite(classe: string, html: string) {
  const s = el("span", classe);
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = html;
  return s;
}
/** Botão com desenho e nome para o leitor de tela (também na dica). */
export function botaoIcone(classe: string, nome: string, desenho: string, acao?: () => void) {
  const b = el("button", classe);
  b.type = "button";
  b.title = nome;
  b.setAttribute("aria-label", nome);
  b.innerHTML = ui().svg(desenho);
  if (acao) b.onclick = acao;
  return b;
}
