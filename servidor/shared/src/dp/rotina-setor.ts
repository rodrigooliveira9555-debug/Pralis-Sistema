import { z } from "zod";
import { MAX_ATIVIDADES, MAX_SETORES } from "./rotina-setor-regras.ts";

// Rotina do setor (DP 14.5): o contrato da rota /api/dp/rotina-setor. As regras puras ficam em rotina-setor-regras.ts.
export * from "./rotina-setor-regras.ts";

const ID_CADASTRO = /^[A-Za-z0-9_.:-]{1,100}$/;
/** Id do cargo como a Agenda guarda em rotinaCargoIds: ref:N (referência) ou o id do cadastro de Cargos. */
export const cargoIdSchema = z.string().regex(ID_CADASTRO, "Cargo inválido.");

export const envioSchema = z.object({
  cargoNome: z.string().trim().min(1, "Informe o cargo.").max(120),
  /** Setores da ficha (unitIds). Vazio = tirar a rotina deste cargo da Agenda. */
  setores: z
    .array(z.string().regex(ID_CADASTRO, "Setor inválido."))
    .max(MAX_SETORES, `No máximo ${MAX_SETORES} setores.`)
    .refine((l) => new Set(l).size === l.length, "Setor repetido."),
  /** As atividades primárias da ficha, como estão no aparelho. */
  atividades: z.array(z.string().max(2000)).max(MAX_ATIVIDADES * 2)
});
export type Envio = z.infer<typeof envioSchema>;

/** Id do posto (vaga) de DES - Área / Setor / Local. */
export const postoIdSchema = z.string().regex(ID_CADASTRO, "Vaga inválida.");
/** Rotina da vaga: levar (ou atualizar) com as primárias da ficha da vaga, ou tirar da Agenda (levar = false). */
export const envioVagaSchema = z.object({
  cargoNome: z.string().trim().min(1, "Informe o cargo.").max(120),
  /** Como a vaga aparece no título: "Caixa › Frente · Manhã 6x1". */
  vaga: z.string().trim().min(1, "Informe a vaga.").max(160),
  levar: z.boolean(),
  atividades: z.array(z.string().max(2000)).max(MAX_ATIVIDADES * 2)
});
export type EnvioVaga = z.infer<typeof envioVagaSchema>;
