import { z } from "zod";
import { conferirQuantidade, type SituacaoFicha } from "./ficha-regras.ts";
import { produtoCriacaoSchema, produtoEdicaoSchema } from "./produtos.ts";

// Ficha do Produto de Produção — Etapa 1 (Identidade e Como se pede). Documento do Rodrigo de 02/12/2026, seção 8.1, com as
// respostas às 12 dúvidas (PROJECT_BRAIN/11, P-72). Regras puras usadas pela API e pela tela (React), num lugar só.

export const UNIDADES_FICHA = ["un", "kg"] as const;
export type UnidadeFicha = (typeof UNIDADES_FICHA)[number];
/** Unidade da quantidade individual (gramatura) do cadastro de produtos: a mesma lista do cadastro geral. */
export const MEDIDAS_INDIVIDUAIS = ["UN", "KG", "G", "LT", "ML"] as const;
export type MedidaIndividual = (typeof MEDIDAS_INDIVIDUAIS)[number];
export const MODELOS_PEDIDO = ["estoque", "direto", "estoque_horario"] as const;
export type ModeloPedido = (typeof MODELOS_PEDIDO)[number];
// P-72, resposta 9: pedido por estoque em três modos.
export const MODOS_ESTOQUE = ["automatico", "semiautomatico", "manual"] as const;
export type ModoEstoque = (typeof MODOS_ESTOQUE)[number];

export const AVISO_FICHA_INCOMPLETA = "Para ser mais eficiente, dependemos da conclusão da ficha completa"; // RN11 / E1.34

const texto = (max: number) => z.string().trim().max(max);
const id = texto(80).min(1);
const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora no formato HH:MM");
const positivo = (rotulo: string) =>
  z.number().finite().positive(`${rotulo} deve ser maior que zero`).max(1_000_000, `${rotulo}: valor grande demais`);

/**
 * Ficha do Produto, Bloco B (plano docs/ficha-produto/estrutura-e-processos.md, B3 e B4): o "Como se pede" e o modelo de pedido moram no
 * cadastro do produto (etapa própria do fabricado), nas mesmas tabelas (produtos_regra_pedido, produtos_utensilios, produtos_estoques_horario).
 * A identidade (nome, marca, foto, grupo, gramatura, situação), o setor responsável e o estoque mínimo e máximo são campos do próprio produto
 * e vão no cadastro, não aqui. A Ficha só lê.
 */
