import { z } from "zod";
import { ACOMPANHAMENTOS_ETAPA, AUTOMATICAS, MODOS_TEMPO, NIVEIS_ETAPA, TAREFAS_SUBETAPA, TIPOS_SUBETAPA, UNIDADES_CAPACIDADE, type ComponenteEntrada, type FichaTecnicaEntrada } from "./ficha-tecnica-regras.ts";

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
  cargoKey: z.string().max(80).nullable(),
  cargoNome: z.string().max(120).nullable(),
  cargosAlternativos: z.array(z.object({ cargoKey: z.string().max(80), cargoNome: z.string().max(120) })).max(10),
  // Demanda de 21/12, entrega 4: as sub-etapas (desenho do Rodrigo, folha 1).
  subetapas: z
    .array(
      z.object({
        id: idLivre,
        tipo: z.enum(TIPOS_SUBETAPA),
        nivel: z.enum(NIVEIS_ETAPA).nullable(),
        tarefas: z.array(z.enum(TAREFAS_SUBETAPA)).max(4),
        tempoMin: z.number().finite(),
        tempoModo: z.enum(MODOS_TEMPO),
        acompanhamento: z.enum(ACOMPANHAMENTOS_ETAPA),
        minutosPresos: numeroOuNulo,
        juntoAnterior: z.boolean(),
        observacao: z.string().trim().max(500).nullable().transform((v) => (v ? v : null)),
        itens: z
          .array(
            z.object({
              bemId: idLivre.nullable(),
              produtoId: idLivre.nullable(),
              estruturaId: idLivre.nullable(),
              quantidade: numeroOuNulo,
              unidade: z.string().trim().max(10).nullable().transform((v) => (v ? v : null)),
              principal: z.boolean()
            })
          )
          .max(60)
      })
    )
    .max(30)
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