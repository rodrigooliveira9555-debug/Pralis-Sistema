import { z } from "zod";
import { COLUNAS_TACO, type LinhaTaco } from "./taco-oficial.ts";
import { semAcento } from "./taco.ts";

/*
 * MER - Ingredientes Ficha Técnica / Tabela TACO (migração para React, entrega 5, 10/12/2026; tabelas da 0065). O que entra e o que sai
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
  // P-97, entrega 2: o alimento da TBCA importada (ex.: BRC0001C); ausente (tela de antes) = sem TBCA.
  tbcaCodigo: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9]{1,20}$/, "Código da TBCA inválido (ex.: BRC0001C).")
    .nullable()
    .optional()
    .transform((v) => (v ? v.toUpperCase() : null)),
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

/*
 * P-97, entrega 2 (0084): a TBCA (Tabela Brasileira de Composição de Alimentos, USP/FoRC) importada por arquivo. Nenhuma vem no sistema: os
 * termos da TBCA não permitem reproduzir os dados sem autorização da coordenação; a empresa importa o arquivo que recebeu. CSV separado por
 * ponto e vírgula: "codigo;descricao;grupo" e as colunas de valores com os nomes abaixo (as mesmas chaves da TACO onde o nutriente é o
 * mesmo; "carboidrato" = carboidrato total).
 */
export const COLUNAS_TBCA: [string, string][] = [
  ["umidade", "%"], ["kcal", "kcal"], ["kj", "kJ"], ["carboidrato", "g"], ["carboidratoDisponivel", "g"], ["proteina", "g"], ["lipideos", "g"],
  ["fibra", "g"], ["alcool", "g"], ["cinzas", "g"], ["colesterol", "mg"], ["saturados", "g"], ["monoinsaturados", "g"], ["poliinsaturados", "g"],
  ["trans", "g"], ["calcio", "mg"], ["ferro", "mg"], ["sodio", "mg"], ["magnesio", "mg"], ["fosforo", "mg"], ["potassio", "mg"], ["manganes", "mg"],
  ["zinco", "mg"], ["cobre", "mg"], ["selenio", "mcg"], ["re", "mcg"], ["rae", "mcg"], ["vitaminaD", "mcg"], ["vitaminaE", "mg"], ["tiamina", "mg"],
  ["riboflavina", "mg"], ["niacina", "mg"], ["piridoxina", "mg"], ["vitaminaB12", "mcg"], ["vitaminaC", "mg"], ["folato", "mcg"],
  ["salAdicao", "g"], ["acucarAdicao", "g"], ["gorduraAdicao", "g"]
];
const CHAVES_TBCA = new Set(COLUNAS_TBCA.map(([k]) => k));
export const tbcaImportadaSchema = z
  .object({
    nome: z.string().trim().min(1).max(200),
    colunas: z
      .array(z.tuple([z.string(), z.string()]))
      .min(1)
      .max(COLUNAS_TBCA.length)
      .refine((c) => c.every(([k]) => CHAVES_TBCA.has(k)) && new Set(c.map(([k]) => k)).size === c.length, "Coluna de valores desconhecida ou repetida."),
    linhas: z
      .array(z.array(z.union([z.number(), z.string().max(200), z.null()])))
      .min(1)
      .max(10000)
  })
  .superRefine((t, ctx) => {
    const vistos = new Set<string>();
    t.linhas.forEach((l, i) => {
      const [cod, desc, grupo, ...valores] = l;
      const ok =
        typeof cod === "string" &&
        /^[A-Z0-9]{1,20}$/.test(cod) &&
        !vistos.has(cod) &&
        typeof desc === "string" &&
        desc.trim() !== "" &&
        typeof grupo === "string" &&
        valores.length === t.colunas.length &&
        valores.every((v) => v === null || v === "Tr" || (typeof v === "number" && Number.isFinite(v)));
      if (!ok)
        ctx.addIssue({ code: "custom", message: `Linha ${i + 1} da TBCA fora do formato (código, descrição, grupo e os valores).`, path: ["linhas", i] });
      if (typeof cod === "string") vistos.add(cod);
    });
  });
export type TbcaImportadaEntrada = z.infer<typeof tbcaImportadaSchema>;
/** A TBCA importada inteira (só quem abre a busca ou a consulta carrega: são milhares de alimentos). */
export type TbcaImportada = { nome: string; colunas: [string, string][]; linhas: (string | number | null)[][]; importadaEm: string };

export type Ingrediente = {
  id: string;
  nome: string;
  tacoCodigo: number | null;
  /** P-97, entrega 2: o alimento da TBCA importada. */
  tbcaCodigo: string | null;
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
  /** P-97, entrega 2: o resumo da TBCA importada (a tabela inteira vem de /api/producao/tbca); null = não importada. */
  tbca: { nome: string; importadaEm: string; alimentos: number } | null;
  podeEditar: boolean;
};
