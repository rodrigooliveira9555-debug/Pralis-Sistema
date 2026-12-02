import { z } from "zod";
import { nomeTemNumero } from "./produtos.ts";

// Ficha do Produto de Produção — Etapa 1 (Identidade e Como se pede). Documento do Rodrigo de 02/12/2026, seção 8.1, com as
// respostas às 12 dúvidas (PROJECT_BRAIN/11, P-72). Regras puras usadas pela API e pela tela (React), num lugar só.

export const UNIDADES_FICHA = ["un", "kg"] as const;
export type UnidadeFicha = (typeof UNIDADES_FICHA)[number];
export const MODELOS_PEDIDO = ["estoque", "direto", "estoque_horario"] as const;
export type ModeloPedido = (typeof MODELOS_PEDIDO)[number];
// P-72, resposta 9: pedido por estoque em três modos.
export const MODOS_ESTOQUE = ["automatico", "semiautomatico", "manual"] as const;
export type ModoEstoque = (typeof MODOS_ESTOQUE)[number];

export const AVISO_NOME_COM_NUMERO = "Peso e unidade de medida vêm na pergunta seguinte."; // RN03 / E1.02
export const AVISO_FICHA_INCOMPLETA = "Para ser mais eficiente, dependemos da conclusão da ficha completa"; // RN11 / E1.34

const texto = (max: number) => z.string().trim().max(max);
const id = texto(80).min(1);
const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora no formato HH:MM");
const positivo = (rotulo: string) =>
  z.number().finite().positive(`${rotulo} deve ser maior que zero`).max(1_000_000, `${rotulo}: valor grande demais`);
const FOTO_MAX = 200_000; // mesma régua da foto do produto (data URL de 320 px)

