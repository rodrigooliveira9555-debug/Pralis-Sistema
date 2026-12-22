import { z } from "zod";
import { casValido, lerCas, NIVEIS, TIPOS_DE_RISCO, type Nivel, type TipoDeRisco } from "./pgr.ts";

// Esquemas zod do PGR (DP bloco 13): o servidor valida toda entrada com eles. As regras e os rótulos ficam em pgr.ts, sem zod.
export * from "./pgr.ts";

const textoOpcional = (max: number, msg: string) => z.string().trim().max(max, msg);

export const componenteSchema = z
  .object({
    nome: z.string().trim().min(2, "Nome do componente com menos de 2 letras.").max(120, "Nome do componente com mais de 120 letras."),
    cas: textoOpcional(20, "Nº CAS inválido.").transform((v) => lerCas(v)),
    restrito: z.boolean(),
    motivo: textoOpcional(500, "Motivo com mais de 500 letras."),
    ativo: z.boolean(),
    versao: z.number().int().min(1).nullable()
  })
  .refine((v) => v.cas === null || casValido(v.cas), { message: "Nº CAS inválido. Confira os números (ex.: 7681-52-9).", path: ["cas"] })
  .refine((v) => !v.restrito || v.motivo.length >= 3, { message: "Componente restrito pede o motivo.", path: ["motivo"] });
export type ComponenteEnvio = z.infer<typeof componenteSchema>;
/** O que a tela manda (o CAS ainda em texto). */
export type ComponenteEntrada = z.input<typeof componenteSchema>;

export const riscoSchema = z
  .object({
    cargoChave: z.string().trim().min(1).max(120),
    tipo: z.enum(TIPOS_DE_RISCO.map((t) => t[0]) as [TipoDeRisco, ...TipoDeRisco[]]),
    perigo: z.string().trim().min(2, "Descreva o perigo (2 letras ou mais).").max(200, "Perigo com mais de 200 letras."),
    nivel: z.enum(NIVEIS.map((n) => n[0]) as [Nivel, ...Nivel[]]),
    componenteId: z.uuid().nullable(),
    medidas: textoOpcional(1000, "Medidas com mais de 1000 letras."),
    epiPecas: z
      .array(z.string().regex(/^uni-[0-9]{2,}$/, "Peça de EPI inválida."))
      .max(20, "No máximo 20 EPIs por risco.")
      .refine((l) => new Set(l).size === l.length, "EPI repetido."),
    versao: z.number().int().min(1).nullable()
  })
  .refine((v) => v.componenteId === null || v.tipo === "quimico", { message: "Só o risco químico leva componente.", path: ["componenteId"] });
export type RiscoEnvio = z.infer<typeof riscoSchema>;

export const exclusaoSchema = z.object({ versao: z.coerce.number().int().min(1) });

/** DES - Vinculação Rápida (22/12/2026): os riscos de vários cargos numa gravação só, tudo ou nada. */
export const riscosLoteSchema = z
  .object({
    gravar: z.array(riscoSchema.and(z.object({ id: z.uuid().nullable() }))).max(500, "No máximo 500 riscos por vez."),
    excluir: z.array(z.object({ id: z.uuid(), versao: z.number().int().min(1) })).max(500, "No máximo 500 riscos por vez.")
  })
  .refine((v) => v.gravar.length + v.excluir.length > 0, "Nada para gravar.")
  .refine((v) => {
    const ids = [...v.gravar.flatMap((r) => (r.id ? [r.id] : [])), ...v.excluir.map((r) => r.id)];
    return new Set(ids).size === ids.length;
  }, "Risco repetido.");
export type RiscosLoteEnvio = z.input<typeof riscosLoteSchema>;

export const saneanteSchema = z.object({
  saneante: z.boolean(),
  registroAnvisa: textoOpcional(40, "Nº de regularização com mais de 40 letras."),
  fdsReferencia: textoOpcional(500, "Referência da FDS com mais de 500 letras."),
  componentes: z
    .array(z.uuid())
    .max(60, "No máximo 60 componentes.")
    .refine((l) => new Set(l).size === l.length, "Componente repetido."),
  versao: z.number().int().min(1).nullable()
});
export type SaneanteEnvio = z.infer<typeof saneanteSchema>;

