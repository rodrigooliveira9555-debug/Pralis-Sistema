import { z } from "zod";
import { cpfValido } from "../convites.ts";
import type { AdmissaoResumo } from "./admissao.ts";
import type { PostoDp } from "./postos.ts";

// DES - Simples Colaborador (DP bloco 04a): o cadastro de pessoas no servidor. Decisões do Marco (03/12/2026): um cadastro só
// para candidato e colaborador; contratação e pagamento vêm do posto (não do colaborador); um posto por vez (P-62).
// CPF, WhatsApp e e-mail ficam cifrados no banco (D-02). Exame, período de teste e ativação estão no servidor desde o bloco 05a
// (./admissao.ts); o desligamento também, desde o 05c (./desligamento.ts).

export const SITUACOES_COLABORADOR = ["candidato", "ativo", "inativo", "cancelado"] as const;
export type SituacaoColaborador = (typeof SITUACOES_COLABORADOR)[number];
export const ROTULO_SITUACAO: Record<SituacaoColaborador, string> = {
  candidato: "Candidato",
  ativo: "Ativo",
  inativo: "Inativo",
  cancelado: "Cancelado"
};

// Os turnos que o cadastro simples já oferecia (dist/index.html, DES - Simples Colaborador).
export const TURNOS_COLABORADOR = ["Manhã", "Tarde", "Integral"] as const;

// Mudanças permitidas. Ativar o candidato é a última etapa da admissão (site: Colaboradores Cadastrados); desde o bloco 05a a API
// exige exame admissional APTO, período de teste aprovado e Cadastro Completo (admissao.ts, faltaParaAtivar); cancelado é final (candidato que desistiu ou não foi aprovado) e fica no histórico.
export const MUDANCAS_SITUACAO: Record<SituacaoColaborador, readonly SituacaoColaborador[]> = {
  candidato: ["ativo", "cancelado"],
  ativo: ["inativo"],
  inativo: ["ativo"],
  cancelado: []
};
export const podeMudarSituacao = (de: SituacaoColaborador, para: SituacaoColaborador) => MUDANCAS_SITUACAO[de].includes(para);

const soDigitos = (v: string) => v.replace(/\D/g, "");
const dataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.");

export const whatsappValido = (v: string) => /^\d{10,11}$/.test(soDigitos(v));
export const emailValido = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

export const dadosColaboradorSchema = z.object({
  nome: z.string().trim().min(3, "Informe o nome completo.").max(120),
  cpf: z
    .string()
    .transform(soDigitos)
    .refine(cpfValido, "CPF inválido."),
  whatsapp: z
    .string()
    .transform(soDigitos)
    .refine((v) => /^\d{10,11}$/.test(v), "WhatsApp inválido. Use DDD + número."),
  email: z
    .string()
    .trim()
    .max(120)
    .refine((v) => v === "" || emailValido(v), "E-mail em formato inválido.")
    .transform((v) => (v === "" ? null : v.toLowerCase())),
  nascimento: dataIso,
  turno: z.enum(TURNOS_COLABORADOR, { message: "Selecione o turno." })
});
export type DadosColaborador = z.input<typeof dadosColaboradorSchema>;

// Criar já pode ligar ao posto (a vaga para a qual a pessoa entra); sem posto, o candidato fica no banco de reservas.
export const novoColaboradorSchema = dadosColaboradorSchema.extend({
  postoId: z.string().trim().min(1).max(120).nullable()
});
export type NovoColaborador = z.input<typeof novoColaboradorSchema>;

export const edicaoColaboradorSchema = dadosColaboradorSchema.extend({ versao: z.number().int().min(1) });
export type EdicaoColaborador = z.input<typeof edicaoColaboradorSchema>;

export const situacaoColaboradorSchema = z.object({
  situacao: z.enum(SITUACOES_COLABORADOR),
  versao: z.number().int().min(1)
});

// Trocar de posto encerra o anterior no dia antes do início do novo. postoId nulo = tirar a pessoa do posto (fica sem posto).
export const vinculoPostoSchema = z.object({
  postoId: z.string().trim().min(1).max(120).nullable(),
  inicio: dataIso,
  versao: z.number().int().min(1)
});

export type PostoDoColaborador = {
  postoId: string;
  inicio: string;
  // Dados do posto agora (nulo: o posto saiu do organograma depois do vínculo).
  posto: PostoDp | null;
  localNome: string | null;
};

export type ColaboradorResumo = {
  id: string;
  nome: string;
  situacao: SituacaoColaborador;
  turno: string | null;
  versao: number;
  criadoEm: string;
  posto: PostoDoColaborador | null;
  // Só para quem vê pessoas (pessoas_visualizar / pessoas_editar / administrador). Os outros recebem só nome, situação e posto,
  // que é o que as telas de escolha (uniformes, ocorrências, agenda, lançamentos) usam.
  contato: { cpfMascarado: string; whatsapp: string | null; email: string | null; nascimento: string | null } | null;
  // CPF inteiro só para quem edita pessoas: o aparelho precisa dele no Cadastro Completo e na ConPlus até o bloco 04b.
  cpf: string | null;
  // Período de teste, Cadastro Completo e ativação (bloco 05a), só para quem vê pessoas.
  admissao: AdmissaoResumo | null;
};

export type ColaboradoresResposta = {
  hoje: string;
  podeVer: boolean;
  podeEditar: boolean;
  // Exames e ASO (dado de saúde, bloco 02): editar pessoas + dp_saude_visualizar.
  podeVerSaude: boolean;
  /** Antecedência do aviso de vencimento da experiência (parâmetro do DP aviso_experiencia_dias, P-88). */
  avisoExperienciaDias: number;
  colaboradores: ColaboradorResumo[];
};

export type HistoricoPosto = { postoId: string; inicio: string; fim: string | null; localNome: string | null; cargoNome: string | null };

export const mascararCpf = (cpf: string) => {
  const d = soDigitos(cpf);
  return d.length === 11 ? `•••.${d.slice(3, 6)}.${d.slice(6, 9)}-••` : "—";
};

// Um dia antes (AAAA-MM-DD), para encerrar o posto anterior.
export function diaAnterior(dia: string) {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
