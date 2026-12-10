// Capacitação (DP bloco 15.1, migration 0061): os esquemas do servidor. As regras e os tipos ficam em treinamentos-regras.ts (sem
// zod, a tela importa de lá); aqui o zod confere o formato do que chega, e os tipos dele batem com os de lá (satisfies abaixo).
import { z } from "zod";
import {
  ALTERNATIVA_MAX,
  ALTERNATIVAS_MAX,
  CARGOS_MAX,
  DESCRICAO_MAX,
  ENUNCIADO_MAX,
  PERGUNTAS_MAX,
  TITULO_MAX,
  VIDEO_MAX,
  type RegistroEnvio,
  type TreinamentoEnvio
} from "./treinamentos-regras.ts";

export * from "./treinamentos-regras.ts";

const texto = (max: number) => z.string().trim().max(max);

export const perguntaSchema = z.object({
  id: z.string().trim().min(1).max(60),
  enunciado: texto(ENUNCIADO_MAX),
  alternativas: z.array(texto(ALTERNATIVA_MAX)).max(ALTERNATIVAS_MAX),
  correta: z.number().int().min(0)
});

export const treinamentoEnvioSchema = z.object({
  titulo: texto(TITULO_MAX),
  descricao: texto(DESCRICAO_MAX)
    .nullable()
    .transform((v) => (v ? v : null)),
  videoUrl: texto(VIDEO_MAX),
  cargos: z.array(z.string().trim().min(1).max(60)).max(CARGOS_MAX),
  perguntas: z.array(perguntaSchema).max(PERGUNTAS_MAX),
  ativo: z.boolean(),
  versao: z.number().int().min(1).nullable()
});

export const registroEnvioSchema = z.object({
  colaboradorId: z.string().trim().min(1).max(120),
  treinamentoId: z.string().trim().min(1).max(120),
  versao: z.number().int().min(1),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  respostas: z
    .array(z.object({ perguntaId: z.string().trim().min(1).max(60), escolhida: z.number().int().min(0) }))
    .max(PERGUNTAS_MAX)
});

// O que o zod devolve cabe no tipo que a tela manda (se divergirem, não compila).
type Cabe<A extends B, B> = A;
export type TreinamentoConferido = Cabe<z.output<typeof treinamentoEnvioSchema>, TreinamentoEnvio>;
export type RegistroConferido = Cabe<z.output<typeof registroEnvioSchema>, RegistroEnvio>;
