import { z } from "zod";
import { COLUNAS_TACO, type LinhaTaco } from "./taco-oficial.ts";
import { semAcento } from "./taco.ts";

/*
 * MER - Ingredientes Ficha Técnica / Tabela TACO (migração para React, entrega 5, 10/12/2026; tabelas da 0064). O que entra e o que sai
 * da API /api/producao/ingredientes, o mesmo esquema na tela e no servidor (CLAUDE.md 7.2).
 */

/** Chave do nome: sem acento, sem caixa e com um espaço só (o nome não se repete na empresa; o banco confere pela chave). */
export const chaveDoNomeIngrediente = (nome: unknown) =>
  semAcento(nome).replace(/\s+/g, " ");

const id = z.string().trim().min(1).max(80);
export const ingredienteSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(1, "Informe o nome do ingrediente.")
    .max(80, "O nome do ingrediente deve ter no máximo 80 caracteres."),
  tacoCodigo: z.number().int().positive().nullable(),
  ativo: z.boolean(),
  // Os produtos (MER - Produtos) que são este ingrediente, na ordem; um produto fica em um ingrediente só.
  produtoIds: z.array(id).max(200),
  produtoPrincipalId: id.nullable(),
});
export const ingredienteEdicaoSchema = ingredienteSchema.extend({
  versao: z.number().int().positive(),
});
export type IngredienteEntrada = z.infer<typeof ingredienteSchema>;

const CHAVES_TACO = new Set(COLUNAS_TACO.map(([k]) => k));
/** A Tabela TACO importada (o que lerCsv devolve, mais o nome do arquivo). As colunas são as da tabela oficial. */
export const tacoImportadaSchema = z
  .object({
    nome: z.string().trim().min(1).max(200),
    colunas: z
      .array(z.tuple([z.string(), z.string()]))
      .min(1)
      .max(COLUNAS_TACO.length)
      .refine(
        (c) =>
          c.every(([k]) => CHAVES_TACO.has(k)) &&
          new Set(c.map(([k]) => k)).size === c.length,
        "Coluna de valores desconhecida ou repetida.",
      ),
    linhas: z
      .array(z.array(z.union([z.number(), z.string().max(200), z.null()])))
      .min(1)
      .max(5000),
  })
  .superRefine((t, ctx) => {
    const vistos = new Set<number>();
    t.linhas.forEach((l, i) => {
      const [cod, desc, grupo, ...valores] = l;
      const ok =
        typeof cod === "number" &&
        Number.isInteger(cod) &&
        cod > 0 &&
        !vistos.has(cod) &&
        typeof desc === "string" &&
        desc.trim() !== "" &&
        typeof grupo === "string" &&
        valores.length === t.colunas.length &&
        valores.every(
          (v) =>
            v === null ||
            v === "Tr" ||
            (typeof v === "number" && Number.isFinite(v)),
        );
      if (!ok)
        ctx.addIssue({
          code: "custom",
          message: `Linha ${i + 1} da tabela fora do formato (código, descrição, grupo e os valores).`,
          path: ["linhas", i],
        });
      if (typeof cod === "number") vistos.add(cod);
    });
  });
export type TacoImportadaEntrada = z.infer<typeof tacoImportadaSchema>;

export type Ingrediente = {
  id: string;
  nome: string;
  tacoCodigo: number | null;
  ativo: boolean;
  produtoIds: string[];
  produtoPrincipalId: string | null;
  versao: number;
};
export type TacoImportada = {
  nome: string;
  colunas: [string, string][];
  linhas: LinhaTaco[];
  importadaEm: string;
};
export type IngredientesResposta = {
  ingredientes: Ingrediente[];
  /** A tabela importada por CSV; null = vale a TACO oficial (TACO_OFICIAL). */
  tacoImportada: TacoImportada | null;
  podeEditar: boolean;
};