export const comoSePedeSchema = z
  .object({
    // O papel do produto (final ou base, pelo grupo do cadastro): o servidor confere com o do produto. Diz se há modelo de pedido.
    papel: z.enum(["final", "base"]),
    // Como fica pronto
    // Todos os processos por que o produto passa, na ordem da produção (Zé, 11/12/2026: vários, e todos viram etapas da Ficha Técnica).
    processoIds: z.array(id).max(30).default([]),
    // O processo do equipamento principal (E1.10): o primeiro da lista que o equipamento faz (o servidor acerta).
    processoId: id.nullable().default(null),
    montagem: z.boolean().default(false), // sem equipamento (P-72 resposta 2)
    equipamentoId: id.nullable().default(null), // E1.11 — equipamento principal
    // E1.12/E1.13: quanto cabe em cada utensílio, em un ou kg POR utensílio (documento da Ficha). A unidade do pedido é a do utensílio do mínimo.
    utensilios: z
      .array(z.object({ utensilioId: id, quantidade: positivo("Quantidade no utensílio"), unidade: z.enum(UNIDADES_FICHA).default("un") }))
      .max(30)
      .default([]),
    capacidadeHora: positivo("Capacidade por hora").nullable().default(null), // E1.14 (contínuo)
    baseDoEstoque: z.boolean().nullable().default(null), // montado: a base com equipamento vem do estoque?
    baseProdutoId: id.nullable().default(null), // montado: base feita na hora (herda o ciclo dela)
    // Quantidade do pedido
    unidade: z.enum(UNIDADES_FICHA).default("un"), // por ciclo: a do utensílio do mínimo (o servidor confere); contínuo: a da capacidade por hora
    minimo: positivo("Pedido mínimo").nullable().default(null), // E1.20
    utensilioPadraoId: id.nullable().default(null), // E1.20
    multiplo: z.boolean().default(true), // E1.21
    maximo: positivo("Pedido máximo").nullable().default(null), // E1.22
    // Modelo de pedido e tempo (só o final; o base é pedido pela ficha do final que o usa)
    modelo: z.enum(MODELOS_PEDIDO).nullable().default(null), // E1.30
    modoEstoque: z.enum(MODOS_ESTOQUE).nullable().default(null), // P-72 resposta 9
    // P-76 (call de 04/12): no "pede ao estoque", de quanto em quanto a loja pede ao estoque (null = de 1 em 1).
    pedidoLoja: positivo("Pedido da loja").nullable().default(null),
    // P-92 (chamada de 11/12/2026): o 2º bloco do pede ao estoque, quando a loja pede ao estoque: os dias da semana (0 = domingo … 6 = sábado,
    // até 7) e o horário. Vazio = sem horário combinado.
    diasLoja: z.array(z.number().int().min(0).max(6)).max(7).default([]),
    horarioLoja: hora.nullable().default(null),
    janelaInicio: hora.nullable().default(null), // E1.33 (vazio = da abertura ao fechamento)
    janelaFim: hora.nullable().default(null),
    horarioLimite: hora.nullable().default(null), // E1.34 manual enquanto a ficha não tem o tempo de processo
    // E1.32: quais estoques de horário atendem o produto (modelo 3), com a quantidade fixa diária (EH.04) e o horário limite (EH.05).
    estoquesHorario: z
      .array(z.object({ estoqueId: id, quantidadePadrao: positivo("Quantidade fixa diária").nullable().default(null), horarioLimite: hora.nullable().default(null) }))
      .max(20)
      .default([])
  })
  .superRefine((f, ctx) => {
    const erro = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (!f.montagem && !f.processoId && !f.processoIds.length) erro("processoIds", "Escolha como o produto fica pronto");
    if (new Set(f.processoIds).size !== f.processoIds.length) erro("processoIds", "Processo repetido");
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
    // D1 (Bloco D, 11/12/2026): a base trabalha com estoque (repõe pelo mínimo e máximo ou pela cascata) ou é produzida direto (sai junto do
    // pedido dos produtos que a usam). Vazio = como era antes (com cascata, estoque; sem, direto). O estoque de horário é só da loja.
    if (f.papel === "base" && f.modelo === "estoque_horario") erro("modelo", "A base trabalha com estoque ou é produzida direto");
    if (f.papel === "final" && !f.modelo) erro("modelo", "Escolha como a loja recebe este produto");
    if (f.papel === "final" && f.modelo === "estoque" && !f.modoEstoque) erro("modoEstoque", "Escolha como sai o pedido ao estoque");
    if (f.modelo !== "estoque" && f.modoEstoque) erro("modoEstoque", "O modo só vale para o pedido ao estoque");
    if (f.modelo !== "estoque" && f.pedidoLoja != null) erro("pedidoLoja", "O pedido da loja ao estoque só vale para o pedido ao estoque");
    if (f.modelo !== "estoque" && (f.diasLoja.length || f.horarioLoja)) erro("diasLoja", "Os dias e o horário da loja só valem para o pedido ao estoque");
    if (new Set(f.diasLoja).size !== f.diasLoja.length) erro("diasLoja", "Dia repetido");
    if (f.horarioLoja && !f.diasLoja.length) erro("diasLoja", "Escolha os dias em que a loja pede ao estoque");
    if ((f.janelaInicio == null) !== (f.janelaFim == null)) erro("janelaFim", "Informe o início e o fim da janela, ou deixe os dois vazios");
    if (f.janelaInicio && f.janelaFim && f.janelaFim <= f.janelaInicio) erro("janelaFim", "O fim da janela deve ser depois do início");
    if (f.modelo === "estoque_horario" && !f.estoquesHorario.length) erro("estoquesHorario", "Escolha ao menos um estoque de horário");
    if (f.modelo !== "estoque_horario" && f.estoquesHorario.length) erro("estoquesHorario", "Estoque de horário só vale para o modelo 3");
    const eh = f.estoquesHorario.map((e) => e.estoqueId);
    if (new Set(eh).size !== eh.length) erro("estoquesHorario", "Estoque de horário repetido");
    // EH.04: a quantidade fixa diária respeita o mínimo e os múltiplos do pedido.
    for (const e of f.estoquesHorario) {
      const aviso = conferirQuantidade(e.quantidadePadrao, { minimo: f.minimo, multiplo: f.multiplo, maximo: f.maximo });
      if (aviso) erro("estoquesHorario", aviso.replace("A quantidade", "A quantidade fixa diária"));
    }
  });