export const fichaEtapa1Schema = z
  .object({
    // Bloco A — Identidade
    ativo: z.boolean().default(true), // E1.01
    nome: texto(200).min(1, "Informe o nome do produto").refine((n) => !nomeTemNumero(n), AVISO_NOME_COM_NUMERO), // E1.02
    marca: texto(120).nullable().default(null), // E1.03 (vem com a da empresa; editável)
    foto: z
      .string()
      .max(FOTO_MAX, "A foto está grande demais")
      .regex(/^data:image\/(jpeg|png|webp);base64,/, "Foto inválida")
      .nullable()
      .default(null), // E1.04
    papel: z.enum(["final", "base"]), // P-72 resposta 1: "esse produto é final ou base?" (sem "ambos")
    // Bloco B — Como fica pronto
    processoId: id.nullable().default(null), // E1.10
    montagem: z.boolean().default(false), // sem equipamento (P-72 resposta 2)
    equipamentoId: id.nullable().default(null), // E1.11 — equipamento principal
    utensilios: z.array(z.object({ utensilioId: id, quantidade: positivo("Quantidade no utensílio") })).max(30).default([]), // E1.12/E1.13
    capacidadeHora: positivo("Capacidade por hora").nullable().default(null), // E1.14 (contínuo)
    baseDoEstoque: z.boolean().nullable().default(null), // montado: a base com equipamento vem do estoque?
    baseProdutoId: id.nullable().default(null), // montado: base feita na hora (herda o ciclo dela)
    // Bloco C — Quantidade do pedido
    unidade: z.enum(UNIDADES_FICHA).default("un"),
    minimo: positivo("Pedido mínimo").nullable().default(null), // E1.20
    utensilioPadraoId: id.nullable().default(null), // E1.20
    multiplo: z.boolean().default(true), // E1.21
    maximo: positivo("Pedido máximo").nullable().default(null), // E1.22
    // Bloco D — Modelo de pedido e tempo (só o final; o base é pedido pela ficha do final que o usa)
    modelo: z.enum(MODELOS_PEDIDO).nullable().default(null), // E1.30
    modoEstoque: z.enum(MODOS_ESTOQUE).nullable().default(null), // P-72 resposta 9
    estoqueMin: z.number().finite().nonnegative().nullable().default(null), // E1.31 (o mesmo do produto, fonte única)
    estoqueMax: z.number().finite().nonnegative().nullable().default(null),
    janelaInicio: hora.nullable().default(null), // E1.33 (vazio = da abertura ao fechamento)
    janelaFim: hora.nullable().default(null),
    horarioLimite: hora.nullable().default(null) // E1.34 manual enquanto a ficha não tem o tempo de processo
  })
  .superRefine((f, ctx) => {
    const erro = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (!f.montagem && !f.processoId) erro("processoId", "Escolha como o produto fica pronto");
    if (!f.montagem && !f.equipamentoId) erro("equipamentoId", "Escolha o equipamento");
    if (f.montagem && f.equipamentoId) erro("equipamentoId", "Produto montado não tem equipamento");
    if (!f.montagem && f.minimo == null) erro("minimo", "Escolha o pedido mínimo");
    if (f.montagem && f.baseDoEstoque == null) erro("baseDoEstoque", "Diga se a base vem do estoque ou é feita na hora");
    if (f.montagem && f.baseDoEstoque === false && !f.baseProdutoId) erro("baseProdutoId", "Escolha a base feita na hora");
    const ids = f.utensilios.map((u) => u.utensilioId);
    if (new Set(ids).size !== ids.length) erro("utensilios", "Utensílio repetido");
    if (f.utensilioPadraoId && !ids.includes(f.utensilioPadraoId)) erro("utensilioPadraoId", "O mínimo tem de ser de um utensílio escolhido");
    const q = conferirQuantidade(f.maximo, { minimo: f.minimo, multiplo: f.multiplo, maximo: null });
    if (f.maximo != null && q) erro("maximo", q.replace("A quantidade", "O máximo"));
    if (f.papel === "base" && f.modelo) erro("modelo", "O produto base não é pedido pela loja");
    if (f.papel === "final" && !f.modelo) erro("modelo", "Escolha como a loja recebe este produto");
    if (f.modelo === "estoque" && !f.modoEstoque) erro("modoEstoque", "Escolha como sai o pedido ao estoque");
    if (f.modelo !== "estoque" && f.modoEstoque) erro("modoEstoque", "O modo só vale para o pedido ao estoque");
    if (f.estoqueMin != null && f.estoqueMax != null && f.estoqueMin >= f.estoqueMax) erro("estoqueMax", "O estoque mínimo deve ser menor que o máximo");
    if ((f.janelaInicio == null) !== (f.janelaFim == null)) erro("janelaFim", "Informe o início e o fim da janela, ou deixe os dois vazios");
    if (f.janelaInicio && f.janelaFim && f.janelaFim <= f.janelaInicio) erro("janelaFim", "O fim da janela deve ser depois do início");
  });
export type FichaEtapa1 = z.infer<typeof fichaEtapa1Schema>;
export const fichaEdicaoSchema = z.object({
  ficha: fichaEtapa1Schema,
  versaoProduto: z.number().int().positive(),
  // null: o produto fabricado ainda não tem a Etapa 1 (ex.: os que já existiam antes da Ficha) — a primeira gravação a cria.
  versaoRegra: z.number().int().positive().nullable()
});

/* ---------- Quantidade do pedido (Bloco C) ---------- */

/** E1.20: opções de pedido mínimo geradas pelo E1.13 ("1 ASSADEIRA 70X60 = 30 un"). */
export function opcoesDeMinimo(utensilios: readonly { utensilioId: string; nome: string; quantidade: number }[], unidade: UnidadeFicha) {
  return utensilios
    .filter((u) => u.quantidade > 0)
    .map((u) => ({ utensilioId: u.utensilioId, quantidade: u.quantidade, rotulo: `1 ${u.nome} = ${numero(u.quantidade)} ${unidade}` }));
}

