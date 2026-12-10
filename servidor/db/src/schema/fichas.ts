import { sql } from "drizzle-orm";
import { boolean, check, date, foreignKey, index, integer, jsonb, numeric, pgTable, primaryKey, smallint, text, time, timestamp, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { empresas } from "./cadastro.ts";
import { patrimonioBens, tiposProcesso } from "./patrimonio.ts";
import { produtos } from "./produtos.ts";

// MER - Parâmetros de Custo (migração para React, entrega 1, 08/12/2026): os números das fórmulas C1–C5 (aprovadas pelo Zé em
// 05/11/2026), um por empresa. Saem de cicluz-producao-v1 › parametros (o documento fica como estava). Vazio = não preenchido: o custo
// da ficha sai parcial e diz o que falta (sem valor inventado). Preço do kWh e do gás com 4 casas, como a tela de antes aceitava.
export const producaoParametrosCusto = pgTable(
  "producao_parametros_custo",
  {
    empresaId: uuid("empresa_id").notNull().primaryKey(),
    horasMes: numeric("horas_mes", { precision: 6, scale: 2 }),
    encargosPct: numeric("encargos_pct", { precision: 6, scale: 2 }),
    precoKwh: numeric("preco_kwh", { precision: 12, scale: 4 }),
    precoGasKg: numeric("preco_gas_kg", { precision: 12, scale: 4 }),
    versao: integer("versao").notNull().default(1),
    atualizadoPor: text("atualizado_por"),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({ columns: [t.empresaId], foreignColumns: [empresas.id], name: "producao_parametros_custo_empresa_fk" }),
    check("producao_parametros_custo_horas_check", sql`${t.horasMes} is null or ${t.horasMes} > 0`),
    check("producao_parametros_custo_encargos_check", sql`${t.encargosPct} is null or ${t.encargosPct} >= 0`),
    check("producao_parametros_custo_kwh_check", sql`${t.precoKwh} is null or ${t.precoKwh} >= 0`),
    check("producao_parametros_custo_gas_check", sql`${t.precoGasKg} is null or ${t.precoGasKg} >= 0`)
  ]
);

// MER - Locais de Produção (migração para React, entrega 2, 08/12/2026). Saem de cicluz-producao-v1 (locaisProducao, parametros.
// regrasVinculo e parametros.equipe); o documento fica como estava. A unidade (empresa de Configurações › Empresa) é o id do cadastro de
// empresas do Compras (texto, como no documento: ainda não é tabela). O nome não se repete na empresa (sem acento e caixa: nome_chave).
export const producaoLocais = pgTable(
  "producao_locais",
  {
    empresaId: uuid("empresa_id").notNull(),
    id: text("id").notNull(),
    nome: text("nome").notNull(),
    nomeChave: text("nome_chave").notNull(),
    localId: text("local_id").notNull(), // nó da árvore de locais (onde fica a cozinha)
    unidadeId: text("unidade_id"), // a unidade dona; vazia só quando a empresa ainda não cadastrou unidades
    modelo: text("modelo").notNull(),
    atende: text("atende").array().notNull().default(sql`'{}'::text[]`), // unidades atendidas (só na unificada)
    ativo: boolean("ativo").notNull().default(true),
    versao: integer("versao").notNull().default(1),
    atualizadoPor: text("atualizado_por"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "producao_locais_pk", columns: [t.empresaId, t.id] }),
    foreignKey({ columns: [t.empresaId], foreignColumns: [empresas.id], name: "producao_locais_empresa_fk" }),
    unique("producao_locais_nome_uq").on(t.empresaId, t.nomeChave),
    check("producao_locais_nome_check", sql`length(trim(${t.nome})) >= 2`),
    check("producao_locais_modelo_check", sql`${t.modelo} in ('unificada', 'individual')`)
  ]
);

// Regra por vínculo: como a produção passa de uma unidade para outra, pelo tipo de vínculo da unidade. Sem linha = vale o padrão
// (matriz e filial = transferência; franquia e parceira = compra e venda); linha com tratamento vazio = "a definir", escolhido pela pessoa.
export const producaoRegrasVinculo = pgTable(
  "producao_regras_vinculo",
  {
    empresaId: uuid("empresa_id").notNull(),
    vinculo: text("vinculo").notNull(),
    tratamento: text("tratamento"),
    atualizadoPor: text("atualizado_por"),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "producao_regras_vinculo_pk", columns: [t.empresaId, t.vinculo] }),
    foreignKey({ columns: [t.empresaId], foreignColumns: [empresas.id], name: "producao_regras_vinculo_empresa_fk" }),
    check("producao_regras_vinculo_vinculo_check", sql`${t.vinculo} in ('matriz', 'filial', 'grupo', 'franquia', 'parceira', 'associado')`),
    check("producao_regras_vinculo_tratamento_check", sql`${t.tratamento} is null or ${t.tratamento} in ('transferencia', 'compra_venda')`)
  ]
);

