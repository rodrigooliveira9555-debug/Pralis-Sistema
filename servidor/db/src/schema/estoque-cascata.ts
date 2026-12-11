import { sql } from "drizzle-orm";
import { check, foreignKey, index, numeric, pgTable, primaryKey, smallint, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { patrimonioBens } from "./patrimonio.ts";
import { produtos } from "./produtos.ts";

// Estoque em cascata (Bloco D do plano docs/ficha-produto/estrutura-e-processos.md; PDF de 09/12/2026, seção 6.2): os níveis do
// estoque de um produto fabricado, na ordem em que ele anda (1 = congelado → 2 = resfriado…). O nível 1 é alimentado pela produção; cada
// nível seguinte, pelo anterior, em "tempo de alimentação" horas (o descongelamento). Sem linha = um nível só (o estoque de sempre).
// Com cascata são 2 níveis ou mais. O ÚLTIMO nível não guarda mínimo e máximo aqui: são os do produto (dados.estoqueMin/estoqueMax,
// fonte única da P-71 b, os que o Compras e a Produção já leem); por isso o produto de antes passa a ser o último nível sem mudar nada.
export const produtosEstoqueNiveis = pgTable(
  "produtos_estoque_niveis",
  {
    empresaId: uuid("empresa_id").notNull(),
    produtoId: text("produto_id").notNull(),
    id: text("id").notNull(), // fixo: o movimento aponta para ele (a ordem e o nome podem mudar)
    ordem: smallint("ordem").notNull(),
    nome: text("nome").notNull(), // congelado, resfriado…
    minimo: numeric("minimo", { precision: 12, scale: 3 }), // vazio no último nível (vale o do produto)
    maximo: numeric("maximo", { precision: 12, scale: 3 }),
    bemId: text("bem_id"), // Patrimônio: onde fica (ex.: Freezer 2)
    setorId: text("setor_id"), // nó da árvore de áreas e setores (ex.: Cozinha); sem chave estrangeira, como local_id
    tempoAlimentacaoH: numeric("tempo_alimentacao_h", { precision: 6, scale: 2 }), // do nível anterior para este; vazio no nível 1
    atualizadoPor: text("atualizado_por"),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "produtos_estoque_niveis_pk", columns: [t.empresaId, t.produtoId, t.id] }),
    uniqueIndex("produtos_estoque_niveis_ordem_uq").on(t.empresaId, t.produtoId, t.ordem),
    uniqueIndex("produtos_estoque_niveis_nome_uq").on(t.empresaId, t.produtoId, sql`lower(btrim(${t.nome}))`),
    foreignKey({ columns: [t.empresaId, t.produtoId], foreignColumns: [produtos.empresaId, produtos.id], name: "produtos_estoque_niveis_produto_fk" }),
    foreignKey({ columns: [t.empresaId, t.bemId], foreignColumns: [patrimonioBens.empresaId, patrimonioBens.id], name: "produtos_estoque_niveis_bem_fk" }),
    index("produtos_estoque_niveis_bem_idx").on(t.empresaId, t.bemId),
    check("produtos_estoque_niveis_ordem_check", sql`${t.ordem} between 1 and 9`),
    check("produtos_estoque_niveis_nome_check", sql`length(btrim(${t.nome})) between 1 and 40`),
    check("produtos_estoque_niveis_minimo_check", sql`${t.minimo} is null or ${t.minimo} >= 0`),
    check("produtos_estoque_niveis_maximo_check", sql`${t.maximo} is null or (${t.maximo} > 0 and (${t.minimo} is null or ${t.maximo} >= ${t.minimo}))`),
    check("produtos_estoque_niveis_tempo_check", sql`${t.tempoAlimentacaoH} is null or ${t.tempoAlimentacaoH} > 0`)
  ]
);

// O saldo de cada nível, por movimentos (+ entra, − sai), como o estoque de horário do dia. O total do produto continua sendo o saldo do
// Compras; o último nível é o total menos os níveis de cima. Entrada da produção (no nível 1), transferência (sai de um nível e entra no
// seguinte; a entrada fica "chegando" até disponivel_em, o fim do tempo de alimentação) e contagem (ajuste do que foi contado).
// A origem (a ordem de produção, a transferência) não se repete por tipo e nível: a mesma ordem não entra duas vezes.
export const TIPOS_MOVIMENTO_NIVEL = ["entrada_producao", "transferencia_saida", "transferencia_entrada", "ajuste_contagem"] as const;
export const produtosEstoqueNiveisMovimentos = pgTable(
  "produtos_estoque_niveis_movimentos",
  {
    empresaId: uuid("empresa_id").notNull(),
    id: text("id").notNull(),
    produtoId: text("produto_id").notNull(),
    nivelId: text("nivel_id").notNull(), // sem chave estrangeira: o histórico fica se o nível sair (só sai com saldo zero)
    tipo: text("tipo").notNull(),
    quantidade: numeric("quantidade", { precision: 12, scale: 3 }).notNull(),
    disponivelEm: timestamp("disponivel_em", { withTimezone: true }),
    origemId: text("origem_id"),
    por: text("por"),
    em: timestamp("em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "produtos_estoque_niveis_movimentos_pk", columns: [t.empresaId, t.id] }),
    foreignKey({ columns: [t.empresaId, t.produtoId], foreignColumns: [produtos.empresaId, produtos.id], name: "produtos_estoque_niveis_movimentos_produto_fk" }),
    index("produtos_estoque_niveis_movimentos_produto_idx").on(t.empresaId, t.produtoId, t.nivelId),
    // A mesma origem não entra duas vezes por tipo (mesmo que o nível 1 tenha mudado entre duas tentativas); saída e entrada da mesma
    // transferência são tipos diferentes.
    uniqueIndex("produtos_estoque_niveis_movimentos_origem_uq").on(t.empresaId, t.tipo, t.origemId).where(sql`${t.origemId} is not null`),
    check("produtos_estoque_niveis_movimentos_tipo_check", sql`${t.tipo} in ('entrada_producao', 'transferencia_saida', 'transferencia_entrada', 'ajuste_contagem')`),
    check("produtos_estoque_niveis_movimentos_quantidade_check", sql`${t.quantidade} <> 0`),
    // O sinal pelo tipo: entrada soma, saída tira; a contagem pode ir para os dois lados.
    check(
      "produtos_estoque_niveis_movimentos_sinal_check",
      sql`(${t.tipo} in ('entrada_producao', 'transferencia_entrada') and ${t.quantidade} > 0) or (${t.tipo} = 'transferencia_saida' and ${t.quantidade} < 0) or ${t.tipo} = 'ajuste_contagem'`
    )
  ]
);
