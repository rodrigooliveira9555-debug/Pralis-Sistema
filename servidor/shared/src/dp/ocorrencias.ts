import { z } from "zod";
import { DIAS_MAX, SITUACOES, TEXTO_MAX, TIPOS, type Situacao, type Tipo } from "./ocorrencias-regras.ts";
import { validDate } from "./uniformes-saldo.ts";

// Ocorrências no servidor (DP bloco 08a, migration 0050; SQL aprovado pelo Marco em 08/12/2026). Contrato da API /api/dp/ocorrencias.
// Decisões (Marco, 08/12/2026): a ocorrência não se apaga (só Cancelar, com o histórico de situação e a auditoria); anexos e áudio ficam no
// aparelho até o armazenamento de arquivos (R2); dados médicos (clínica, CID, médico, CRM) vão cifrados e só quem vê saúde lê ou grava;
// o que está no aparelho (cicluz-ocorrencias-v1) é transferido uma vez pelo administrador (o servidor só grava o que não existe).

export * as Regras from "./ocorrencias-regras.ts";

const id = z.string().trim().min(1).max(64);
const data = z.string().refine((v) => validDate(v), "Informe uma data válida.");
const texto = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .default(null)
    .transform((v) => v || null);
const idOpcional = id.nullable().default(null);
const dias = z.number().int("Quantidade de dias inteira.").min(1, "Quantidade de dias a partir de 1.").max(DIAS_MAX).nullable();

export const dadosMedicosSchema = z.object({
  clinica: texto(160),
  cid: texto(10),
  medico: texto(160),
  crm: texto(20)
});
export type DadosMedicos = z.infer<typeof dadosMedicosSchema>;
export const dadosMedicosVazios = (d: DadosMedicos | null | undefined) => !d || !(d.clinica || d.cid || d.medico || d.crm);

const classificacao = {
  matrizLinhaId: idOpcional,
  matrizCategoriaId: idOpcional,
  matrizSubcategoriaId: idOpcional,
  categoriaNome: texto(200),
  subcategoriaNome: texto(200),
  documentoNome: texto(200)
};

export const ocorrenciaSchema = z.object({
  colaboradorId: id,
  tipo: z.enum(TIPOS),
  data,
  dias,
  ...classificacao,
  situacao: z.enum(SITUACOES),
  comunicado: z.boolean(),
  motivo: texto(TEXTO_MAX),
  observacao: texto(TEXTO_MAX),
  // Ausente (quem não vê saúde, ou tela antiga) = mantém o que está gravado; null = apaga.
  dadosMedicos: dadosMedicosSchema.nullable().optional(),
  // Exigências da subcategoria (needsDP / needsLegal da matriz) para a revisão antes da formalização. O tipo já exige o mínimo.
  exigeDp: z.boolean().default(false),
  exigeJuridico: z.boolean().default(false),
  versao: z.number().int().min(1).nullable()
});
export type OcorrenciaEnvio = z.infer<typeof ocorrenciaSchema>;

export const cancelarSchema = z.object({ versao: z.number().int().min(1) });

// Transferência do aparelho (uma vez, administrador). Sem dado médico (o aparelho nunca o guardou).
export const importacaoSchema = z.object({
  ocorrencias: z
    .array(
      z.object({
        id,
        colaboradorId: id,
        tipo: z.enum(TIPOS),
        data,
        dias,
        ...classificacao,
        situacao: z.enum(SITUACOES),
        comunicado: z.boolean(),
        motivo: texto(TEXTO_MAX),
        observacao: texto(TEXTO_MAX),
        criadoEm: z.iso.datetime({ offset: true }).nullable().default(null),
        historico: z
          .array(z.object({ de: z.enum(SITUACOES).nullable(), para: z.enum(SITUACOES), por: z.string().trim().max(200), em: z.iso.datetime({ offset: true }) }))
          .max(200)
          .default([])
      })
    )
    .max(5000)
});
export type ImportacaoEnvio = z.infer<typeof importacaoSchema>;

export type PassagemDeSituacao = { de: Situacao | null; para: Situacao; por: string; em: string };
export type OcorrenciaGravada = {
  id: string;
  colaboradorId: string;
  tipo: Tipo;
  data: string;
  dias: number | null;
  matrizLinhaId: string | null;
  matrizCategoriaId: string | null;
  matrizSubcategoriaId: string | null;
  categoriaNome: string | null;
  subcategoriaNome: string | null;
  documentoNome: string | null;
  situacao: Situacao;
  comunicado: boolean;
  motivo: string | null;
  observacao: string | null;
  // Quem não vê saúde recebe só se há dado médico; quem vê recebe os dados.
  temDadosMedicos: boolean;
  dadosMedicos?: DadosMedicos | null;
  historico: PassagemDeSituacao[];
  versao: number;
  criadoEm: string;
  atualizadoEm: string;
};
export type OcorrenciasResposta = {
  ocorrencias: OcorrenciaGravada[];
  podeEditar: boolean;
  // Editar pessoas + "Dado de saúde" (como nos exames): só assim os dados médicos vêm na resposta.
  podeVerSaude: boolean;
  // "Formalizar suspensão e justa causa" (dp_ocorrencias_confirmar): sempre o DP.
  podeFormalizar: boolean;
};
export type ImportacaoResposta = OcorrenciasResposta & {
  recebidos: number;
  jaExistiam: number;
  semColaborador: number;
  recusados: number;
};
