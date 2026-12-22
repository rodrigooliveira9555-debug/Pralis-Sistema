import { moeda, ROTULO_SITUACAO, situacaoDe, TOM_SITUACAO } from "@cicluz/shared/caixa/motor.ts";
import type { Fechado } from "@cicluz/shared/caixa/tipos.ts";
import { caixa } from "../ponte.ts";

// Caixa — Fechamentos de Caixa: o que a tela guarda (aba, filtro e o caixa escolhido) e as contas da lista. Portado igual de
// dist/caixa/fechamentos-lista.js (migração para TypeScript, 22/12/2026). O estado dos caixas fica no motor.

export type Filtro = { de: string; ate: string; pdv: string; operador: string; turno: string; situacao: string };
/** Uma linha da lista: o caixa fechado e, na visão da Gerência, também os abertos e em fechamento (que não têm contagem). */
export type LinhaDeCaixa = Fechado & { status?: string; situacao?: string; saldo?: number; sessao?: boolean };

export const PARA_CONFERIR = ["aguardando_tesouraria", "fechado_sem_pendencias", "com_quebra"];
const vazio = (): Filtro => ({ de: "", ate: "", pdv: "", operador: "", turno: "", situacao: "" });
export const ctx: { aba: "conferir" | "feitos"; filtro: Filtro; selecionado: string | null; vez: number } = {
  aba: "conferir",
  filtro: vazio(),
  selecionado: null,
  /** Muda ao limpar os filtros: os campos de data nascem de novo. */
  vez: 0,
};
export function limparFiltro() {
  ctx.filtro = vazio();
  ctx.selecionado = null;
  ctx.vez += 1;
}
export function reiniciarTela() {
  limparFiltro();
  ctx.aba = "conferir";
}

export const sinal = (d: number) => (d < 0 ? "▼ Falta " + moeda(-d) : d > 0 ? "▲ Sobra " + moeda(d) : "✓ Bateu");
export const classeDif = (d: number) => (d < 0 ? "falta" : d > 0 ? "sobra" : "bateu");
export const iso = (br: string) => br.split("/").reverse().join("-");
export const paraConferir = (h: Fechado) => PARA_CONFERIR.includes(situacaoDe(h));
export const situacaoDoCaixa = (h: Fechado): [string, string] => [
  ROTULO_SITUACAO[situacaoDe(h)]!,
  TOM_SITUACAO[situacaoDe(h)]!,
];
/** O Gerente vê o histórico de todos os caixas, sem a contagem (ela é cega para a Gerência). */
export const veTudo = () => caixa().estado.perfil === "gerente";
export const fechados = () => caixa().estado.fechamentos as LinhaDeCaixa[];
/** Linhas da lista: o Gerente vê também os abertos e em fechamento; Tesouraria e Financeiro, só os fechados. */
export const linhas = (): LinhaDeCaixa[] =>
  veTudo() ? (caixa().caixas() as LinhaDeCaixa[]).map((l) => ({ ...l, status: l.situacao ?? "" })) : fechados();

export function filtrar(todas: LinhaDeCaixa[], f: Filtro, tudo: boolean) {
  return todas.filter(
    (l) =>
      (!f.pdv || l.pdv === f.pdv) &&
      (!f.operador || l.operador === f.operador) &&
      (!f.turno || l.turno === f.turno) &&
      (!f.situacao || (tudo ? l.status === f.situacao : situacaoDe(l) === f.situacao)) &&
      (!f.de || iso(l.data) >= f.de) &&
      (!f.ate || iso(l.data) <= f.ate),
  );
}
