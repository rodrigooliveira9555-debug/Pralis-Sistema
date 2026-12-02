import { z } from "zod";
import { conferirQuantidade } from "./ficha-regras.ts";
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

// As regras puras (sem zod) moram em ficha-regras.ts: o site antigo (dist/producao/ficha-regras.js) usa o mesmo arquivo, gerado.
export * from "./ficha-regras.ts";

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
