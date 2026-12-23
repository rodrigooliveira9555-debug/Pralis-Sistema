// As peças de tela do site (dist/compras/ui.js) que a base do Compras usa.
import { site } from "./site.ts";

export type Filho = Node | string | null | undefined;
type Coluna = {
  titulo: string;
  valores: string[];
  textos?: string[];
  nome(v: string): string;
  pegar(): string;
  por(v: string): void;
  aoTocar?(): boolean;
};
type OpcoesDoDialogo = {
  titulo: string;
  cor?: string;
  corTexto?: string;
  aoFechar?(): void;
  montar(form: HTMLElement): void;
};
export type Escolha = HTMLElement & { value: string };
type UI = {
  el<K extends keyof HTMLElementTagNameMap>(tag: K, classe?: string | null, texto?: string): HTMLElementTagNameMap[K];
  botao(texto: string, acao: () => void, classe?: string): HTMLButtonElement;
  campo(rotulo: string, no: HTMLElement, dica?: string): HTMLElement;
  entrada(tipo: string, valor: string, extra?: object): HTMLInputElement;
  seletor(
    opcoes: readonly (readonly [string, string])[] | readonly string[],
    valor: string,
    vazio?: string,
  ): HTMLSelectElement;
  escolhaNaLinha(o: {
    rotulo: string;
    valor: string;
    textoVazio: string;
    rotuloBusca: string;
    vazio: string;
    itens(): { id: string; nome: string; html?: string }[];
  }): Escolha;
  quadroSituacao(
    titulo: string,
    ativo: boolean,
    o: { textos: [string, string]; dica: string; aoMudar(sim: boolean): void },
  ): HTMLElement & { ativo: boolean };
  iconarLinhas(raiz: HTMLElement): void;
  avisoNoCampo(campo: HTMLElement, texto: string): void;
  roletaDeColunas(
    colunas: Coluna[],
    o: { aoMudar(): void; aoEnter(): void },
  ): { cabecalho: HTMLElement; rodas: HTMLElement; marcar(): void; posicionar(): void };
  modoData(): string;
  botoesModoData(aoTrocar: () => void): HTMLElement;
  flutuante(
    ancora: HTMLElement,
    painel: HTMLElement,
    o: { cabecalhoExtra: HTMLElement; aoAbrir(): void },
  ): (sim: boolean) => void;
  digitarNoPainel(
    input: HTMLInputElement,
    o: { rotulo: string; placeholder: string; maxLength: number; completo(): boolean; aoEnter(): void },
  ): { no: HTMLElement; sincronizar(): void; focar(): void };
  PAUSA_DO_CHECK?: number;
  ICONES: Record<string, string>;
  svg(desenho: string | undefined): string;
  dialogo(o: OpcoesDoDialogo): HTMLDialogElement;
  campoEmBarra(rotulo: string, sel: HTMLSelectElement): HTMLElement;
  prazoResposta(): { campos: HTMLElement[]; frase(): string };
  mensagemEnvio(): { campos: HTMLElement[]; texto(): string; audio(): File | null };
  botaoEnviar(o: {
    dica: string;
    campos: HTMLElement[];
    depois: HTMLElement[];
    emFolhas: boolean;
    aoCanal(canal: string): void;
  }): HTMLElement;
  compartilharComAudio(texto: string, audio: File, abrirCanal: () => void): Promise<string>;
  abrirFora(url: string): void;
  abrirTelaNova(caminho: string): void;
  campoData?: unknown;
};
export const ui = () => site()["CicluzComprasUI"] as UI;
