// Plano de cargos (DP item 3.8): o esquema do servidor. As regras e os tipos ficam em plano-cargos-regras.ts (sem zod, a tela
// importa de lá); aqui o zod confere o formato do que chega, e os tipos dele batem com os de lá (satisfies abaixo).
import { z } from "zod";
import {
  CENTAVOS_MAX,
  DEGRAUS_MAX,
  MESES_MAX,
  NOME_MAX,
  OBSERVACAO_MAX,
  TREINAMENTOS_MAX,
  type CarreiraEnvio
} from "./plano-cargos-regras.ts";

export * from "./plano-cargos-regras.ts";

// Inteiro ou nulo; o intervalo fino (e a mensagem em português) fica em errosDaCarreira.
const inteiro = (max: number) => z.number().int().min(0).max(max).nullable();

export const degrauEnvioSchema = z.object({
  cargoId: z.string().trim().max(120),
  faixaMinimaCentavos: inteiro(CENTAVOS_MAX),
  faixaMaximaCentavos: inteiro(CENTAVOS_MAX),
  mesesMinimos: inteiro(MESES_MAX),
  treinamentosExigidos: z.array(z.string().trim().min(1).max(120)).max(TREINAMENTOS_MAX),
  notaMinima: inteiro(100)
});

export const carreiraEnvioSchema = z.object({
  nome: z.string().trim().max(NOME_MAX),
  observacao: z
    .string()
    .trim()
    .max(OBSERVACAO_MAX)
    .nullable()
    .transform((v) => (v ? v : null)),
  ativo: z.boolean(),
  degraus: z.array(degrauEnvioSchema).max(DEGRAUS_MAX),
  versao: z.number().int().min(1).nullable()
});

// O que o zod devolve cabe no tipo que a tela manda (se divergirem, não compila).
type Cabe<A extends B, B> = A;
export type CarreiraConferida = Cabe<z.output<typeof carreiraEnvioSchema>, CarreiraEnvio>;
