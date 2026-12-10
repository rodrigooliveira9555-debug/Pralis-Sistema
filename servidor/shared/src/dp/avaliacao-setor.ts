// Avaliação do setor (DP bloco 14c, 0064): os esquemas do servidor. As regras e os tipos ficam em avaliacao-setor-regras.ts (sem zod,
// a tela importa de lá); aqui o zod confere o formato do que chega, e os tipos dele batem com os de lá (Cabe abaixo).
import { z } from "zod";
import {
  ESTADOS,
  MOTIVOS,
  type Estado,
  type Motivo,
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
  // Os valores saem das listas da regra: um estado ou motivo novo lá entra aqui sem segunda cópia.
  estado: z.enum(ESTADOS.map(([v]) => v) as [Estado, ...Estado[]]),
  motivo: z.enum(MOTIVOS.map(([v]) => v) as [Motivo, ...Motivo[]]).nullable(),
  detalhe: texto(TEXTO_MAX),
  sugestao: texto(TEXTO_MAX)
});
const itemInsumo = z.object({
  tipo: z.literal("insumo"),
  produtoId: id,
  // numeric(12,3) no banco: até 3 casas, no mínimo 0,001 (menos que isso o banco arredondaria para zero).
  quantidade: z
    .number()
    .min(0.001)
    .max(QUANTIDADE_MAX)
    .refine((q) => Math.abs(q * 1000 - Math.round(q * 1000)) < 1e-6, "A quantidade aceita até 3 casas decimais."),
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
