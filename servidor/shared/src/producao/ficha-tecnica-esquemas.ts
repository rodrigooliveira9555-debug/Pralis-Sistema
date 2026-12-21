import { z } from "zod";
import { ACOMPANHAMENTOS_ETAPA, AUTOMATICAS, ESCOPOS_APOIO, MODOS_TEMPO, MODOS_TEMPO_5S, NIVEIS_ETAPA, SENSOS_5S, UNIDADES_CAPACIDADE, type ComponenteEntrada, type FichaTecnicaEntrada } from "./ficha-tecnica-regras.ts";

// Ficha Técnica (Bloco C): os esquemas Zod da entrada (o servidor confere com eles; a tela usa os mesmos tipos). Ficam fora das regras
// (ficha-tecnica-regras.ts) porque as regras também vão para o site (dist/producao/ficha-tecnica.js), sem o Zod.
/* ---------- Entrada (Zod: o mesmo esquema na tela e no servidor) ---------- */
const idLivre = z.string().trim().min(1).max(80);
const numeroOuNulo = z.number().finite().nullable();
const texto = (max: number) => z.string().max(max);
export const itemEstruturaSchema = z.object({
  id: idLivre,
  componenteId: idLivre,
  produtoId: idLivre,
  quantidade: z.number().finite(),
  unidade: z.string().trim().min(1).max(10),
  // P-96 (coluna "Corte" da planilha do Rodrigo): como o ingrediente entra; vazio = nada a dizer.
  corte: z
    .string()
    .trim()
    .max(60, "O corte tem no máximo 60 caracteres.")
    .nullable()
    .optional()
    .transform((v) => (v ? v : null)),
  // P-97, entrega 1: o nome comum do insumo comprado (vazio = produto base).
  ingredienteId: idLivre.nullable().optional().transform((v) => v ?? null)
});
export const etapaFichaSchema = z.object({
  id: idLivre,
  automatica: z.enum(AUTOMATICAS).nullable(),
  processoId: idLivre.nullable(),
  processoAntigo: z.string().max(80).nullable(),
  alvoComponenteId: idLivre.nullable(),
  localId: idLivre.nullable(),
  instrucao: texto(500),
  faixaDe: numeroOuNulo,
  faixaAte: numeroOuNulo,
  gargalo: z.boolean(),
  capacidadeMin: numeroOuNulo,
  capacidadeMax: numeroOuNulo,
  capacidadeUnidade: z.enum(UNIDADES_CAPACIDADE).nullable(),
  tempoMin: z.number().finite(),
  // Demanda de 21/12, entrega 3: o modo do tempo da etapa (sem o campo, por ciclo: a conta de antes).
  tempoModo: z.enum(MODOS_TEMPO).default("por_ciclo"),
  acompanhamento: z.enum(ACOMPANHAMENTOS_ETAPA),
  minutosPresos: numeroOuNulo,
  nivelMinimo: z.enum(NIVEIS_ETAPA).nullable(),
  cargoKey: z.string().max(80).nullable(),
  cargoNome: z.string().max(120).nullable(),
  cargosAlternativos: z.array(z.object({ cargoKey: z.string().max(80), cargoNome: z.string().max(120) })).max(10),
  itens: z.array(idLivre).max(300),
  // P-97, entrega 4: o tempo e o acompanhamento de cada bem (ausentes = sem tempo próprio).
  bens: z
    .array(
      z.object({
        bemId: idLivre,
        papel: z.enum(["equipamento", "utensilio"]),
        principal: z.boolean(),
        tempoMin: z.number().finite().nullable().optional().transform((v) => v ?? null),
        // Demanda de 21/12, entrega 3: "independente" (tela aberta antes da troca) é o fixo de agora.
        tempoModo: z
          .enum([...MODOS_TEMPO, "independente"])
          .nullable()
          .optional()
          .transform((v) => (v === "independente" ? "fixo" : (v ?? null))),
        acompanhamento: z.enum(ACOMPANHAMENTOS_ETAPA).nullable().optional().transform((v) => v ?? null),
        minutosPresos: z.number().finite().nullable().optional().transform((v) => v ?? null),
        juntoAnterior: z.boolean().optional().transform((v) => v ?? false)
      })
    )
    .max(30),
  // P-97, entrega 3: o 5S da etapa (senso, onde, quais bens, tempo fixo ou por ciclo e descrição opcional).
  apoio: z
    .array(
      z.object({
        id: idLivre,
        senso: z.enum(SENSOS_5S),
        tipo: z.string().trim().max(80).nullable().optional().transform((v) => (v ? v : null)),
        escopo: z.enum(ESCOPOS_APOIO),
        tempoMin: z.number().finite(),
        tempoModo: z.enum(MODOS_TEMPO_5S),
        bemIds: z.array(idLivre).max(30)
      })
    )
    .max(20)
});
export const fichaTecnicaEntradaSchema = z.object({
  produtoId: idLivre,
  nome: z.string().trim().min(1).max(60),
  padrao: z.boolean(),
  ativa: z.boolean(),
  rende: z.number().finite(),
  producaoDe: numeroOuNulo,
  producaoAte: numeroOuNulo,
  pesoFinalKg: numeroOuNulo,
  pesoUnitarioG: numeroOuNulo,
  porcaoG: numeroOuNulo,
  estrutura: z.array(itemEstruturaSchema).max(300),
  etapas: z.array(etapaFichaSchema).max(100)
});
export const fichaTecnicaEdicaoSchema = fichaTecnicaEntradaSchema.extend({ versao: z.number().int().positive() });
export const componenteEntradaSchema = z.object({ nome: z.string().trim().min(1).max(40), ativo: z.boolean() });

// O esquema e o tipo das regras têm de ser o mesmo formato (se um mudar sem o outro, o tsc acusa aqui).
const _mesmoFormato: FichaTecnicaEntrada = {} as z.infer<typeof fichaTecnicaEntradaSchema>;
const _mesmoComponente: ComponenteEntrada = {} as z.infer<typeof componenteEntradaSchema>;
void _mesmoFormato;
void _mesmoComponente;