// Equipe da produção: quantas pessoas de cada cargo. Pelo NOME do cargo (em maiúsculas), como o cronograma do Mapa e a ficha técnica
// casam hoje: o cadastro de cargos do S2 não tem id fixo (a chave muda entre "ref:N" e "local:N"). Só cargos com 1 ou mais pessoas.
export const producaoEquipe = pgTable(
  "producao_equipe",
  {
    empresaId: uuid("empresa_id").notNull(),
    cargoNome: text("cargo_nome").notNull(),
    pessoas: smallint("pessoas").notNull(),
    atualizadoPor: text("atualizado_por"),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "producao_equipe_pk", columns: [t.empresaId, t.cargoNome] }),
    foreignKey({ columns: [t.empresaId], foreignColumns: [empresas.id], name: "producao_equipe_empresa_fk" }),
    check("producao_equipe_pessoas_check", sql`${t.pessoas} between 1 and 200`),
    check("producao_equipe_cargo_check", sql`${t.cargoNome} = upper(trim(${t.cargoNome})) and length(${t.cargoNome}) >= 1`)
  ]
);

// Cópias únicas do documento antigo para as tabelas da migração React: uma linha por empresa e parte ("locais", "regras-vinculo",
// "equipe", ...). Marca que a parte já foi trazida, para não trazer de novo (ex.: quem apagou todos os locais não os vê voltar).
export const producaoCopiasDocumento = pgTable(
  "producao_copias_documento",
  {
    empresaId: uuid("empresa_id").notNull(),
    parte: text("parte").notNull(),
    itens: integer("itens").notNull(),
    em: timestamp("em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "producao_copias_documento_pk", columns: [t.empresaId, t.parte] }),
    foreignKey({ columns: [t.empresaId], foreignColumns: [empresas.id], name: "producao_copias_documento_empresa_fk" })
  ]
);

// MER - Ingredientes Ficha Técnica / Tabela TACO (migração para React, entrega 5, 10/12/2026). Saem de cicluz-producao-v1 › ingredientes
// e de cicluz-taco-v1 (a tabela importada); os documentos ficam como estavam. O ingrediente é uma lista própria (decisão do Rodrigo,
// 18/11/2026): nome (não se repete na empresa, sem acento e caixa: nome_chave), o código do alimento na TACO (opcional) e os produtos do
// estoque que são ele (P-31): um produto fica em UM ingrediente só (o banco garante), e um deles pode ser a marca principal (P-71 3.1).
export const producaoIngredientes = pgTable(
  "producao_ingredientes",
  {
    empresaId: uuid("empresa_id").notNull(),
    id: text("id").notNull(),
    nome: text("nome").notNull(),
    nomeChave: text("nome_chave").notNull(),
    tacoCodigo: integer("taco_codigo"), // código do alimento na tabela TACO em uso; vazio = sem vínculo
    produtoPrincipalId: text("produto_principal_id"), // um dos produtos ligados (o serviço confere)
    ativo: boolean("ativo").notNull().default(true),
    versao: integer("versao").notNull().default(1),
    atualizadoPor: text("atualizado_por"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "producao_ingredientes_pk", columns: [t.empresaId, t.id] }),
    foreignKey({ columns: [t.empresaId], foreignColumns: [empresas.id], name: "producao_ingredientes_empresa_fk" }),
    unique("producao_ingredientes_nome_uq").on(t.empresaId, t.nomeChave),
    check("producao_ingredientes_nome_check", sql`length(trim(${t.nome})) between 1 and 80`),
    check("producao_ingredientes_taco_check", sql`${t.tacoCodigo} is null or ${t.tacoCodigo} > 0`)
  ]
);

