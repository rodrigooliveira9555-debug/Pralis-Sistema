import { z } from "zod";
import type { DesligamentoResumo } from "./desligamento.ts";
import type { ContratoExperiencia } from "./experiencia.ts";

// Admissão no servidor (DP bloco 05a, migration 0037). Decisões do Marco (06/12/2026): a trilha é a do site (Cadastro Simples →
// Exame Admissional APTO → Período de Teste aprovado → Cadastro Completo → Colaborador Cadastrado); os 5 tipos de exame ficam no
// servidor (validade, periodicidade e bloqueio no retorno são do bloco 06); arquivos (ASO, documentos) seguem no aparelho até o 05d.
// A aptidão nunca é decidida pelo sistema: é o que o DP registra a partir do ASO.

export const TIPOS_EXAME = ["admissional", "periodico", "retorno", "mudanca_funcao", "demissional"] as const;
export type TipoExame = (typeof TIPOS_EXAME)[number];
export const AGENDAS_EXAME = ["pendente", "agendado", "realizado", "cancelado"] as const;
export type AgendaExame = (typeof AGENDAS_EXAME)[number];
export const RESULTADOS_EXAME = ["aguardando", "apto", "nao_apto"] as const;
export type ResultadoExame = (typeof RESULTADOS_EXAME)[number];

const texto = (max: number) => z.string().trim().max(max);
const dataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.");
const dataOuVazio = z.union([z.literal(""), dataIso]);
const digitos = (max: number) => z.string().regex(new RegExp(`^\\d{0,${max}}$`), "Use só números.");
const momento = z.string().max(40);
export const HORA_EXAME = /^([01]\d|2[0-3]):[0-5]\d$/;

// ASO lançado à mão (recebido físico ou pelo WhatsApp). O arquivo em si fica no aparelho até o bloco 05d: aqui só a referência.
export const asoSchema = z
  .object({
    origem: z.enum(["Físico", "WhatsApp"]),
    arquivo: z
      .object({ id: texto(80).min(1), nome: texto(200), tipo: texto(120), tamanho: z.number().int().min(0).max(50_000_000) })
      .nullable(),
    emitidoEm: dataIso,
    recebidoEm: dataIso,
    medico: texto(80),
    crm: texto(20),
    aptidao: z.enum(["apto", "nao_apto"]),
    proximoPeriodico: dataOuVazio,
    lancadoEm: momento,
    lancadoPor: texto(120),
    conferidoEm: momento.nullable(),
    conferidoPor: texto(120)
  })
  .refine((a) => a.recebidoEm >= a.emitidoEm, "O recebimento do ASO não pode ser anterior à emissão.");
export type Aso = z.infer<typeof asoSchema>;

// O encaminhamento (guia da clínica): cifrado inteiro no banco (contexto "colaboradores.exame").
export const dadosExameSchema = z.object({
  empresa: z.object({ nome: texto(120), cnpj: digitos(14), autorizador: texto(120), telefoneAutorizador: digitos(11) }),
  // Cópia dos dados da pessoa no dia do encaminhamento: o cadastro não é alterado por aqui.
  pessoa: z.object({ nascimento: dataOuVazio, cpf: digitos(11), rg: texto(30), setor: texto(120), cargo: texto(120), admissao: dataOuVazio }),
  mudanca: z.object({ setor: texto(120), cargo: texto(120), cbo: texto(20) }),
  whatsapp: digitos(11),
  complementar: z.enum(["", "SIM", "NÃO", "NÃO SABE"]),
  complementares: z.array(texto(80)).max(30),
  unidade: texto(240),
  encaminhador: z.object({ nome: texto(120), data: dataOuVazio }),
  preparadoEm: momento.nullable(),
  aso: asoSchema.nullable()
});
export type DadosExame = z.infer<typeof dadosExameSchema>;

export const gravacaoExameSchema = z
  .object({
    colaboradorId: z.string().trim().min(1).max(120),
    tipo: z.enum(TIPOS_EXAME, { message: "Selecione o tipo de exame clínico." }),
    agenda: z.enum(AGENDAS_EXAME),
    data: dataIso.nullable(),
    hora: z.string().regex(HORA_EXAME, "Hora inválida (HH:MM).").nullable(),
    resultado: z.enum(RESULTADOS_EXAME),
    dados: dadosExameSchema,
    // null = exame novo; número = a versão que a tela leu.
    versao: z.number().int().min(1).nullable()
  })
  .superRefine((e, ctx) => {
    if (e.agenda === "agendado" && (!e.data || !e.hora)) ctx.addIssue({ code: "custom", message: "Para marcar como Agendado, informe dia e hora." });
    if (e.resultado !== "aguardando" && e.agenda !== "realizado") {
      ctx.addIssue({ code: "custom", message: "Para registrar APTO ou NÃO APTO, o status do agendamento deve ser Realizado." });
    }
  });
