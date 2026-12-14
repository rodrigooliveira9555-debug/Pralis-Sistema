import type { Faixa, Horario, PedidoDeHorario } from "./regras.ts";

/**
 * window.CicluzHorarioFuncionamento: a mesma interface da tela antiga (dist/compras/horario-funcionamento.js). Quem lê:
 * - dist/compras/modulo.js: abrir() (o cartão compras:horario-funcionamento);
 * - dist/groups.js (VND - Grupos de Vendas › subgrupo): itens(), textoDaFaixa(), selo(), novo(aoSalvar) e cartoesDasFaixas();
 * - dist/caixa/dados.js (Abertura de Caixa): itens();
 * - dist/compras/horarios-dos-caixas.js: criarHorario() e nomearFaixasSemNome();
 * - src/telas/vendas-pdv/dados.ts: itens().
 */
export type PonteHorario = {
  /** Cria um horário por código, com as regras da janela; com id que já existe, devolve o que está lá. */
  criarHorario(p: PedidoDeHorario): { ok: true; item: Horario; jaExistia: boolean } | { ok: false; erro: string };
  cartoesDasFaixas(h: Horario | null | undefined): HTMLElement;
  /** Dá nome às faixas sem nome dos horários cujo id começa com o prefixo; devolve quantos horários com o prefixo existem. */
  nomearFaixasSemNome(prefixo: string, nomeDe: (f: Faixa) => string): number;
  abrir(): void;
  textoDosDias(dias: string[]): string;
  textoDaFaixa(f: { dias: string[]; abre: string; fecha: string }): string;
  cruzamento(faixas: { dias: string[]; abre: string; fecha: string }[]): { a: number; b: number; dia: string } | null;
  converterV1(v1: { itens: never[] } | { itens: unknown[] }): unknown;
  /** Relê o aparelho e devolve uma cópia da lista. */
  itens(): Horario[];
  /** O "cria e volta": abre o cadastro de um horário novo por cima da tela e devolve o horário salvo. */
  novo(aoSalvar?: (h: Horario | undefined) => void): void;
  /** O desenho do identificador (sigla ou ícone), para as listas de escolha de outras telas. */
  selo(h: Pick<Horario, "identidade">): string;
};
