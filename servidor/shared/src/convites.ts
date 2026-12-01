import { z } from "zod";

// Link de cadastro externo do fornecedor (0023, P-29; Zé 30/11/2026). Contrato da parte interna (quem compra) e da página
// pública (o fornecedor, sem login). A página pública só recebe e devolve o mínimo.

const digitos = (s: string) => s.replace(/\D/g, "");
/** CPF com os dois dígitos verificadores certos (e não todos iguais). */
export function cpfValido(valor: string) {
  const d = digitos(valor);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (n: number) => { let s = 0; for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}
/** CNPJ com os dois dígitos verificadores certos (e não todos iguais). */
export function cnpjValido(valor: string) {
  const d = digitos(valor);
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const dv = (n: number) => { const pesos = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; const s = pesos.reduce((a, p, i) => a + p * Number(d[i]), 0); const r = s % 11; return r < 2 ? 0 : 11 - r; };
  return dv(12) === Number(d[12]) && dv(13) === Number(d[13]);
}

/** Quem compra gera o convite: o canal (o aparelho abre o aplicativo) e o prazo (dias úteis ou data e hora). */
export const conviteCriacaoSchema = z.object({
  canal: z.enum(["whatsapp", "email", "sms", "link"]),
  prazo: z.union([
    z.object({ tipo: z.literal("dias-uteis"), dias: z.number().int().min(1).max(30) }),
    z.object({ tipo: z.literal("data"), data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"), hora: z.union([z.literal(""), z.string().regex(/^\d{2}:\d{2}$/)]).default("") })
  ]),
  // Feriados cadastrados no aparelho de quem envia (Configurações › Empresa › Feriados, 01/12/2026): não contam como dia útil do prazo.
  feriados: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data de feriado inválida")).max(500).default([])
}).strict();
export type ConviteCriacao = z.infer<typeof conviteCriacaoSchema>;

const texto = (max: number) => z.string().trim().max(max, `Até ${max} letras.`);
/** O que o fornecedor preenche na página pública. Só o necessário para cotar; o resto quem aprova completa no Compras. */
export const cadastroFornecedorPublicoSchema = z.object({
  tipoPessoa: z.enum(["fisica", "juridica"]),
  categorias: z.array(z.enum(["produto", "servico"])).min(1, "Diga se vende produto, presta serviço ou os dois.").max(2),
  nome: texto(120).min(2, "Escreva o nome."),
  razaoSocial: texto(160).default(""),
  documento: texto(20),
  contatoNome: texto(120).min(2, "Escreva o nome de quem atende."),
  whatsapp: texto(20).refine((v) => digitos(v).length >= 10 && digitos(v).length <= 13, "WhatsApp com DDD."),
  email: z.union([z.literal(""), z.string().trim().max(160).email("E-mail inválido.")]).default(""),
  endereco: z.object({
    cep: texto(9).default(""), logradouro: texto(160).default(""), numero: texto(20).default(""), complemento: texto(80).default(""),
    bairro: texto(80).default(""), cidade: texto(80).default(""), uf: z.union([z.literal(""), z.string().regex(/^[A-Z]{2}$/, "UF com duas letras.")]).default("")
  }).strict().default({ cep: "", logradouro: "", numero: "", complemento: "", bairro: "", cidade: "", uf: "" })
}).strict().superRefine((v, ctx) => {
  if (v.tipoPessoa === "fisica" && !cpfValido(v.documento)) ctx.addIssue({ code: "custom", path: ["documento"], message: "CPF inválido." });
  if (v.tipoPessoa === "juridica" && !cnpjValido(v.documento)) ctx.addIssue({ code: "custom", path: ["documento"], message: "CNPJ inválido." });
});
export type CadastroFornecedorPublico = z.infer<typeof cadastroFornecedorPublicoSchema>;

export type ConviteResposta = {
  id: string; tipo: string; canal: string; situacao: string; criadoEm: string; expiraEm: string; recebidoEm: string;
  /** Só nos convites recebidos (antes da decisão). */
  dados: CadastroFornecedorPublico | null;
};
export const conviteDecisaoSchema = z.object({ aprovar: z.boolean() }).strict();

/**
 * Até quando o link vale. "N dias úteis": até 23:59 (horário de Brasília) do N-ésimo dia de segunda a sexta depois de hoje
 * (pulando os feriados informados pelo aparelho, do cadastro de feriados da empresa, desde 01/12/2026). "Data e hora": até a hora escolhida (sem hora, 23:59).
 * O Brasil não tem horário de verão desde 2019: Brasília é sempre -03:00. Devolve null se a data já passou ou passa de 60 dias.
 */
export function prazoDoConvite(prazo: ConviteCriacao["prazo"], agora: Date, feriados: readonly string[] = []): Date | null {
  const folga = new Set(feriados);
  const BRT = 3 * 3600000;
  if (prazo.tipo === "data") {
    const fim = new Date(`${prazo.data}T${prazo.hora || "23:59"}:59-03:00`);
    if (Number.isNaN(fim.getTime()) || fim <= agora || fim.getTime() - agora.getTime() > 60 * 86400000) return null;
    return fim;
  }
  const dia = new Date(agora.getTime() - BRT); // o "relógio" de Brasília nos campos UTC
  let faltam = prazo.dias;
  while (faltam > 0) {
    dia.setUTCDate(dia.getUTCDate() + 1);
    const semana = dia.getUTCDay();
    if (semana !== 0 && semana !== 6 && !folga.has(dia.toISOString().slice(0, 10))) faltam--;
  }
  const ymd = dia.toISOString().slice(0, 10);
  return new Date(`${ymd}T23:59:59-03:00`);
}
