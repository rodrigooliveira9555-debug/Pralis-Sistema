import { sql } from "drizzle-orm";
import { check, foreignKey, index, integer, pgTable, primaryKey, smallint, text, timestamp, date, uuid } from "drizzle-orm/pg-core";
import { empresas } from "./cadastro.ts";
import { colaboradores } from "./dp.ts";

// Uniformes no servidor (DP bloco 07a, 0041; SQL aprovado pelo Marco em 07/12/2026). Antes tudo ficava só no navegador
// (cicluz-uniformes-v1). A peça em si (nome, grupo, categoria, ícone) continua no cadastro DES - Tipos de Uniforme, que já sincroniza
// (cicluz-uniformes-tipos-v1); aqui ficam o que é da peça para o estoque, o vínculo com o cargo, os lançamentos e as compras.
// Lançamento e compra não se apagam: cancelar mantém o registro e a auditoria guarda o antes e o depois de cada mudança.

// Por peça (uni-NN): estoque inicial, custo para a empresa (CONV L623) e valor de venda (ESP §2.7, base do desconto).
export const uniformePecas = pgTable(
  "uniforme_pecas",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    pecaId: text("peca_id").notNull(),
    estoqueInicial: integer("estoque_inicial"),
    custoCentavos: integer("custo_centavos"),
    vendaCentavos: integer("venda_centavos"),
    // EPI (07d, 0048): nº e validade do CA (Certificado de Aprovação), os dois juntos ou os dois vazios. Vencido só avisa.
    caNumero: text("ca_numero"),
    caValidade: date("ca_validade", { mode: "string" }),
    // Estoque mínimo (11/12/2026, pedido do Marco): com o saldo atual igual ou abaixo dele, a tela avisa "Estoque baixo". Vazio = sem
    // mínimo (não avisa). Só aviso: não bloqueia entrega nem venda.
    estoqueMinimo: integer("estoque_minimo"),
    versao: integer("versao").notNull().default(1),
    atualizadoPor: text("atualizado_por").notNull(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    primaryKey({ columns: [tabela.empresaId, tabela.pecaId] }),
    check(
      "uniforme_pecas_ca_check",
      sql`(${tabela.caNumero} IS NULL AND ${tabela.caValidade} IS NULL) OR (${tabela.caNumero} IS NOT NULL AND ${tabela.caNumero} ~ '^[0-9]{1,6}$' AND ${tabela.caValidade} IS NOT NULL)`
    ),
    check("uniforme_pecas_id_check", sql`${tabela.pecaId} ~ '^uni-[0-9]{2,}$'`),
    check("uniforme_pecas_inicial_check", sql`${tabela.estoqueInicial} IS NULL OR ${tabela.estoqueInicial} >= 0`),
    check("uniforme_pecas_minimo_check", sql`${tabela.estoqueMinimo} IS NULL OR ${tabela.estoqueMinimo} >= 0`),
    check("uniforme_pecas_custo_check", sql`${tabela.custoCentavos} IS NULL OR ${tabela.custoCentavos} > 0`),
    check("uniforme_pecas_venda_check", sql`${tabela.vendaCentavos} IS NULL OR ${tabela.vendaCentavos} > 0`)
  ]
);

