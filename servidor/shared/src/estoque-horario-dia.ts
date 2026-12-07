import { z } from "zod";
import type { UnidadeFicha } from "./ficha.ts";

// Estoque de horário no dia a dia (P-76, itens 1 a 5 da P-74; dados em tabela, 0045). A produção entra no estoque da janela quando o
// pedido do estoque é abastecido (o real); a loja puxa pelo celular, na janela atual, pelo utensílio padrão; no fim da janela alguém
// conta a sobra e o sistema aplica a regra do estoque (vai para o próximo, reaproveitamento ou perda).

const id = z.string().trim().min(1).max(80);
const quantidade = (rotulo: string) =>
  z.number().finite().positive(`${rotulo} deve ser maior que zero`).max(1_000_000, `${rotulo}: valor grande demais`);
export const dataDoDia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Dia no formato AAAA-MM-DD");

/**
 * A Produção abasteceu o pedido do estoque: o que saiu de fato (real) entra no estoque da janela. A origem é o pedido de produção: o
 * mesmo pedido e produto não entram duas vezes (a Produção tenta de novo quando a internet volta).
 */
export const entradaHorarioSchema = z.object({
  data: dataDoDia,
  estoqueId: id,
  produtoId: id,
  quantidade: quantidade("Quantidade"),
  origemId: id
});
export type EntradaHorario = z.infer<typeof entradaHorarioSchema>;

/** A loja puxa do estoque da janela (no máximo o saldo). */
export const puxadaHorarioSchema = z.object({ data: dataDoDia, estoqueId: id, produtoId: id, quantidade: quantidade("Quantidade") });
export type PuxadaHorario = z.infer<typeof puxadaHorarioSchema>;

/**
 * Fim da janela: a sobra contada de cada produto. Na regra "passa para o próximo", sem próximo estoque no dia para o produto, quem lança
 * escolhe o destino (semProximo): reaproveitamento ou perda. O sistema não decide sozinho.
 */
export const fechamentoHorarioSchema = z.object({
  data: dataDoDia,
  estoqueId: id,
  sobras: z
    .array(
      z.object({
        produtoId: id,
        contado: z.number().finite().nonnegative("A sobra não pode ser negativa").max(1_000_000, "Sobra grande demais"),
        semProximo: z.enum(["reaproveitamento", "perda"]).nullable().default(null)
      })
    )
    .max(300)
});
export type FechamentoHorario = z.infer<typeof fechamentoHorarioSchema>;

export type ProdutoDoEstoqueNoDia = {
  produtoId: string;
  nome: string;
  unidade: UnidadeFicha;
  /** O utensílio padrão da Ficha (a loja puxa por ele) e quanto cabe nele; null = puxa em unidades. */
  utensilio: { nome: string; quantidade: number } | null;
  entrou: number;
  puxado: number;
  saldo: number;
  /** O próximo estoque do dia que atende o produto (para a regra "passa para o próximo"); null = não há. */
  proximo: { estoqueId: string; nome: string } | null;
};
export type EstoqueNoDia = {
  estoqueId: string;
  nome: string;
  janelaInicio: string;
  janelaFim: string;
  forma: "automatico" | "manual";
  regraSobra: "proximo" | "reaproveitamento" | "perda";
  fechado: { em: string; por: string | null } | null;
  produtos: ProdutoDoEstoqueNoDia[];
};
export type PainelDoDia = { data: string; estoques: EstoqueNoDia[] };

/** "60 un = 2 ASSADEIRA" (ou só "60 un" sem utensílio). */
export function textoDoSaldo(saldo: number, unidade: string, utensilio: { nome: string; quantidade: number } | null): string {
  const n = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
  const base = `${n(saldo)} ${unidade}`;
  if (!utensilio || !(utensilio.quantidade > 0)) return base;
  return `${base} = ${n(Math.round((saldo / utensilio.quantidade) * 100) / 100)} ${utensilio.nome}`;
}