export type GravacaoExame = z.input<typeof gravacaoExameSchema>;

export type ExameGravado = {
  id: string;
  colaboradorId: string;
  tipo: TipoExame;
  agenda: AgendaExame;
  data: string | null;
  hora: string | null;
  resultado: ResultadoExame;
  resultadoEm: string | null;
  // Bloco 06: quando vence (próximo periódico); null = sem vencimento (não APTO, demissional ou sem periodicidade).
  venceEm: string | null;
  versao: number;
  criadoEm: string;
  atualizadoEm: string;
  dados: DadosExame;
};
export type ExamesResposta = { hoje: string; exames: ExameGravado[] };

// ---------- Período de Teste ----------

export const gravacaoPeriodoSchema = z
  .object({
    inicio: dataIso,
    fim: dataIso,
    cancelado: z.boolean(),
    observacoes: z.string().trim().max(2000),
    versao: z.number().int().min(1).nullable()
  })
  .refine((p) => p.fim >= p.inicio, "A data final não pode ser anterior à inicial.");

export const decisaoPeriodoSchema = z.object({ decisao: z.enum(["aprovado", "reprovado"]), versao: z.number().int().min(1) });
export type DecisaoPeriodo = z.infer<typeof decisaoPeriodoSchema>["decisao"];

export type PeriodoTeste = {
  inicio: string;
  fim: string;
  dias: number;
  cancelado: boolean;
  observacoes: string;
  decisao: DecisaoPeriodo | null;
  decididoEm: string | null;
  versao: number;
  criadoEm: string;
  atualizadoEm: string;
};

const dia = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
// Dias corridos, contando o primeiro e o último.
export const diasDoPeriodo = (inicio: string, fim: string) => Math.round((dia(fim) - dia(inicio)) / 864e5) + 1;

export type SituacaoPeriodo = "aguardando" | "andamento" | "encerrado" | "aprovado" | "reprovado" | "cancelado";
// O prazo encerrado não aprova ninguém: a decisão é sempre do DP.
export function situacaoPeriodo(p: Pick<PeriodoTeste, "inicio" | "fim" | "cancelado" | "decisao">, hoje: string): SituacaoPeriodo {
  if (p.decisao) return p.decisao;
  if (p.cancelado) return "cancelado";
  if (hoje < p.inicio) return "aguardando";
  return hoje > p.fim ? "encerrado" : "andamento";
}

// ---------- Ativação ----------

export type EtapaParaAtivar = "exame" | "periodo" | "completo";
export const FALTA_PARA_ATIVAR: Record<EtapaParaAtivar, string> = {
  exame: "exame admissional APTO",
  periodo: "Período de Teste aprovado pelo DP",
  completo: "Cadastro Completo concluído"
};
// Candidato só vira colaborador com as três etapas (site: Colaboradores Cadastrados → Ativar). A API confere; a tela só avisa antes.
export function faltaParaAtivar(e: { exameApto: boolean; periodoAprovado: boolean; completo: boolean }): EtapaParaAtivar[] {
  const falta: EtapaParaAtivar[] = [];
  if (!e.exameApto) falta.push("exame");
  if (!e.periodoAprovado) falta.push("periodo");
  if (!e.completo) falta.push("completo");
  return falta;
}

// O que a lista de pessoas mostra da admissão (para quem vê pessoas). Os exames vêm em GET /api/dp/exames, só para quem edita.
// desligamento (bloco 05c): o mais recente da pessoa, de qualquer situação (o cancelado some quando outro começa).
export type AdmissaoResumo = {
  periodoTeste: PeriodoTeste | null;
  completoEm: string | null;
  ativadoEm: string | null;
  desligamento: DesligamentoResumo | null;
  /** Contrato de experiência (0073, P-85): registrado em DES - Contrato de Trabalho. */
  experiencia: ContratoExperiencia | null;
};