/** RN05 / E1.21: a quantidade respeita o mínimo e, com "múltiplos", sai em múltiplos dele; o máximo pode passar de um ciclo. */
export function conferirQuantidade(
  quantidade: number | null | undefined,
  regra: { minimo: number | null; multiplo: boolean; maximo: number | null }
): string {
  if (quantidade == null) return "";
  if (!(quantidade > 0)) return "A quantidade deve ser maior que zero.";
  if (regra.minimo != null && quantidade < regra.minimo - 1e-9) return `A quantidade não pode ser menor que o mínimo (${numero(regra.minimo)}).`;
  if (regra.minimo != null && regra.multiplo) {
    const vezes = quantidade / regra.minimo;
    if (Math.abs(vezes - Math.round(vezes)) > 1e-6) return `A quantidade sai em múltiplos de ${numero(regra.minimo)} (${numero(regra.minimo)}, ${numero(regra.minimo * 2)}, ${numero(regra.minimo * 3)}…).`;
  }
  if (regra.maximo != null && quantidade > regra.maximo + 1e-9) return `A quantidade não pode passar do máximo (${numero(regra.maximo)}).`;
  return "";
}

/**
 * RN06 / E1.23: quantos ciclos o pedido dá, no utensílio padrão (quantidade ÷ (o que cabe no utensílio × utensílios por ciclo)).
 * Só informa: não arredonda nem sugere completar (a produção monta as fornadas reais, misturando produtos — RN07).
 */
export function ciclosDoPedido(quantidade: number, porUtensilio: number, utensiliosPorCiclo: number): number | null {
  if (!(quantidade > 0) || !(porUtensilio > 0) || !(utensiliosPorCiclo > 0)) return null;
  return quantidade / (porUtensilio * utensiliosPorCiclo);
}
/** Contínuo (E1.14): quantas horas o pedido leva na capacidade por hora. */
export function horasDoPedido(quantidade: number, capacidadeHora: number): number | null {
  if (!(quantidade > 0) || !(capacidadeHora > 0)) return null;
  return quantidade / capacidadeHora;
}
/** Texto de E1.23: "Isso equivale a 1,5 ciclo." / "Isso equivale a 2 ciclos." */
export function textoCiclos(ciclos: number | null): string {
  if (ciclos == null) return "";
  const n = Math.round(ciclos * 100) / 100;
  return `Isso equivale a ${numero(n)} ${n === 1 ? "ciclo" : "ciclos"}.`;
}

/**
 * RN10 / E1.34: horário limite do pedido por leitura reversa (fim da janela − tempo total de processo). Devolve "HH:MM" e se cai
 * no dia anterior; sem tempo (ficha incompleta), null — o horário é manual, com o aviso de RN11.
 */
export function horarioLimite(janelaFim: string, tempoTotalMin: number | null): { hora: string; diaAnterior: boolean } | null {
  if (tempoTotalMin == null || !(tempoTotalMin > 0) || !/^\d{2}:\d{2}$/.test(janelaFim)) return null;
  const [h, m] = janelaFim.split(":").map(Number) as [number, number];
  let total = h * 60 + m - Math.ceil(tempoTotalMin);
  const diaAnterior = total < 0;
  total = ((total % 1440) + 1440) % 1440;
  return { hora: `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`, diaAnterior };
}

/* ---------- Equipamento e utensílios (Bloco B), a partir do Patrimônio ---------- */
type CicloDoBem = { tipo?: unknown; unidade?: unknown; utensilioId?: unknown; maximo?: unknown };
type Equivalencia = { utensilioId?: unknown; quantidade?: unknown };
type BemParaFicha = { id: string; dados: Record<string, unknown> };