export type ComoSePede = z.infer<typeof comoSePedeSchema>;

/**
 * O que o cadastro de produtos grava além do produto (POST /api/produtos e PUT /api/produtos/item/:id), só no fabricado:
 * - comoSePede: ausente ou null = não mexe (o fabricado pode ser cadastrado e vendido antes de ter o Como se pede: B1);
 * - prazoFicha: B6, AAAA-MM-DD; ausente = não mexe; null = sem prazo.
 */
const extrasDoFabricado = {
  comoSePede: comoSePedeSchema.nullable().optional(),
  prazoFicha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Prazo no formato AAAA-MM-DD").nullable().optional()
};
export const produtoCriacaoComFichaSchema = produtoCriacaoSchema.extend(extrasDoFabricado);
export const produtoEdicaoComFichaSchema = produtoEdicaoSchema.extend(extrasDoFabricado);
export type ProdutoCriacaoComFicha = z.infer<typeof produtoCriacaoComFichaSchema>;
export type ProdutoEdicaoComFicha = z.infer<typeof produtoEdicaoComFichaSchema>;

// As regras puras (sem zod) moram em ficha-regras.ts: o site antigo (dist/producao/ficha-regras.js) usa o mesmo arquivo, gerado.
export * from "./ficha-regras.ts";

/* ---------- Contrato da API (/api/fichas) ---------- */
export type EquipamentoDaFicha = {
  id: string;
  nome: string;
  numero: string | null;
  processoIds: string[];
  modo: "ciclo" | "continuo" | "batida";
  /** Batida (ciclo em peso ou volume, sem utensílio): quanto cabe numa batida, ex.: 40 KG. */
  porBatida: { maximo: number; unidade: string } | null;
  utensilios: { id: string; nome: string; porCiclo: number | null }[];
  /** P-92: equipamento chave (Patrimônio › entra na matriz da ficha técnica). Só ele pode ser o principal do Como se pede. */
  chave: boolean;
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
  situacaoFicha: SituacaoFicha | null;
  /** B6: AAAA-MM-DD ou null. */
  prazoFicha: string | null;
  ativo: boolean;
  /** Já tem o Como se pede (a regra de pedido)? Sem ele não há pedido à produção (RN01). */
  temComoSePede: boolean;
};
/** GET /api/fichas/item/:id: o que a Ficha e a etapa "Como se pede" do cadastro leem. A identidade é a do produto (/api/produtos/item/:id). */
export type FichaResposta = {
  produto: { id: string; codigoInterno: string; nome: string; papel: "final" | "base"; situacaoFicha: SituacaoFicha; prazoFicha: string | null; versao: number };
  /** null: o fabricado ainda não tem o Como se pede. */
  comoSePede: ComoSePede | null;
  versaoRegra: number | null;
};

