import { sql } from "drizzle-orm";
import { check, date, foreignKey, index, numeric, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { usuarioAutenticacao } from "./autenticacao.ts";
import { empresas } from "./cadastro.ts";

// Avaliação do setor (DP bloco 14c, itens 14.6 e 14.7; 0064, SQL aprovado pelo Marco em 10/12/2026). Fonte: conversa de 03/12,
// §22–23 (L420–441) e Fase 9 (L1127–1129). Quem está no setor avalia os bens nos 4 estados (funciona, parcial, não funciona,
// faltando) e aponta insumos faltando. Tudo que não for "funciona" vira pendência; o DP ou o gerente confirma: bem parcial ou
// parado abre a manutenção (com o prazo escolhido) no Patrimônio, bem faltando vira aquisição com prazo, insumo vira pedido urgente
// em Compras. Nada sai sozinho. local_id, bem_id e produto_id sem FK: locais é projeção refeita e excluir um bem ou produto não
// pode travar nem apagar o histórico (o nome fica retratado em `nome`).
export const dpAvaliacoesSetor = pgTable(
  "dp_avaliacoes_setor",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    id: uuid("id").notNull().defaultRandom(),
    localId: text("local_id").notNull(),
    avaliadoPor: text("avaliado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id),
    avaliadoEm: timestamp("avaliado_em", { withTimezone: true }).notNull().defaultNow(),
    observacao: text("observacao").notNull().default("")
  },
  (t) => [
    primaryKey({ name: "dp_avaliacoes_setor_pk", columns: [t.empresaId, t.id] }),
    check("dp_avaliacoes_setor_observacao_check", sql`char_length(${t.observacao}) <= 500`),
    index("dp_avaliacoes_setor_local_idx").on(t.empresaId, t.localId, t.avaliadoEm)
  ]
);

export const dpAvaliacoesSetorItens = pgTable(
  "dp_avaliacoes_setor_itens",
  {
    empresaId: uuid("empresa_id").notNull(),
    id: uuid("id").notNull().defaultRandom(),
    avaliacaoId: uuid("avaliacao_id").notNull(),
    tipo: text("tipo").notNull(),
    bemId: text("bem_id"),
    produtoId: text("produto_id"),
    nome: text("nome").notNull(),
    estado: text("estado"),
    motivo: text("motivo"),
    detalhe: text("detalhe").notNull().default(""),
    sugestao: text("sugestao").notNull().default(""),
    quantidade: numeric("quantidade", { precision: 12, scale: 3 }),
    situacao: text("situacao").notNull(),
    prazo: date("prazo", { mode: "string" }),
    manutencaoId: text("manutencao_id"),
    solicitacaoRef: text("solicitacao_ref"),
    decididoPor: text("decidido_por").references(() => usuarioAutenticacao.id),
    decididoEm: timestamp("decidido_em", { withTimezone: true }),
    motivoDescarte: text("motivo_descarte").notNull().default("")
  },
  (t) => [
    primaryKey({ name: "dp_avaliacoes_setor_itens_pk", columns: [t.empresaId, t.id] }),
    foreignKey({
      name: "dp_avaliacoes_setor_itens_avaliacao_fk",
      columns: [t.empresaId, t.avaliacaoId],
      foreignColumns: [dpAvaliacoesSetor.empresaId, dpAvaliacoesSetor.id]
    }),
    check(
      "dp_avaliacoes_setor_itens_tipo_check",
      sql`(${t.tipo} = 'bem' AND ${t.produtoId} IS NULL AND ${t.quantidade} IS NULL AND ${t.estado} IN ('funciona', 'parcial', 'nao_funciona', 'faltando') AND (${t.bemId} IS NOT NULL OR ${t.estado} = 'faltando')) OR (${t.tipo} = 'insumo' AND ${t.bemId} IS NULL AND ${t.estado} IS NULL AND ${t.motivo} IS NULL AND ${t.quantidade} > 0)`
    ),
    check(
      "dp_avaliacoes_setor_itens_motivo_check",
      sql`${t.motivo} IS NULL OR ${t.motivo} IN ('falta_peca', 'defeito_desgaste', 'limpeza_manutencao', 'uso_inadequado')`
    ),
    check(
      "dp_avaliacoes_setor_itens_situacao_check",
      sql`${t.situacao} IN ('ok', 'pendente', 'confirmada', 'descartada') AND ((${t.situacao} = 'ok') = (${t.tipo} = 'bem' AND ${t.estado} = 'funciona')) AND ((${t.decididoEm} IS NULL) = (${t.situacao} IN ('ok', 'pendente'))) AND ((${t.decididoPor} IS NULL) = (${t.decididoEm} IS NULL))`
    ),
    check(
      "dp_avaliacoes_setor_itens_textos_check",
      sql`char_length(btrim(${t.nome})) BETWEEN 1 AND 200 AND char_length(${t.detalhe}) <= 500 AND char_length(${t.sugestao}) <= 500 AND char_length(${t.motivoDescarte}) <= 500`
    ),
    index("dp_avaliacoes_setor_itens_avaliacao_idx").on(t.empresaId, t.avaliacaoId),
    index("dp_avaliacoes_setor_itens_pendentes_idx").on(t.empresaId, t.situacao).where(sql`${t.situacao} = 'pendente'`)
  ]
);