const lista = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
/** Equipamento que só tem ciclo contínuo funciona por hora (E1.14); com batida/fornada, por ciclo (E1.12/E1.13). */
export function modoDoEquipamento(bem: BemParaFicha): "ciclo" | "continuo" {
  const ciclos = lista<CicloDoBem>(bem.dados["ciclos"]);
  return ciclos.length > 0 && ciclos.every((c) => c.tipo === "continuo") ? "continuo" : "ciclo";
}
/** 1 deste utensílio = N daquele (equivalência cadastrada em qualquer um dos dois; P-71 F1). */
function fatorUtensilio(deId: string, paraId: string, bens: readonly BemParaFicha[]): number | null {
  if (deId === paraId) return 1;
  const por = (x: string) => bens.find((b) => b.id === x);
  const direto = lista<Equivalencia>(por(deId)?.dados["equivalencias"]).find((e) => e.utensilioId === paraId);
  if (direto && Number(direto.quantidade) > 0) return Number(direto.quantidade);
  const inverso = lista<Equivalencia>(por(paraId)?.dados["equivalencias"]).find((e) => e.utensilioId === deId);
  if (inverso && Number(inverso.quantidade) > 0) return 1 / Number(inverso.quantidade);
  return null;
}
/** Quantos utensílios deste tipo cabem num ciclo do equipamento (ex.: forno turbo = 8 de 70x60 ou 16 de 70x30). */
export function utensiliosPorCiclo(equipamento: BemParaFicha, utensilioId: string, bens: readonly BemParaFicha[]): number | null {
  for (const c of lista<CicloDoBem>(equipamento.dados["ciclos"])) {
    if (c.tipo !== "discreto" || c.unidade !== "UTS" || typeof c.utensilioId !== "string" || !(Number(c.maximo) > 0)) continue;
    const f = fatorUtensilio(c.utensilioId, utensilioId, bens);
    if (f != null) return Math.round(Number(c.maximo) * f * 1000) / 1000;
  }
  return null;
}

const numero = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });

/* ---------- Contrato da API (/api/fichas) ---------- */
export type EquipamentoDaFicha = {
  id: string;
  nome: string;
  numero: string | null;
  processoIds: string[];
  modo: "ciclo" | "continuo";
  utensilios: { id: string; nome: string; porCiclo: number | null }[];
  // RI05: o que falta ao equipamento; pendente não pode ser escolhido na Ficha.
  faltas: string[];
};
export type BaseDaFicha = { id: string; nome: string; minimo: number | null; multiplo: boolean; unidade: UnidadeFicha };
export type OpcoesFicha = {
  tiposProcesso: { id: string; nome: string }[];
  equipamentos: EquipamentoDaFicha[];
  bases: BaseDaFicha[];
  marcaPadrao: string;
};
export type ItemDasFichas = {
  id: string;
  codigoInterno: string;
  nome: string;
  papel: "final" | "base" | null;
  situacaoFicha: "pendente" | "completa" | null;
  ativo: boolean;
  temEtapa1: boolean;
};
export type FichaResposta = {
  produto: { id: string; codigoInterno: string; nome: string; papel: "final" | "base"; situacaoFicha: "pendente" | "completa"; versao: number };
  ficha: FichaEtapa1;
  versaoRegra: number | null;
};

/** O que a Produção lê de cada fabricado (GET /api/fichas/resumo): a regra de pedido pronta para o motor. */
export type RegraDoResumo = {
  produtoId: string;
  nome: string;
  papel: "final" | "base";
  situacaoFicha: "pendente" | "completa";
  montagem: boolean;
  baseDoEstoque: boolean | null;
  baseProdutoId: string | null;
  equipamentoId: string | null;
  unidade: UnidadeFicha;
  minimo: number | null;
  multiplo: boolean;
  maximo: number | null;
  utensilioPadraoId: string | null;
  /** Quanto do produto cabe em 1 utensílio padrão (E1.13). */
  porUtensilio: number | null;
  /** Quantos utensílios padrão cabem num ciclo do equipamento (Patrimônio). */
  utensiliosPorCiclo: number | null;
  capacidadeHora: number | null;
  modelo: ModeloPedido | null;
  modoEstoque: ModoEstoque | null;
};