// Os produtos (MER - Produtos, pelo id) que são cada ingrediente, na ordem em que foram ligados. Um produto em um ingrediente só.
export const producaoIngredienteProdutos = pgTable(
  "producao_ingrediente_produtos",
  {
    empresaId: uuid("empresa_id").notNull(),
    ingredienteId: text("ingrediente_id").notNull(),
    produtoId: text("produto_id").notNull(),
    ordem: smallint("ordem").notNull()
  },
  (t) => [
    primaryKey({ name: "producao_ingrediente_produtos_pk", columns: [t.empresaId, t.ingredienteId, t.produtoId] }),
    unique("producao_ingrediente_produtos_produto_uq").on(t.empresaId, t.produtoId),
    foreignKey({ columns: [t.empresaId, t.ingredienteId], foreignColumns: [producaoIngredientes.empresaId, producaoIngredientes.id], name: "producao_ingrediente_produtos_ingrediente_fk" }).onDelete("cascade"),
    foreignKey({ columns: [t.empresaId, t.produtoId], foreignColumns: [produtos.empresaId, produtos.id], name: "producao_ingrediente_produtos_produto_fk" }),
    check("producao_ingrediente_produtos_ordem_check", sql`${t.ordem} >= 0`)
  ]
);

// A Tabela TACO importada por CSV (uma por empresa). Sem linha, vale a TACO oficial (4ª edição, NEPA/UNICAMP), que vem no sistema
// (servidor/shared). Formato compacto, o mesmo do site: colunas [[chave, unidade]] e linhas [[código, descrição, grupo, ...valores]].
export const producaoTacoImportada = pgTable(
  "producao_taco_importada",
  {
    empresaId: uuid("empresa_id").notNull().primaryKey(),
    nome: text("nome").notNull(),
    colunas: jsonb("colunas").notNull(),
    linhas: jsonb("linhas").notNull(),
    importadaPor: text("importada_por"),
    importadaEm: timestamp("importada_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({ columns: [t.empresaId], foreignColumns: [empresas.id], name: "producao_taco_importada_empresa_fk" }),
    check("producao_taco_importada_formato_check", sql`jsonb_typeof(${t.colunas}) = 'array' and jsonb_typeof(${t.linhas}) = 'array' and jsonb_array_length(${t.linhas}) > 0`)
  ]
);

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
    // P-76 (call de 04/12): de quanto em quanto a loja pede ao estoque (null = de 1 em 1). O estoque pede à produção pela regra da Ficha.
    pedidoLoja: numeric("pedido_loja", { precision: 12, scale: 3 }),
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
    check("produtos_regra_pedido_pedido_loja_check", sql`${t.pedidoLoja} is null or ${t.pedidoLoja} > 0`),
    check("produtos_regra_pedido_janela_check", sql`${t.janelaInicio} is null or ${t.janelaFim} is null or ${t.janelaFim} > ${t.janelaInicio}`)
  ]
);

// Locais de venda do produto (G3.07 / E2.03; passo 6, migration 0027, SQL aprovado pelo Zé em 02/12/2026): lista ordenada
// (1 = primário, 2 = secundário…) dos balcões e vitrines do Patrimônio. Os textos antigos (dados.localVenda1/2) ficam guardados.
export const produtosLocaisVenda = pgTable(
  "produtos_locais_venda",
  {
    empresaId: uuid("empresa_id").notNull(),
    produtoId: text("produto_id").notNull(),
    bemId: text("bem_id").notNull(),
    ordem: smallint("ordem").notNull()
  },
  (t) => [
    primaryKey({ name: "produtos_locais_venda_pk", columns: [t.empresaId, t.produtoId, t.bemId] }),
    unique("produtos_locais_venda_ordem_uq").on(t.empresaId, t.produtoId, t.ordem),
    foreignKey({ columns: [t.empresaId, t.produtoId], foreignColumns: [produtos.empresaId, produtos.id], name: "produtos_locais_venda_produto_fk" }),
    foreignKey({ columns: [t.empresaId, t.bemId], foreignColumns: [patrimonioBens.empresaId, patrimonioBens.id], name: "produtos_locais_venda_bem_fk" }),
    index("produtos_locais_venda_bem_idx").on(t.empresaId, t.bemId),
    check("produtos_locais_venda_ordem_check", sql`${t.ordem} >= 1`)
  ]
);

