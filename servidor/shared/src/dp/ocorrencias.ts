import { z } from "zod";
import * as A from "./ocorrencias-aviso.ts";
import * as C from "./ocorrencias-catalogo.ts";
import { DIAS_MAX, SITUACOES, TEXTO_MAX, TIPOS, type Situacao, type Tipo } from "./ocorrencias-regras.ts";
import { validDate } from "./uniformes-saldo.ts";

// Ocorrências no servidor (DP bloco 08a, migration 0050; SQL aprovado pelo Marco em 08/12/2026). Contrato da API /api/dp/ocorrencias.
// Decisões (Marco, 08/12/2026): a ocorrência não se apaga (só Cancelar, com o histórico de situação e a auditoria); anexos e áudio ficam no
// aparelho até o armazenamento de arquivos (R2); dados médicos (clínica, CID, médico, CRM) vão cifrados e só quem vê saúde lê ou grava;
// o que está no aparelho (cicluz-ocorrencias-v1) é transferido uma vez pelo administrador (o servidor só grava o que não existe).

export * as Regras from "./ocorrencias-regras.ts";
export * as Catalogo from "./ocorrencias-catalogo.ts";
export * as Aviso from "./ocorrencias-aviso.ts";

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
  // Exigências da linha do catálogo para a revisão antes da formalização. Desde o 08c o servidor usa as da linha gravada; estas só valem
  // antes da transferência do catálogo (ou na correção da ocorrência antiga cuja linha ficou fora dela). O tipo já exige o mínimo.
  exigeDp: z.boolean().default(false),
  exigeJuridico: z.boolean().default(false),
  // Aviso de ausência (09a, 0057): só na falta. Hora local da loja, sem fuso. Exceção grave = marcada pelo gestor, com justificativa.
  // excecaoGrave ausente (tela de antes) = mantém o aviso gravado, como o dado médico; a tela nova manda sempre os cinco.
  avisoEm: z.string().refine(A.dataHoraValida, "Data e hora do aviso inválidas.").nullable().optional(),
  avisoCanal: z.enum(A.CANAIS).nullable().optional(),
  // WhatsApp pela Evolution (TESTE, 10/12/2026): a mensagem recebida que é o aviso. Com ela, o servidor fixa avisoEm na hora em que a
  // mensagem chegou e o canal em WhatsApp (o que a tela mandar nesses dois campos não vale). Ausente = mantém o gravado.
  avisoMensagemId: z.string().uuid().nullable().optional(),
  entradaPrevista: z.string().refine(A.horaValida, "Hora da entrada prevista inválida.").nullable().optional(),
  excecaoGrave: z.boolean().optional(),
  excecaoJustificativa: z
    .string()
    .trim()
    .max(A.JUSTIFICATIVA_MAX)
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : v || null)),
  // Atestado pendente (09b, 0058): só na falta. O prazo não vem da tela: o servidor fixa na ciência (atestado_prazo_h vigente).
  // atestadoCienciaEm ausente (tela de antes) = mantém o que está gravado; a tela nova manda sempre os três.
  atestadoCienciaEm: z.string().refine(A.dataHoraValida, "Data e hora da ciência do prazo inválidas.").nullable().optional(),
  atestadoCienciaCanal: z.enum(A.CANAIS).nullable().optional(),
  atestadoEntregueEm: z.string().refine(A.dataHoraValida, "Data e hora da entrega do atestado inválidas.").nullable().optional(),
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
  avisoEm: string | null;
  avisoCanal: A.Canal | null;
  avisoMensagemId: string | null;
  entradaPrevista: string | null;
  excecaoGrave: boolean;
  excecaoJustificativa: string | null;
  atestadoCienciaEm: string | null;
  atestadoCienciaCanal: A.Canal | null;
  atestadoPrazoEm: string | null;
  atestadoEntregueEm: string | null;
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

// ---------- Catálogo DES - Tipos de Ocorrência e escada (DP bloco 08c, 0053) ----------
const linhaCatalogo = {
  tipo: z.enum(TIPOS),
  grupo: z.enum(C.GRUPOS),
  nivel: z.enum(C.NIVEIS).nullable(),
  categoriaId: id,
  categoriaNome: z.string().trim().min(1).max(200),
  subcategoriaId: idOpcional,
  subcategoriaNome: texto(200),
  documentoId: idOpcional,
  exigeDp: z.boolean(),
  exigeJuridico: z.boolean(),
  orientacao: texto(C.ORIENTACAO_MAX),
  ativo: z.boolean()
};
export const catalogoLinhaSchema = z.object({ ...linhaCatalogo, versao: z.number().int().min(1).nullable() });
export type CatalogoLinhaEnvio = z.infer<typeof catalogoLinhaSchema>;

const passoSchema = z.object({
  passo: z.number().int().min(1).max(C.PASSOS_MAX),
  medida: z.enum(C.MEDIDAS),
  diasMin: z.number().int().min(1).max(30).nullable(),
  diasMax: z.number().int().min(1).max(30).nullable()
});
// versao 0 = a empresa ainda usa a escada padrão (a primeira gravação cria a dela).
export const escalaSchema = z.object({ versao: z.number().int().min(0), passos: z.array(passoSchema).min(1).max(C.PASSOS_MAX) });
export type EscalaEnvio = z.infer<typeof escalaSchema>;

// Transferência do aparelho (cicluz-ocorrencias-catalogo-v1), uma vez, pelo administrador.
export const catalogoImportacaoSchema = z.object({
  linhas: z.array(z.object({ id, ...linhaCatalogo })).max(2000)
});
export type CatalogoImportacaoEnvio = z.infer<typeof catalogoImportacaoSchema>;

export type CatalogoLinha = z.infer<z.ZodObject<typeof linhaCatalogo>> & {
  id: string;
  versao: number;
  atualizadoEm: string;
};
export type EscalaDoNivel = { passos: C.Passo[]; versao: number; padrao: boolean };
export type CatalogoResposta = {
  linhas: CatalogoLinha[];
  escala: Record<C.NivelPunicao, EscalaDoNivel>;
  // Parâmetros do DP vigentes hoje: período da reincidência por nível (meses) e o limite da imediatidade (dias).
  periodos: Record<C.NivelPunicao, number>;
  imediatidadeDias: number;
  // 09a: antecedência mínima do aviso de falta (minutos antes da entrada), vigente hoje.
  avisoFaltaMin: number;
  // 09b: horas para entregar o atestado depois da ciência, vigente hoje (o prazo de cada falta é fixado pelo servidor na ciência).
  atestadoPrazoH: number;
  hoje: string;
  podeEditar: boolean;
  podeEditarEscala: boolean;
};
export type CatalogoImportacaoResposta = CatalogoResposta & { recebidos: number; jaExistiam: number; recusados: number };