/** O que a Produção lê de cada fabricado (GET /api/fichas/resumo): a regra de pedido pronta para o motor. */
export type RegraDoResumo = {
  produtoId: string;
  nome: string;
  papel: "final" | "base";
  situacaoFicha: SituacaoFicha;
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
  /** P-76: no "pede ao estoque", de quanto em quanto a loja pede ao estoque (null = de 1 em 1). */
  pedidoLoja: number | null;
  /** P-76: o setor que responde pelo pedido (dá o aval no semiautomático) e o nome dele na árvore de áreas e setores. */
  setorResponsavelId: string | null;
  setorResponsavelNome: string | null;
  /** MER - Produção do Produto (0028): cozinha, local do estoque, conferência e por unidade. null = ainda não configurado. */
  producao: ProducaoDoProduto | null;
  /** Versão da Produção do Produto (para gravar sem sobrescrever outra pessoa). null = ainda não configurado. */
  versaoProducao: number | null;
  /** E1.32: os estoques de horário que atendem o produto (modelo 3). */
  estoquesHorario: EstoqueHorarioDoProduto[];
};

/* ---------- MER - Produção do Produto (plano React, item 2; migration 0028) ---------- */
export const CONFERENCIAS = ["nenhuma", "1", "2"] as const;
export type Conferencia = (typeof CONFERENCIAS)[number];
const porUnidadeSchema = z.record(
  texto(80).min(1),
  z.object({ comEstoque: z.boolean().nullable().default(null), conferencia: z.union([z.literal(""), z.enum(CONFERENCIAS)]).default("") })
);
export const producaoDoProdutoSchema = z.object({
  localProducaoId: id.nullable().default(null), // a cozinha (MER - Locais de Produção)
  localEstoqueId: id.nullable().default(null), // nó da árvore Área › Setor › Subsetor
  conferencia: z.enum(CONFERENCIAS).default("nenhuma"),
  porUnidade: porUnidadeSchema.default({}) // P-71 F4: o que muda por unidade (empresa de Configurações › Empresa)
});
export type ProducaoDoProduto = z.infer<typeof producaoDoProdutoSchema>;
export const producaoDoProdutoEdicaoSchema = z.object({
  producao: producaoDoProdutoSchema,
  // null: o produto ainda não tem a configuração (a primeira gravação a cria).
  versao: z.number().int().positive().nullable()
});

/* ---------- Estoque de horário (documento da Ficha 8.3, EH.01–EH.06; migration 0029) ---------- */
export const FORMAS_ESTOQUE_HORARIO = ["automatico", "manual"] as const; // EH.03
export const REGRAS_SOBRA = ["proximo", "reaproveitamento", "perda"] as const; // EH.06
export const estoqueHorarioSchema = z
  .object({
    nome: texto(60).min(1, "Informe o nome do estoque"), // EH.01
    janelaInicio: hora, // EH.02
    janelaFim: hora,
    forma: z.enum(FORMAS_ESTOQUE_HORARIO),
    regraSobra: z.enum(REGRAS_SOBRA),
    ativo: z.boolean().default(true)
  })
  .refine((e) => e.janelaFim > e.janelaInicio, { path: ["janelaFim"], message: "O fim da janela deve ser depois do início" });
export type EstoqueHorarioEntrada = z.infer<typeof estoqueHorarioSchema>;
export const estoqueHorarioEdicaoSchema = z.object({ estoque: estoqueHorarioSchema, versao: z.number().int().positive() });
export type EstoqueHorario = EstoqueHorarioEntrada & { id: string; versao: number; produtos: number };
export type EstoqueHorarioDoProduto = {
  estoqueId: string;
  nome: string;
  janelaInicio: string;
  janelaFim: string;
  forma: (typeof FORMAS_ESTOQUE_HORARIO)[number];
  regraSobra: (typeof REGRAS_SOBRA)[number];
  ativo: boolean;
  quantidadePadrao: number | null;
  horarioLimite: string | null;
};