// MER - Produção do Produto (plano React, item 2; migration 0028, SQL aprovado pelo Zé em 03/12/2026): o que a Ficha não tem —
// a cozinha (local de produção, MER - Locais de Produção, pelo id), o local do estoque (nó da árvore), a conferência no recebimento e
// o que muda por unidade ({ empresaId: { comEstoque: true | false | null, conferencia: '' | 'nenhuma' | '1' | '2' } }). Antes ficava em
// cicluz-producao-v1 › produtos[] (copiado uma vez; o documento fica como estava).
export const produtosProducao = pgTable(
  "produtos_producao",
  {
    empresaId: uuid("empresa_id").notNull(),
    produtoId: text("produto_id").notNull(),
    localProducaoId: text("local_producao_id"),
    localEstoqueId: text("local_estoque_id"),
    conferencia: text("conferencia").notNull().default("nenhuma"),
    porUnidade: jsonb("por_unidade").notNull().default({}),
    versao: integer("versao").notNull().default(1),
    atualizadoPor: text("atualizado_por"),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "produtos_producao_pk", columns: [t.empresaId, t.produtoId] }),
    foreignKey({ columns: [t.empresaId, t.produtoId], foreignColumns: [produtos.empresaId, produtos.id], name: "produtos_producao_produto_fk" }),
    check("produtos_producao_conferencia_check", sql`${t.conferencia} in ('nenhuma', '1', '2')`)
  ]
);

// Estoque de horário (documento da Ficha, 8.3 EH.01–EH.06 e E1.32; migration 0029, SQL aprovado pelo Zé em 03/12/2026): o cadastro
// (Configuração de estoque) e quais estoques atendem cada produto, com a quantidade fixa diária (EH.04) e o horário limite (EH.05;
// manual enquanto a ficha não tem o tempo de processo, RN11). Janelas do mesmo produto não se sobrepõem: conferido no servidor.
export const estoquesHorario = pgTable(
  "estoques_horario",
  {
    empresaId: uuid("empresa_id").notNull(),
    id: text("id").notNull(),
    nome: text("nome").notNull(), // EH.01
    janelaInicio: time("janela_inicio").notNull(), // EH.02
    janelaFim: time("janela_fim").notNull(),
    forma: text("forma").notNull(), // EH.03 automatico | manual
    regraSobra: text("regra_sobra").notNull(), // EH.06 proximo | reaproveitamento | perda
    ativo: boolean("ativo").notNull().default(true),
    versao: integer("versao").notNull().default(1),
    criadoPor: text("criado_por"),
    atualizadoPor: text("atualizado_por"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "estoques_horario_pk", columns: [t.empresaId, t.id] }),
    uniqueIndex("estoques_horario_nome_uq").on(t.empresaId, sql`lower(btrim(${t.nome}))`),
    check("estoques_horario_janela_check", sql`${t.janelaFim} > ${t.janelaInicio}`),
    check("estoques_horario_forma_check", sql`${t.forma} in ('automatico', 'manual')`),
    check("estoques_horario_sobra_check", sql`${t.regraSobra} in ('proximo', 'reaproveitamento', 'perda')`)
  ]
);
export const produtosEstoquesHorario = pgTable(
  "produtos_estoques_horario",
  {
    empresaId: uuid("empresa_id").notNull(),
    estoqueId: text("estoque_id").notNull(),
    produtoId: text("produto_id").notNull(),
    quantidadePadrao: numeric("quantidade_padrao", { precision: 12, scale: 3 }), // EH.04 (forma automática)
    horarioLimite: time("horario_limite") // EH.05 manual
  },
  (t) => [
    primaryKey({ name: "produtos_estoques_horario_pk", columns: [t.empresaId, t.estoqueId, t.produtoId] }),
    foreignKey({ columns: [t.empresaId, t.estoqueId], foreignColumns: [estoquesHorario.empresaId, estoquesHorario.id], name: "produtos_estoques_horario_estoque_fk" }),
    foreignKey({ columns: [t.empresaId, t.produtoId], foreignColumns: [produtos.empresaId, produtos.id], name: "produtos_estoques_horario_produto_fk" }),
    index("produtos_estoques_horario_produto_idx").on(t.empresaId, t.produtoId),
    check("produtos_estoques_horario_quantidade_check", sql`${t.quantidadePadrao} is null or ${t.quantidadePadrao} > 0`)
  ]
);

