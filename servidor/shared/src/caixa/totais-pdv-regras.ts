/*
 * Caixa — Totais do PDV vindos da API de vendas: regras puras (30/11/2026, Washington, P-66, "cruzar a folha com a API de vendas, sem IA").
 * Sem DOM e sem armazenamento. Portadas IGUAIS de dist/caixa/totais-pdv-regras.js (migração para TypeScript, 22/12/2026); teste em
 * servidor/tests/unidade/caixa-regras.test.ts (os mesmos casos do antigo tests/caixa-totais-pdv-regras.cjs).
 * A API (VND - API Vendas Geral TNP / CREARE) devolve os totais por forma de pagamento com o nome e a categoria de fechamento do S1. O
 * Fechamento compara cinco formas (Crédito, Débito, Dinheiro, Pix e Voucher): aqui cada linha da API é ligada a uma delas pelas palavras da
 * categoria ou do nome; o que não casa vai para "Outras formas" e a tela mostra (nada some). As palavras são uma LEITURA nossa: o S1 não
 * documenta os valores de categoriaFechamentoCaixa (P-66, a confirmar). A API entrega reais; o Caixa trabalha em centavos.
 */

export type FormaDaCasca =
  "dinheiro" | "credito" | "debito" | "pix" | "voucher" | "outros";
export type LinhaDaApi =
  | {
      categoriaFechamentoCaixa?: unknown;
      formaPagamento?: unknown;
      total?: unknown;
    }
  | null
  | undefined;
export type TotaisDaCasca = Record<FormaDaCasca, number> & { total: number };

const semAcento = (s: unknown) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const PALAVRAS: [FormaDaCasca, string[]][] = [
  ["dinheiro", ["dinheiro"]],
  ["credito", ["credito"]],
  ["debito", ["debito"]],
  ["pix", ["pix"]],
  ["voucher", ["voucher"]],
];
/** A forma do Fechamento (dinheiro, credito, debito, pix, voucher) de uma linha da API; 'outros' se nenhuma palavra casar. */
export function formaDaCasca(linha: LinhaDaApi): FormaDaCasca {
  const texto =
    semAcento(linha && linha.categoriaFechamentoCaixa) +
    " " +
    semAcento(linha && linha.formaPagamento);
  const achada = PALAVRAS.find(([, palavras]) =>
    palavras.some((p) => texto.includes(p)),
  );
  return achada ? achada[0] : "outros";
}
/** Reais da API em centavos. */
export const centavos = (reais: unknown) =>
  Math.round((Number(reais) || 0) * 100);
/** Totais por forma em centavos: { dinheiro, credito, debito, pix, voucher, outros, total }; o total é a soma de tudo (inclusive "outros"). */
export function totaisDaCasca(
  porFormaPagamento: LinhaDaApi[] | null | undefined,
): TotaisDaCasca {
  const t = {
    dinheiro: 0,
    credito: 0,
    debito: 0,
    pix: 0,
    voucher: 0,
    outros: 0,
  };
  (porFormaPagamento || []).forEach((l) => {
    t[formaDaCasca(l)] += centavos(l && l.total);
  });
  return {
    ...t,
    total: t.dinheiro + t.credito + t.debito + t.pix + t.voucher + t.outros,
  };
}
