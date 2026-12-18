import { z } from "zod";
import * as FR from "../ficha-regras.ts";
import { validarQuantidade, regraDaLoja } from "./producao-dominio.ts";

// MER - Agenda de Produção (P-97, entrega 6, parte 3; 16/12/2026): a loja agenda os pedidos à produção (produtos, repetição, janela).
// As regras moram aqui: a tela React (/novo/producao/agenda) e o servidor (que gera os pedidos agendados) usam as mesmas. A repetição
// é a mesma do Compras (dist/compras/dominio.js › ocorrencias, padrão do calendário RFC 5545), com as contas de data em UTC sobre
// "AAAA-MM-DD": o resultado não depende do fuso do aparelho nem do servidor. A hora é a da loja (America/Sao_Paulo).

export const REPETICOES = [
  ["nunca", "Nunca"],
  ["diaria", "Todo dia"],
  ["semanal", "Toda semana"],
  ["quinzenal", "A cada 2 semanas"],
  ["mensal", "Todo mês"],
  ["anual", "Todo ano"],
  ["personalizada", "Personalizado…"]
] as const;
export const FREQUENCIAS = [
  ["diaria", "Diária"],
  ["semanal", "Semanal"],
  ["mensal", "Mensal"],
  ["anual", "Anual"]
] as const;
export const TERMINOS = [
  ["nunca", "Nunca"],
  ["data", "Na data"],
  ["vezes", "Depois de N vezes"]
] as const;
export const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;
export const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"] as const;
export const ENTREGAS = [
  ["seguinte", "No dia seguinte (pedido na véspera)"],
  ["mesmo", "No mesmo dia"]
] as const;

const horaHM = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Hora no formato HH:MM");
const dataISO = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data no formato AAAA-MM-DD");
export const regraRepeticaoSchema = z.object({
  tipo: z.enum(["nunca", "diaria", "semanal", "quinzenal", "mensal", "anual", "personalizada"]),
  personalizada: z
    .object({
      frequencia: z.enum(["diaria", "semanal", "mensal", "anual"]),
      intervalo: z.number().int().min(1).max(99),
      diasSemana: z.array(z.number().int().min(0).max(6)).max(7).default([]),
      diasMes: z.array(z.number().int().min(1).max(31)).max(31).default([]),
      meses: z.array(z.number().int().min(0).max(11)).max(12).default([])
    })
    .optional()
});
export type RegraRepeticao = z.infer<typeof regraRepeticaoSchema>;
export const terminoSchema = z.object({
  tipo: z.enum(["nunca", "data", "vezes"]),
  data: dataISO.optional(),
  vezes: z.number().int().min(1).max(999).optional()
});
export type Termino = z.infer<typeof terminoSchema>;

/** O que a tela manda ao salvar um agendamento (o servidor dá o id, o status e guarda as exceções). */
export const agendaEntradaSchema = z.object({
  produtoIds: z.array(z.string().trim().min(1).max(80)).min(1, "Marque ao menos um produto.").max(500),
  quantidades: z.record(z.string(), z.number().finite().positive().max(1_000_000)).default({}),
  inicio: dataISO,
  hora: horaHM,
  regra: regraRepeticaoSchema,
  termino: terminoSchema,
  janelaDe: horaHM,
  janelaAte: horaHM,
  entrega: z.enum(["seguinte", "mesmo"]),
  responsavelId: z.string().trim().min(1, "Escolha quem faz o pedido.").max(80),
  unidadeId: z.string().trim().max(80).default("")
});
export type AgendaEntrada = z.infer<typeof agendaEntradaSchema>;
/** Editar: vale a partir de uma data (a série antiga termina na véspera e uma nova continua dela). */
export const agendaEdicaoSchema = agendaEntradaSchema.extend({ versao: z.number().int().positive(), aPartirDe: dataISO.optional() });
export const agendaVersaoSchema = z.object({ versao: z.number().int().positive() });
export const cancelarDataSchema = z.object({ versao: z.number().int().positive(), previsto: dataISO });
export const gerarAgoraSchema = z.object({ previsto: dataISO });

/* ---------- Datas em "AAAA-MM-DD" (contas em UTC: só o dia importa) ---------- */
const lerData = (iso: string): Date => {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(a ?? 1970, (m ?? 1) - 1, d ?? 1));
};
const isoData = (d: Date): string => d.toISOString().slice(0, 10);
export const somarDias = (iso: string, n: number): string => {
  const d = lerData(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return isoData(d);
};
const DIA = 86_400_000;
const diasEntre = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / DIA);
const inicioSemana = (d: Date) => new Date(d.getTime() - d.getUTCDay() * DIA);

