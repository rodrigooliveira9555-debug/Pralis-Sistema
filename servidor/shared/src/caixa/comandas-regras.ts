/*
 * Caixa — Monitor de comandas: regras puras (30/11/2026, Especificação do Módulo de Vendas, item 4.5, P-66). Sem DOM e sem armazenamento.
 * Portadas IGUAIS de dist/caixa/comandas-regras.js (migração para TypeScript, 22/12/2026); teste em
 * servidor/tests/unidade/caixa-regras.test.ts (os mesmos casos do antigo tests/caixa-comandas-regras.cjs).
 * Tempo de cada comanda: do primeiro produto lançado até o pagamento. O sistema calcula o tempo médio das comandas PAGAS. Comanda acima da
 * média gera alerta: na tela do caixa do usuário ("X comandas com tempo excedido") e, para o Caixa 1, "Comanda N com mais de T minutos".
 * Comanda ainda aberta conta o tempo desde o primeiro produto até agora. Os minutos são números simples (a casca usa dados fictícios).
 * Em aberto no PDF (P-66): a margem acima da média (aqui não há: basta passar da média) e o período da média (aqui: as comandas do dia).
 */

/** comanda: { numero, pdv, inicio (primeiro produto, em minutos), fim (pagamento, em minutos; null se ainda aberta) }. */
export type Comanda = {
  numero: number | string;
  pdv?: unknown;
  inicio: number;
  fim?: number | null;
};

export const minutosDe = (c: Comanda, agora: number) =>
  Math.max(0, (c.fim == null ? agora : c.fim) - c.inicio);
/** Média das comandas pagas, em minutos; null se nenhuma foi paga ainda (sem média não há alerta). */
export function tempoMedio(comandas: Comanda[] | null | undefined) {
  const pagas = (comandas || []).filter((c) => c.fim != null);
  if (!pagas.length) return null;
  return pagas.reduce((s, c) => s + minutosDe(c, 0), 0) / pagas.length;
}
/** As comandas com tempo acima da média (pagas ou ainda abertas). Sem média, nenhuma. */
export function excedidas(
  comandas: Comanda[] | null | undefined,
  agora: number,
  media?: number | null,
) {
  const m = media === undefined ? tempoMedio(comandas) : media;
  if (m == null) return [];
  return (comandas || []).filter((c) => minutosDe(c, agora) > m);
}
export const limite = (media: number) => Math.max(1, Math.floor(media));
export const textoAlerta = (c: Pick<Comanda, "numero">, media: number) =>
  "Comanda " +
  c.numero +
  " com mais de " +
  limite(media) +
  (limite(media) === 1 ? " minuto" : " minutos");
export const textoResumo = (n: number) =>
  n === 1 ? "1 comanda com tempo excedido" : n + " comandas com tempo excedido";