// Estoque de horário no dia a dia (P-76, itens 1 a 5 da P-74; Zé decidiu em 07/12/2026 gravar em tabela): cada movimento do dia num
// estoque de horário, com sinal (+ entra, − sai). O saldo é a soma. Entrada da produção (ordem pronta do pedido do estoque), puxada da
// loja, ajuste da contagem e a sobra no fim da janela pela regra do estoque (vai para o próximo, reaproveitamento ou perda).
// A origem (a ordem, o fechamento) não se repete por tipo: a mesma ordem não entra duas vezes.
export const TIPOS_MOVIMENTO_HORARIO = ["entrada_producao", "puxada", "ajuste_contagem", "sobra_para_proximo", "sobra_recebida", "reaproveitamento", "perda"] as const;
export const estoquesHorarioMovimentos = pgTable(
  "estoques_horario_movimentos",
  {
    empresaId: uuid("empresa_id").notNull(),
    id: text("id").notNull(),
    data: date("data").notNull(),
    estoqueId: text("estoque_id").notNull(),
    produtoId: text("produto_id").notNull(),
    tipo: text("tipo").notNull(),
    quantidade: numeric("quantidade", { precision: 12, scale: 3 }).notNull(),
    origemId: text("origem_id"),
    por: text("por"),
    em: timestamp("em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "estoques_horario_movimentos_pk", columns: [t.empresaId, t.id] }),
    foreignKey({ columns: [t.empresaId, t.estoqueId], foreignColumns: [estoquesHorario.empresaId, estoquesHorario.id], name: "estoques_horario_movimentos_estoque_fk" }),
    foreignKey({ columns: [t.empresaId, t.produtoId], foreignColumns: [produtos.empresaId, produtos.id], name: "estoques_horario_movimentos_produto_fk" }),
    index("estoques_horario_movimentos_dia_idx").on(t.empresaId, t.data, t.estoqueId),
    uniqueIndex("estoques_horario_movimentos_origem_uq").on(t.empresaId, t.tipo, t.origemId, t.produtoId).where(sql`${t.origemId} is not null`),
    check("estoques_horario_movimentos_tipo_check", sql`${t.tipo} in ('entrada_producao', 'puxada', 'ajuste_contagem', 'sobra_para_proximo', 'sobra_recebida', 'reaproveitamento', 'perda')`),
    check("estoques_horario_movimentos_quantidade_check", sql`${t.quantidade} <> 0`)
  ]
);
// O fechamento da janela (a sobra lançada): um por estoque e dia. Sem ele a sobra podia ser lançada duas vezes.
export const estoquesHorarioFechamentos = pgTable(
  "estoques_horario_fechamentos",
  {
    empresaId: uuid("empresa_id").notNull(),
    id: text("id").notNull(),
    data: date("data").notNull(),
    estoqueId: text("estoque_id").notNull(),
    por: text("por"),
    em: timestamp("em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "estoques_horario_fechamentos_pk", columns: [t.empresaId, t.id] }),
    unique("estoques_horario_fechamentos_dia_uq").on(t.empresaId, t.data, t.estoqueId),
    foreignKey({ columns: [t.empresaId, t.estoqueId], foreignColumns: [estoquesHorario.empresaId, estoquesHorario.id], name: "estoques_horario_fechamentos_estoque_fk" })
  ]
);

// E1.12 / E1.13: os utensílios do equipamento que o produto usa e quanto cabe em cada um, em unidade ou quilo POR utensílio (documento da
// Ficha, E1.13; 0042). A unidade do pedido (regra) é a do utensílio padrão, o do mínimo.
export const produtosUtensilios = pgTable(
  "produtos_utensilios",
  {
    empresaId: uuid("empresa_id").notNull(),
    produtoId: text("produto_id").notNull(),
    utensilioId: text("utensilio_id").notNull(),
    quantidade: numeric("quantidade", { precision: 12, scale: 3 }).notNull(),
    unidade: text("unidade").notNull().default("un")
  },
  (t) => [
    primaryKey({ columns: [t.empresaId, t.produtoId, t.utensilioId] }),
    foreignKey({ columns: [t.empresaId, t.produtoId], foreignColumns: [produtosRegraPedido.empresaId, produtosRegraPedido.produtoId], name: "produtos_utensilios_regra_fk" }),
    foreignKey({ columns: [t.empresaId, t.utensilioId], foreignColumns: [patrimonioBens.empresaId, patrimonioBens.id], name: "produtos_utensilios_utensilio_fk" }),
    check("produtos_utensilios_quantidade_check", sql`${t.quantidade} > 0`),
    check("produtos_utensilios_unidade_check", sql`${t.unidade} IN ('un', 'kg')`)
  ]
);