type Normalizada = { frequencia: "diaria" | "semanal" | "mensal" | "anual"; intervalo: number; diasSemana: number[]; diasMes: number[]; meses: number[] };
function normalizarRegra(regra: RegraRepeticao | null | undefined, inicio: Date): Normalizada | null {
  const r = regra ?? { tipo: "nunca" as const };
  const base = { intervalo: 1, diasSemana: [inicio.getUTCDay()], diasMes: [inicio.getUTCDate()], meses: [inicio.getUTCMonth()] };
  switch (r.tipo) {
    case "diaria":
      return { ...base, frequencia: "diaria" };
    case "semanal":
      return { ...base, frequencia: "semanal" };
    case "quinzenal":
      return { ...base, frequencia: "semanal", intervalo: 2 };
    case "mensal":
      return { ...base, frequencia: "mensal" };
    case "anual":
      return { ...base, frequencia: "anual" };
    case "personalizada": {
      const p = r.personalizada;
      return {
        frequencia: p?.frequencia ?? "semanal",
        intervalo: Math.max(1, Number(p?.intervalo) || 1),
        diasSemana: p?.diasSemana?.length ? p.diasSemana.map(Number) : base.diasSemana,
        diasMes: p?.diasMes?.length ? p.diasMes.map(Number) : base.diasMes,
        meses: p?.meses?.length ? p.meses.map(Number) : base.meses
      };
    }
    default:
      return null; // nunca
  }
}
function casaComRegra(dia: Date, inicio: Date, r: Normalizada): boolean {
  if (dia < inicio) return false;
  switch (r.frequencia) {
    case "diaria":
      return diasEntre(inicio, dia) % r.intervalo === 0;
    case "semanal": {
      const semanas = Math.round(diasEntre(inicioSemana(inicio), inicioSemana(dia)) / 7);
      return semanas % r.intervalo === 0 && r.diasSemana.includes(dia.getUTCDay());
    }
    case "mensal": {
      const meses = (dia.getUTCFullYear() - inicio.getUTCFullYear()) * 12 + dia.getUTCMonth() - inicio.getUTCMonth();
      return meses % r.intervalo === 0 && r.diasMes.includes(dia.getUTCDate());
    }
    case "anual": {
      const anos = dia.getUTCFullYear() - inicio.getUTCFullYear();
      return anos % r.intervalo === 0 && r.meses.includes(dia.getUTCMonth()) && dia.getUTCDate() === inicio.getUTCDate();
    }
    default:
      return false;
  }
}

export type SerieAgenda = {
  inicio: string;
  hora?: string | null | undefined;
  regra?: RegraRepeticao | Record<string, unknown> | null | undefined;
  termino?: Termino | Record<string, unknown> | null | undefined;
  excecoes?: Record<string, unknown> | null | undefined;
};
export type Ocorrencia = { previsto: string; data: string; hora: string; movida: boolean };
/**
 * Datas geradas pela série, em ordem: término (data ou vezes) e exceções (data cancelada; a "movida" do Compras também é lida).
 * O mesmo resultado de dist/compras/dominio.js › ocorrencias.
 */
export function ocorrencias(agenda: SerieAgenda, opcoes: { limite?: number; desde?: string; ate?: string } = {}): Ocorrencia[] {
  const inicio = lerData(agenda.inicio);
  const hora = agenda.hora || "08:00";
  const limite = opcoes.limite || 12;
  const desde = opcoes.desde ? lerData(opcoes.desde) : inicio;
  const ate = opcoes.ate ? lerData(opcoes.ate) : new Date(desde.getTime() + 366 * 3 * DIA);
  const termino = (agenda.termino ?? { tipo: "nunca" }) as { tipo?: string; data?: string; vezes?: number };
  const fimPorData = termino.tipo === "data" && termino.data ? lerData(termino.data) : null;
  const maxVezes = termino.tipo === "vezes" ? Math.max(1, Number(termino.vezes) || 1) : Infinity;
  const excecoes = (agenda.excecoes ?? {}) as Record<string, { cancelada?: boolean; data?: string; hora?: string } | undefined>;
  const regra = normalizarRegra(agenda.regra as RegraRepeticao | null | undefined, inicio);
  const brutas: string[] = [];
  if (!regra) brutas.push(isoData(inicio));
  else {
    let geradas = 0;
    for (let dia = inicio; dia <= ate && geradas < maxVezes; dia = new Date(dia.getTime() + DIA)) {
      if (fimPorData && dia > fimPorData) break;
      if (casaComRegra(dia, inicio, regra)) {
        brutas.push(isoData(dia));
        geradas++;
      }
    }
  }
  const saida: Ocorrencia[] = [];
  for (const previsto of brutas) {
    const ex = excecoes[previsto];
    if (ex?.cancelada) continue;
    const data = ex?.data ? ex.data : previsto;
    const h = ex?.hora ? ex.hora : hora;
    if (lerData(data) < desde || lerData(data) > ate) continue;
    saida.push({ previsto, data, hora: h, movida: Boolean(ex?.data) });
  }
  saida.sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
  return saida.slice(0, limite);
}

