/*
 * Fronteira das peças do DP em TypeScript (src/pontes, 22/12/2026): o que elas leem do window, publicado pelo site em JavaScript
 * (dist/compras/ui.js, dist/transferencias/transferencias.js, dist/uniforms.js, dist/occurrence-matrix.js, dist/people.js), pelas
 * cópias geradas das regras (dist/dp/*-regras.js, cujo global é o módulo inteiro de servidor/shared/src/dp) e pelas outras peças.
 * Só tipos: nada daqui vai para os arquivos gerados (node servidor/scripts/gerar-pecas-dp.mjs).
 * Não confundir com src/site/globais.ts, a fronteira das telas em React.
 */
import type * as RegrasOcorrencias from "@cicluz/shared/dp/ocorrencias-regras.ts";
import type * as RegrasCatalogo from "@cicluz/shared/dp/ocorrencias-catalogo.ts";
import type * as RegrasParametros from "@cicluz/shared/dp/parametros-definicoes.ts";
import type * as RegrasSetorEtapas from "@cicluz/shared/dp/setor-etapas.ts";
import type * as RegrasDevolucao from "@cicluz/shared/dp/uniformes-devolucao.ts";
import type * as RegrasEpi from "@cicluz/shared/dp/uniformes-epi.ts";
import type { ApiCatalogo } from "./ocorrencias-catalogo-api.ts";

/** O corpo que a API devolve (o mesmo envelope em todas as rotas /api/dp). */
export type CorpoDaApi = { data?: unknown; code?: string; title?: string; details?: unknown };

/**
 * A resposta do pedir() de cada peça. Os campos do outro lado ficam opcionais e vazios para o código poder ler r.status ou r.erro
 * sem conferir r.ok antes, como o JavaScript de antes fazia (o resultado é undefined).
 */
export type Resposta<T> =
  | { ok: true; data: T; status?: undefined; codigo?: undefined; erro?: undefined }
  | { ok: false; status: number; codigo: string; erro: string; data?: undefined };

/** Janela padrão de edição do site (dist/compras/ui.js). */
export type OpcoesDoDialogo<C> = {
  titulo: string;
  subtitulo?: string;
  classe?: string;
  cor?: string;
  corTexto?: string;
  largo?: boolean;
  rotuloSalvar?: string;
  montar(form: HTMLFormElement, d: HTMLDialogElement): C;
  salvar?: ((ctx: C) => string | null | undefined | Promise<string | null | undefined>) | undefined;
};

export type CampoDataDoSite = {
  caixa: HTMLElement;
  painel: HTMLElement;
  input: HTMLInputElement;
  /** A data escolhida em AAAA-MM-DD ('' quando vazia ou inválida). */
  valor(): string;
};

/** As peças do Compras usadas pelas pontes (dist/compras/ui.js). */
export type ComprasUI = {
  el(tag: string, cls?: string | null, texto?: string): HTMLElement;
  botao(texto: string, acao: () => unknown, cls?: string): HTMLButtonElement;
  secao(titulo: string, contador?: number, acoes?: HTMLElement): HTMLElement;
  nota(texto: string): HTMLElement;
  entrada(tipo?: string, valor?: string, extra?: Record<string, unknown>): HTMLInputElement;
  pontaDaLista(quantidade: number, descricao: string): HTMLElement;
  interruptor(rotulo: string, marcado: boolean, dica?: string): HTMLLabelElement & { input: HTMLInputElement };
  linhaLista(o: {
    icone: string;
    titulo: string;
    detalhe: string;
    estado?: string | undefined;
    aoClicar(): void;
  }): HTMLElement;
  dialogo<C>(o: OpcoesDoDialogo<C>): HTMLDialogElement;
  confirmar(
    titulo: string,
    texto: string,
    rotulo: string,
    acao: () => unknown,
    o?: { cor?: string; corTexto?: string; classe?: string },
  ): void;
  avisar(texto: string): void;
  corOrigem(origem: string, padrao: string): string;
  roletaNumero(o: { rotulo?: string; titulo?: string; min?: number; max?: number; valor?: string }): {
    input: HTMLInputElement;
    painel: HTMLElement;
  };
  campoData(o: { rotulo: string; valor: string }): CampoDataDoSite;
};

/** As peças das janelas linha por linha (dist/transferencias/transferencias.js, CicluzTransferencias.pecas). */
export type PecasDaTransferencia = {
  linha(rotulo: string, ...controles: Node[]): HTMLElement;
  linhaDe(rotulo: string, controle: HTMLElement): HTMLElement;
  quadro(...linhas: Node[]): HTMLElement;
  secao(titulo: string, ...filhos: Node[]): HTMLElement;
  abreAoTocarNaLinha(linha: HTMLElement, input: HTMLElement, painel: HTMLElement): HTMLElement;
};

/** As peças de dist/uniforms.js usadas pelas pontes. */
export type UniformUI = {
  ICON: Record<"eye" | "edit", string>;
  iconButton(rotulo: string, desenho: string, acao: () => void, cls?: string): HTMLButtonElement;
  fold(texto: unknown): string;
  /** Janela simples de uniformes: build recebe o montador de campo e o <form>. */
  dialog(
    titulo: string,
    build: (campo: (nome: string, no: HTMLElement) => HTMLElement, form: HTMLFormElement) => unknown,
  ): HTMLDialogElement;
};

/** Categoria da Matriz de ocorrências (dist/occurrence-matrix.js). */
export type CategoriaDaMatriz = {
  id: string;
  name: string;
  active: boolean;
  subs: { id: string; name: string; active: boolean }[];
};

export type JanelaPontes = Window & {
  CicluzOcorrenciasRegras?: typeof RegrasOcorrencias;
  CicluzOcorrenciasCatalogo?: typeof RegrasCatalogo;
  CicluzOcorrenciasCatalogoApi?: ApiCatalogo;
  CicluzParametrosDpRegras?: typeof RegrasParametros;
  CicluzSetorEtapasRegras?: typeof RegrasSetorEtapas;
  CicluzUniformDevolucao?: typeof RegrasDevolucao;
  CicluzUniformEpi?: typeof RegrasEpi;
  CicluzComprasUI?: ComprasUI;
  CicluzTransferencias?: { pecas: PecasDaTransferencia };
  CicluzUniformUI?: UniformUI;
  CicluzMatrix?: { activeCats(): CategoriaDaMatriz[] };
  CicluzPeople?: { byId?: (id: string) => { name: string; status?: string } | null | undefined };
};
