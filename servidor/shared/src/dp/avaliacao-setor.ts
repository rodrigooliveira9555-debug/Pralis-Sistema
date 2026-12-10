// Avaliação do setor (DP bloco 14c, 0064): os esquemas do servidor. As regras e os tipos ficam em avaliacao-setor-regras.ts (sem zod,
// a tela importa de lá); aqui o zod confere o formato do que chega, e os tipos dele batem com os de lá (Cabe abaixo).
import { z } from "zod";
import {
  ITENS_MAX,
  NOME_MAX,
  QUANTIDADE_MAX,
  REF_MAX,
  TEXTO_MAX,
  type AvaliacaoEnvio,
  type ConfirmacaoEnvio,
  type DescarteEnvio
} from "./avaliacao-setor-regras.ts";

export * from "./avaliacao-setor-regras.ts";

const texto = (max: number) => z.string().trim().max(max);
const id = z.string().trim().min(1).max(120);

const itemBem = z.object({
  tipo: z.literal("bem"),
  bemId: id.nullable(),
  nome: texto(NOME_MAX),
  estado: z.enum(["funciona", "parcial", "nao_funciona", "faltando"]),
  motivo: z.enum(["falta_peca", "defeito_desgaste", "limpeza_manutencao", "uso_inadequado"]).nullable(),
  detalhe: texto(TEXTO_MAX),
  sugestao: texto(TEXTO_MAX)
});
const itemInsumo = z.object({
  tipo: z.literal("insumo"),
  produtoId: id,
  quantidade: z.number().positive().max(QUANTIDADE_MAX),
  detalhe: texto(TEXTO_MAX)
});

export const avaliacaoEnvioSchema = z.object({
  localId: id,
  observacao: texto(TEXTO_MAX),
  itens: z.array(z.discriminatedUnion("tipo", [itemBem, itemInsumo])).max(ITENS_MAX)
});

export const confirmacaoEnvioSchema = z.object({
  prazo: z.string().trim().max(10).nullable(),
  solicitacaoRef: texto(REF_MAX).nullable()
});

export const descarteEnvioSchema = z.object({ motivo: texto(TEXTO_MAX).min(3, "Diga por que a pendência foi descartada.") });

type Cabe<A extends B, B> = A;
export type AvaliacaoConferida = Cabe<z.output<typeof avaliacaoEnvioSchema>, AvaliacaoEnvio>;
export type ConfirmacaoConferida = Cabe<z.output<typeof confirmacaoEnvioSchema>, ConfirmacaoEnvio>;
export type DescarteConferido = Cabe<z.output<typeof descarteEnvioSchema>, DescarteEnvio>;
