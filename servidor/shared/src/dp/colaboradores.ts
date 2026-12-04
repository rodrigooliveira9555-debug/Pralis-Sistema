import { z } from "zod";
import { cpfValido } from "../convites.ts";
import type { PostoDp } from "./postos.ts";

// DES - Simples Colaborador (DP bloco 04a): o cadastro de pessoas no servidor. Decisões do Marco (03/12/2026): um cadastro só
// para candidato e colaborador; contratação e pagamento vêm do posto (não do colaborador); um posto por vez (P-62).
// CPF, WhatsApp e e-mail ficam cifrados no banco (D-02). As etapas da admissão (exame, período de teste, cadastro completo,
// desligamento) continuam no aparelho até o bloco 05.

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

// Mudanças permitidas. Ativar o candidato é a última etapa da admissão (site: Colaboradores Cadastrados, que confere exame, período
// de teste e cadastro completo); cancelado é final (candidato que desistiu ou não foi aprovado) e fica no histórico.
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
};

export type ColaboradoresResposta = { hoje: string; podeVer: boolean; podeEditar: boolean; colaboradores: ColaboradorResumo[] };

export type HistoricoPosto = { postoId: string; inicio: string; fim: string | null; localNome: string | null; cargoNome: string | null };

export const mascararCpf = (cpf: string) => {
  const d = soDigitos(cpf);
  return d.length === 11 ? `•••.${d.slice(3, 6)}.${d.slice(6, 9)}-••` : "—";
};

export const formatarCpf = (cpf: string) => {
  const d = soDigitos(cpf).slice(0, 11);
  return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
};

export const formatarWhatsapp = (v: string) => {
  const d = soDigitos(v).slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  const meio = d.length === 11 ? 7 : 6;
  return `(${d.slice(0, 2)}) ${d.slice(2, meio)}-${d.slice(meio)}`;
};

export const ROTULO_CONTRATACAO: Record<string, string> = { clt: "CLT", prestador: "Prestador" };
export const ROTULO_PAGAMENTO: Record<string, string> = {
  mensalista: "Mensalista",
  horista: "Horista",
  parcial: "Tempo parcial",
  intermitente: "Intermitente",
  hora: "Por hora",
  dia: "Por dia",
  mes: "Por mês",
  servico: "Por serviço"
};

// O que vem do posto e o que falta, sem inventar valor (aceite do bloco 04: "vincular a um posto mostra o que falta").
export type ItemHerdado = { rotulo: string; valor: string | null; falta: string | null };

export function herdadoDoPosto(vinculo: PostoDoColaborador | null): ItemHerdado[] {
  if (!vinculo) return [{ rotulo: "Posto", valor: null, falta: "Sem posto: escolha a vaga para herdar cargo, lugar e horário." }];
  const p = vinculo.posto;
  if (!p) return [{ rotulo: "Posto", valor: null, falta: "O posto saiu do Organograma. Escolha outro." }];
  return [
    { rotulo: "Cargo", valor: p.cargoNome, falta: p.cargoNome ? null : "Cargo fora do cadastro de cargos." },
    { rotulo: "Lugar", valor: vinculo.localNome, falta: vinculo.localNome ? null : "Lugar fora do organograma." },
    { rotulo: "Horário", valor: p.horarioNome, falta: p.horarioNome ? null : "Posto sem horário: defina em Editar cargo, no Organograma." },
    { rotulo: "Contratação", valor: ROTULO_CONTRATACAO[p.contratacao] ?? p.contratacao, falta: null },
    { rotulo: "Pagamento", valor: ROTULO_PAGAMENTO[p.pagamento] ?? p.pagamento, falta: null }
  ];
}

// Um dia antes (AAAA-MM-DD), para encerrar o posto anterior.
export function diaAnterior(dia: string) {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