/** "Toda semana", "A cada 2 semanas: Seg, Qua"… */
export function resumoRegra(regra: RegraRepeticao | null | undefined, inicioIso: string): string {
  const r = regra ?? { tipo: "nunca" as const };
  if (r.tipo !== "personalizada") return (REPETICOES.find((x) => x[0] === r.tipo) ?? REPETICOES[0])[1];
  const n = normalizarRegra(r, lerData(inicioIso));
  if (!n) return REPETICOES[0][1];
  const cada = n.intervalo > 1 ? "A cada " + n.intervalo + " " : "Todo(a) ";
  if (n.frequencia === "diaria") return n.intervalo > 1 ? cada + "dias" : "Todo dia";
  if (n.frequencia === "semanal") return cada + (n.intervalo > 1 ? "semanas" : "semana") + ": " + [...n.diasSemana].sort().map((d) => DIAS_SEMANA[d]).join(", ");
  if (n.frequencia === "mensal") return cada + (n.intervalo > 1 ? "meses" : "mês") + ": dia " + [...n.diasMes].sort((a, b) => a - b).join(", ");
  return cada + (n.intervalo > 1 ? "anos" : "ano") + ": " + [...n.meses].sort((a, b) => a - b).map((m) => MESES[m]).join(", ");
}

/* ---------- Quais produtos a loja pode agendar ---------- */
export type RegraDoProduto = NonNullable<Parameters<typeof FR.motivoSemPedido>[1]> & Parameters<typeof FR.regraDaLoja>[0] & { papel?: string | null };
/** '' = pode agendar. Sem o Como se pede ou com a Etapa 1 pendente, não (RN01); o produto base nunca é pedido (P-72 resposta 1). */
export function motivoSemAgenda(nome: string, regra: RegraDoProduto | null | undefined): string {
  const m = FR.motivoSemPedido(nome, regra ?? null);
  if (m) return m;
  if (regra?.papel === "base") return nome + " é produto base: não é pedido à produção (sai da ficha técnica dos produtos que o usam).";
  return "";
}

/** Mensagem do primeiro problema do agendamento ('' = em ordem). A ficha incompleta entra (B7): o pedido nasce "para fazer". */
export function validarAgenda(
  a: AgendaEntrada,
  { nome, regra, hoje, nova }: { nome: (id: string) => string; regra: (id: string) => RegraDoProduto | null | undefined; hoje: string; nova: boolean }
): string {
  if (!a.produtoIds.length) return "Marque ao menos um produto.";
  if (!a.inicio || !a.hora) return "Informe a data e a hora do primeiro pedido.";
  if (!a.janelaDe || !a.janelaAte) return "Informe a janela de demanda (de … até …).";
  if (a.janelaAte <= a.janelaDe) return "O fim da janela de demanda deve ser depois do início.";
  if (!a.responsavelId) return "Escolha quem faz o pedido.";
  if (a.termino.tipo === "data" && (!a.termino.data || a.termino.data < a.inicio)) return "O término não pode ser antes do início.";
  if (nova && a.inicio < hoje) return "A data do primeiro pedido não pode estar no passado.";
  if (new Set(a.produtoIds).size !== a.produtoIds.length) return "Um produto aparece duas vezes.";
  for (const id of a.produtoIds) {
    const r = regra(id);
    const motivo = motivoSemAgenda(nome(id), r);
    if (motivo) return motivo;
    const q = a.quantidades[id];
    if (q != null) {
      const m = validarQuantidade(q, r ? regraDaLoja(r) : null);
      if (m) return nome(id) + ": " + m;
    }
  }
  return "";
}

/**
 * Datas da agenda que já chegaram (data e hora da loja até agora) e ainda não viraram pedido. O "agora" é da loja:
 * { data: "AAAA-MM-DD", hora: "HH:MM" } em America/Sao_Paulo. Até 400 por vez, como antes.
 */
export function datasVencidas(agenda: SerieAgenda, feitas: ReadonlySet<string>, agora: { data: string; hora: string }): Ocorrencia[] {
  return ocorrencias(agenda, { ate: agora.data, limite: 400 }).filter((o) => !feitas.has(o.previsto) && o.data + o.hora <= agora.data + agora.hora);
}
/** Dia em que o pedido da data é entregue: o seguinte (pedido na véspera) ou o mesmo. */
export const entregaDoPedido = (agenda: { entrega: string }, data: string): string => (agenda.entrega === "seguinte" ? somarDias(data, 1) : data);
