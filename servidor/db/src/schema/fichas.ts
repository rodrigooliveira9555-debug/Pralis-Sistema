import { sql } from "drizzle-orm";
import { boolean, check, foreignKey, integer, numeric, pgTable, primaryKey, text, time, timestamp, uuid } from "drizzle-orm/pg-core";
import { patrimonioBens, tiposProcesso } from "./patrimonio.ts";
import { produtos } from "./produtos.ts";

// Ficha do Produto de Produção — Etapa 1 (passo 4; migration 0026, SQL aprovado pelo Zé em 02/12/2026).
// Uma regra de pedido por produto fabricado e os utensílios que ele usa. O estoque mínimo e máximo (E1.31) NÃO vira coluna:
// é o do produto (dados.estoqueMin/estoqueMax), fonte única decidida na P-71 (b).
export const produtosRegraPedido = pgTable(
  "produtos_regra_pedido",
  {
    empresaId: uuid("empresa_id").notNull(),
    produtoId: text("produto_id").notNull(),
    processoId: text("processo_id"), // E1.10
    equipamentoId: text("equipamento_id"), // E1.11 — principal; null = só montagem
    baseDoEstoque: boolean("base_do_estoque"), // montado: a base com equipamento vem do estoque → de 1 em 1
    baseProdutoId: text("base_produto_id"), // montado: base feita na hora → herda o ciclo dela
    unidade: text("unidade").notNull().default("un"),
    minimo: numeric("minimo", { precision: 12, scale: 3 }), // E1.20
    utensilioPadraoId: text("utensilio_padrao_id"), // E1.20
    multiplo: boolean("multiplo").notNull().default(true), // E1.21
    maximo: numeric("maximo", { precision: 12, scale: 3 }), // E1.22
    capacidadeHora: numeric("capacidade_hora", { precision: 12, scale: 3 }), // E1.14 contínuo
    modelo: text("modelo"), // E1.30 (null no produto base)
    modoEstoque: text("modo_estoque"),
    janelaInicio: time("janela_inicio"), // E1.33
    janelaFim: time("janela_fim"),
    horarioLimite: time("horario_limite"), // E1.34 manual enquanto a ficha não tem o tempo de processo
    versao: integer("versao").notNull().default(1),
    atualizadoPor: text("atualizado_por"),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).defaultNow()
  },
  (t) => [
    primaryKey({ columns: [t.empresaId, t.produtoId] }),
    foreignKey({ columns: [t.empresaId, t.produtoId], foreignColumns: [produtos.empresaId, produtos.id], name: "produtos_regra_pedido_produto_fk" }),
    foreignKey({ columns: [t.empresaId, t.processoId], foreignColumns: [tiposProcesso.empresaId, tiposProcesso.id], name: "produtos_regra_pedido_processo_fk" }),
    foreignKey({ columns: [t.empresaId, t.equipamentoId], foreignColumns: [patrimonioBens.empresaId, patrimonioBens.id], name: "produtos_regra_pedido_equipamento_fk" }),
    foreignKey({ columns: [t.empresaId, t.utensilioPadraoId], foreignColumns: [patrimonioBens.empresaId, patrimonioBens.id], name: "produtos_regra_pedido_utensilio_fk" }),
    foreignKey({ columns: [t.empresaId, t.baseProdutoId], foreignColumns: [produtos.empresaId, produtos.id], name: "produtos_regra_pedido_base_fk" }),
    check("produtos_regra_pedido_unidade_check", sql`${t.unidade} in ('un', 'kg')`),
    check("produtos_regra_pedido_minimo_check", sql`${t.minimo} is null or ${t.minimo} > 0`),
    check("produtos_regra_pedido_maximo_check", sql`${t.maximo} is null or ${t.minimo} is null or ${t.maximo} >= ${t.minimo}`),
    check("produtos_regra_pedido_capacidade_check", sql`${t.capacidadeHora} is null or ${t.capacidadeHora} > 0`),
    check("produtos_regra_pedido_modelo_check", sql`${t.modelo} is null or ${t.modelo} in ('estoque', 'direto', 'estoque_horario')`),
    check("produtos_regra_pedido_modo_check", sql`${t.modoEstoque} is null or ${t.modoEstoque} in ('automatico', 'semiautomatico', 'manual')`),
    check("produtos_regra_pedido_janela_check", sql`${t.janelaInicio} is null or ${t.janelaFim} is null or ${t.janelaFim} > ${t.janelaInicio}`)
  ]
);

// E1.12 / E1.13: os utensílios do equipamento que o produto usa e quanto cabe em cada um.
export const produtosUtensilios = pgTable(
  "produtos_utensilios",
  {
    empresaId: uuid("empresa_id").notNull(),
    produtoId: text("produto_id").notNull(),
    utensilioId: text("utensilio_id").notNull(),
    quantidade: numeric("quantidade", { precision: 12, scale: 3 }).notNull()
  },
  (t) => [
    primaryKey({ columns: [t.empresaId, t.produtoId, t.utensilioId] }),
    foreignKey({ columns: [t.empresaId, t.produtoId], foreignColumns: [produtosRegraPedido.empresaId, produtosRegraPedido.produtoId], name: "produtos_utensilios_regra_fk" }),
    foreignKey({ columns: [t.empresaId, t.utensilioId], foreignColumns: [patrimonioBens.empresaId, patrimonioBens.id], name: "produtos_utensilios_utensilio_fk" }),
    check("produtos_utensilios_quantidade_check", sql`${t.quantidade} > 0`)
  ]
);
