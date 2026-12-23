import type { PessoaAgendaResposta } from "@cicluz/shared/agenda/contratos.ts";
import type { Feriado } from "@cicluz/shared/feriados.ts";

// O que a base da Agenda usa do resto do site (dist/*.js), que ainda é lido por window.

/** Erro da API do site (base/sessao/sincronizacao.ts). */
export type ErroDaApi = {
  message?: string;
  status?: number;
  codigo?: string;
  detalhes?: { compromisso?: unknown };
} | null;
export type Pedido = { metodo?: string; corpo?: unknown };
type Turno = { shift?: { start?: string; end?: string } } | null;
type Site = {
  CicluzSessao?: {
    perfil?: { usuarioId: string; nome?: string; papel?: string; permissoes?: string[] } | null;
  };
  CicluzSync?: { api?: <T>(caminho: string, opcoes?: Pedido) => Promise<T> };
  /** As peças das telas do site (dist/compras/ui.js), carregadas antes. */
  CicluzComprasUI: {
    el<K extends keyof HTMLElementTagNameMap>(tag: K, classe?: string | null, texto?: string): HTMLElementTagNameMap[K];
    botao(texto: string, acao: () => void, classe?: string): HTMLButtonElement;
    svg(desenho: string): string;
    avisar(texto: string): void;
    abrirTelaNova(caminho: string): void;
  };
  CicluzComprasDados?: {
    dados?: { feriadosEmpresa?: Feriado[] };
    gruposMercadoria?(): { id: string; nome: string; subgrupos?: { id: string; nome: string }[] }[];
    agoraIso(): string;
    novoId(prefixo: string): string;
    transacao(mudar: (d: { feriadosEmpresa?: Feriado[] }) => void): boolean;
  };
  CicluzRotas?: {
    atual(): string[];
    montarEndereco(rota: string[]): string;
    slugMenu(nome: string): string;
    slug(nome: string): string;
  };
  /** O menu lateral (dist/index.html): cada item com as suas seções, e os cartões [título, texto, id] de cada seção. */
  CicluzMenu?: {
    sections: [string, string[]][];
    cards(indice: number, secao: string, tipo: "tree"): string[][];
  };
  /** DES - Horários/Escalas (src/telas/horarios). */
  CicluzJornada?: {
    load(): void;
    get?(): { links?: unknown[] } | null;
    dayInfo(colaboradorId: string, dia: string): { work?: boolean | null; slot?: unknown };
    shiftFor(colaboradorId: string, dia: string, posto: unknown): Turno;
    feriadosParaMigrar?(): Feriado[];
    retirarFeriados(ids: string[]): boolean;
  };
  /** A consulta sem internet (src/telas/agenda-copia). */
  CicluzAgendaCopia?: { abrir(listaId?: string): void };
  CicluzAgenda?: { abrir(listaId?: string): void; configuracoes(): void };
  showEntrevistas?: () => void;
  showAvaliacoes?: (qual: string) => void;
  showAvaliacaoSetor?: () => void;
};
export const site = () => window as unknown as Site;
/** Publica em window o que as outras telas do site leem. */
export const publicar = (nome: string, valor: unknown) => {
  (window as unknown as Record<string, unknown>)[nome] = valor;
};
export const perfil = () => site().CicluzSessao?.perfil ?? null;
/** O "×" dos cartões e avisos. */
export const FECHAR = '<path d="M6 6l12 12M18 6 6 18"/>';
export type PessoaDaAgenda = PessoaAgendaResposta;