// Vínculo cargo × peça ("batalha naval", Rodrigo 19/11/2026): a cabeça por cargo guarda a versão e o nome (para o cargo que sair do
// cadastro continuar aparecendo como "preservado"); uma linha por peça, de 1 a 3. Vazio ou 0 = sem linha.
export const uniformeCargos = pgTable(
  "uniforme_cargos",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    cargoChave: text("cargo_chave").notNull(),
    cargoNome: text("cargo_nome").notNull(),
    versao: integer("versao").notNull().default(1),
    atualizadoPor: text("atualizado_por").notNull(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [primaryKey({ columns: [tabela.empresaId, tabela.cargoChave] })]
);

export const uniformeCargoPecas = pgTable(
  "uniforme_cargo_pecas",
  {
    empresaId: uuid("empresa_id").notNull(),
    cargoChave: text("cargo_chave").notNull(),
    pecaId: text("peca_id").notNull(),
    quantidade: smallint("quantidade").notNull()
  },
  (tabela) => [
    primaryKey({ columns: [tabela.empresaId, tabela.cargoChave, tabela.pecaId] }),
    foreignKey({
      columns: [tabela.empresaId, tabela.cargoChave],
      foreignColumns: [uniformeCargos.empresaId, uniformeCargos.cargoChave],
      name: "uniforme_cargo_pecas_cargo_fk"
    }).onDelete("cascade"),
    check("uniforme_cargo_pecas_qtd_check", sql`${tabela.quantidade} BETWEEN 1 AND 3`)
  ]
);

// Uniformes próprios da vaga (ficha da vaga, 0071; P-81 D5, Marco 10/12/2026): no molde de uniforme_cargos / uniforme_cargo_pecas,
// substituem o kit do cargo para quem está no posto. posto_id sem FK (postos é refeita a cada gravação; a API confere). cargo_chave =
// cargo do posto quando foi gravado: o posto que mudou de cargo não usa este kit (fica guardado).
export const uniformePostos = pgTable(
  "uniforme_postos",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    postoId: text("posto_id").notNull(),
    cargoChave: text("cargo_chave").notNull(),
    versao: integer("versao").notNull().default(1),
    atualizadoPor: text("atualizado_por").notNull(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [primaryKey({ name: "uniforme_postos_pk", columns: [tabela.empresaId, tabela.postoId] })]
);

export const uniformePostoPecas = pgTable(
  "uniforme_posto_pecas",
  {
    empresaId: uuid("empresa_id").notNull(),
    postoId: text("posto_id").notNull(),
    pecaId: text("peca_id").notNull(),
    quantidade: smallint("quantidade").notNull()
  },
  (tabela) => [
    primaryKey({ name: "uniforme_posto_pecas_pk", columns: [tabela.empresaId, tabela.postoId, tabela.pecaId] }),
    foreignKey({
      columns: [tabela.empresaId, tabela.postoId],
      foreignColumns: [uniformePostos.empresaId, uniformePostos.postoId],
      name: "uniforme_posto_pecas_posto_fk"
    }).onDelete("cascade"),
    check("uniforme_posto_pecas_qtd_check", sql`${tabela.quantidade} BETWEEN 1 AND 3`)
  ]
);

// Lançamentos de colaborador: entregue, vendido, devolvido, descartado. colaborador_id nulo só para lançamento antigo, trazido do
// aparelho, de pessoa que não existe no servidor (fica pelo nome, como o "(preservado)" de antes).
export const uniformeMovimentos = pgTable(
  "uniforme_movimentos",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    id: text("id").notNull(),
    tipo: text("tipo").notNull(),
    data: date("data", { mode: "string" }).notNull(),
    colaboradorId: text("colaborador_id"),
    colaboradorNome: text("colaborador_nome").notNull(),
    cargoNome: text("cargo_nome"),
    devolucaoDe: text("devolucao_de"),
    situacao: text("situacao").notNull().default("ativo"),
    // Bloco 07b (0042): entrega acima do máximo do cargo, autorizada por um administrador (quem e por quê), e a data em que o
    // colaborador assinou o termo de responsabilidade da entrega (sem ela, nenhum desconto de uniforme vale — CLT art. 462 §1º).
    excecaoMotivo: text("excecao_motivo"),
    excecaoPor: text("excecao_por"),
    termoAssinadoEm: date("termo_assinado_em", { mode: "string" }),
    versao: integer("versao").notNull().default(1),
    criadoPor: text("criado_por").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    primaryKey({ columns: [tabela.empresaId, tabela.id] }),
    foreignKey({
      columns: [tabela.empresaId, tabela.colaboradorId],
      foreignColumns: [colaboradores.empresaId, colaboradores.id],
      name: "uniforme_movimentos_colaborador_fk"
    }),
    foreignKey({
      columns: [tabela.empresaId, tabela.devolucaoDe],
      foreignColumns: [tabela.empresaId, tabela.id],
      name: "uniforme_movimentos_origem_fk"
    }),
    check("uniforme_movimentos_tipo_check", sql`${tabela.tipo} IN ('entregue','vendido','devolvido','descartado')`),
    check("uniforme_movimentos_situacao_check", sql`${tabela.situacao} IN ('ativo','corrigido','cancelado')`),
    check("uniforme_movimentos_origem_check", sql`${tabela.devolucaoDe} IS NULL OR ${tabela.tipo} = 'devolvido'`),
    check(
      "uniforme_movimentos_excecao_check",
      sql`(${tabela.excecaoMotivo} IS NULL AND ${tabela.excecaoPor} IS NULL) OR (${tabela.tipo} = 'entregue' AND ${tabela.excecaoPor} IS NOT NULL AND ${tabela.excecaoMotivo} IS NOT NULL AND char_length(${tabela.excecaoMotivo}) BETWEEN 10 AND 500)`
    ),
    check("uniforme_movimentos_termo_check", sql`${tabela.termoAssinadoEm} IS NULL OR ${tabela.tipo} = 'entregue'`),
    index("uniforme_movimentos_colaborador_idx").on(tabela.empresaId, tabela.colaboradorId)
  ]
);

export const uniformeMovimentoItens = pgTable(
  "uniforme_movimento_itens",
  {
    empresaId: uuid("empresa_id").notNull(),
    movimentoId: text("movimento_id").notNull(),
    pecaId: text("peca_id").notNull(),
    quantidade: integer("quantidade").notNull(),
    // Só na venda.
    valorUnitarioCentavos: integer("valor_unitario_centavos"),
    // Devolução (bloco 07c, 0047; Marco, 07/12/2026): estado da peça (5 estados da conversa de 03/12 §37), destino da que voltou, motivo
    // (danificado e não devolvido), % e valor SUGERIDOS para apuração (nunca descontados aqui) e a contestação do colaborador.
    // Tudo vazio nas devoluções antigas (07a e as vindas do aparelho), que continuam voltando ao estoque como antes.
    estado: text("estado"),
    destino: text("destino"),
    motivo: text("motivo"),
    percentualSugerido: integer("percentual_sugerido"),
    valorSugeridoCentavos: integer("valor_sugerido_centavos"),
    contestacao: text("contestacao")
  },
  (tabela) => [
    primaryKey({ columns: [tabela.empresaId, tabela.movimentoId, tabela.pecaId] }),
    foreignKey({
      columns: [tabela.empresaId, tabela.movimentoId],
      foreignColumns: [uniformeMovimentos.empresaId, uniformeMovimentos.id],
      name: "uniforme_movimento_itens_movimento_fk"
    }).onDelete("cascade"),
    check("uniforme_movimento_itens_qtd_check", sql`${tabela.quantidade} >= 1`),
    check(
      "uniforme_movimento_itens_valor_check",
      sql`${tabela.valorUnitarioCentavos} IS NULL OR ${tabela.valorUnitarioCentavos} > 0`
    ),
    check(
      "uniforme_movimento_itens_estado_check",
      sql`${tabela.estado} IS NULL OR ${tabela.estado} IN ('novo','seminovo','usado','danificado','nao_devolvido')`
    ),
    check(
      "uniforme_movimento_itens_destino_check",
      sql`${tabela.destino} IS NULL OR ${tabela.destino} IN ('estoque','conserto','descarte','apuracao')`
    ),
    check(
      "uniforme_movimento_itens_devolucao_check",
      // "estado IS NOT NULL" nos dois últimos ramos: sem ele, estado nulo deixa o ramo NULL e o CHECK aceitaria destino sem estado.
      sql`(${tabela.estado} IS NULL AND ${tabela.destino} IS NULL AND ${tabela.motivo} IS NULL AND ${tabela.percentualSugerido} IS NULL AND ${tabela.valorSugeridoCentavos} IS NULL AND ${tabela.contestacao} IS NULL) OR (${tabela.estado} IS NOT NULL AND ${tabela.estado} = 'nao_devolvido' AND ${tabela.destino} IS NULL) OR (${tabela.estado} IS NOT NULL AND ${tabela.estado} <> 'nao_devolvido' AND ${tabela.destino} IS NOT NULL)`
    ),
    check(
      "uniforme_movimento_itens_motivo_check",
      sql`${tabela.estado} NOT IN ('danificado','nao_devolvido') OR (${tabela.motivo} IS NOT NULL AND char_length(${tabela.motivo}) BETWEEN 10 AND 500)`
    ),
    check(
      "uniforme_movimento_itens_sugerido_check",
      sql`(${tabela.percentualSugerido} IS NULL OR ${tabela.percentualSugerido} BETWEEN 0 AND 100) AND (${tabela.valorSugeridoCentavos} IS NULL OR ${tabela.valorSugeridoCentavos} >= 0)`
    )
  ]
);

// Compras de uniforme: entram no mesmo saldo. O fornecedor é o do MER - Fornecedores (Compras), pelo id, com o nome guardado.
export const uniformeCompras = pgTable(
  "uniforme_compras",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    id: text("id").notNull(),
    data: date("data", { mode: "string" }).notNull(),
    fornecedorId: text("fornecedor_id"),
    fornecedorNome: text("fornecedor_nome"),
    whatsapp: text("whatsapp"),
    situacao: text("situacao").notNull().default("ativo"),
    versao: integer("versao").notNull().default(1),
    criadoPor: text("criado_por").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    primaryKey({ columns: [tabela.empresaId, tabela.id] }),
    check("uniforme_compras_situacao_check", sql`${tabela.situacao} IN ('ativo','corrigido','cancelado')`),
    check("uniforme_compras_whatsapp_check", sql`${tabela.whatsapp} IS NULL OR ${tabela.whatsapp} ~ '^[0-9]{10,11}$'`)
  ]
);

export const uniformeCompraItens = pgTable(
  "uniforme_compra_itens",
  {
    empresaId: uuid("empresa_id").notNull(),
    compraId: text("compra_id").notNull(),
    pecaId: text("peca_id").notNull(),
    quantidade: integer("quantidade").notNull(),
    valorUnitarioCentavos: integer("valor_unitario_centavos").notNull()
  },
  (tabela) => [
    primaryKey({ columns: [tabela.empresaId, tabela.compraId, tabela.pecaId] }),
    foreignKey({
      columns: [tabela.empresaId, tabela.compraId],
      foreignColumns: [uniformeCompras.empresaId, uniformeCompras.id],
      name: "uniforme_compra_itens_compra_fk"
    }).onDelete("cascade"),
    check("uniforme_compra_itens_qtd_check", sql`${tabela.quantidade} >= 1`),
    check("uniforme_compra_itens_valor_check", sql`${tabela.valorUnitarioCentavos} > 0`)
  ]
);
