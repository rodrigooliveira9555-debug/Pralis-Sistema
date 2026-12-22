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
    // P-97, entrega 1 (0083): quantos dias contam como "compra recente" para o custo do ingrediente. Vazio = 90.
    janelaCompraDias: smallint("janela_compra_dias"),
    versao: integer("versao").notNull().default(1),
    atualizadoPor: text("atualizado_por"),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({ columns: [t.empresaId], foreignColumns: [empresas.id], name: "producao_parametros_custo_empresa_fk" }),
    check("producao_parametros_custo_horas_check", sql`${t.horasMes} is null or ${t.horasMes} > 0`),
    check("producao_parametros_custo_encargos_check", sql`${t.encargosPct} is null or ${t.encargosPct} >= 0`),
    check("producao_parametros_custo_kwh_check", sql`${t.precoKwh} is null or ${t.precoKwh} >= 0`),
    check("producao_parametros_custo_gas_check", sql`${t.precoGasKg} is null or ${t.precoGasKg} >= 0`),
    check("producao_parametros_custo_janela_check", sql`${t.janelaCompraDias} is null or ${t.janelaCompraDias} between 1 and 730`)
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
    // P-97, entrega 2 (0084): código do alimento na TBCA importada (ex.: "BRC0001C"); com ele, a nutrição e o nome comum vêm da TBCA.
    tbcaCodigo: text("tbca_codigo"),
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
    // P-97, entrega 1 (Zé, 15/12/2026; 0083): o nome comum é o da TACO, um item da TACO = um nome comum (entre os ativos).
    uniqueIndex("producao_ingredientes_taco_uq").on(t.empresaId, t.tacoCodigo).where(sql`${t.ativo} AND ${t.tacoCodigo} IS NOT NULL`),
    check("producao_ingredientes_nome_check", sql`length(trim(${t.nome})) between 1 and 80`),
    check("producao_ingredientes_taco_check", sql`${t.tacoCodigo} is null or ${t.tacoCodigo} > 0`),
    // Entrega 2: um alimento da TBCA = um nome comum (entre os ativos), como na TACO.
    uniqueIndex("producao_ingredientes_tbca_uq").on(t.empresaId, t.tbcaCodigo).where(sql`${t.ativo} AND ${t.tbcaCodigo} IS NOT NULL`),
    check("producao_ingredientes_tbca_check", sql`${t.tbcaCodigo} is null or ${t.tbcaCodigo} ~ '^[A-Za-z0-9]{1,20}$'`)
  ]
);

// P-97, entrega 2 (0084): a TBCA (USP/FoRC) importada por arquivo, uma por empresa, no mesmo formato compacto da TACO importada
// ([[chave, unidade]] e [[código, descrição, grupo, ...valores]]), com o código em texto. Não vem nenhuma no sistema: os termos da TBCA não
// permitem reproduzir os dados sem autorização da coordenação (P-97, pergunta 4); a empresa importa o arquivo que recebeu.
export const producaoTbcaImportada = pgTable(
  "producao_tbca_importada",
  {
    empresaId: uuid("empresa_id").notNull().primaryKey(),
    nome: text("nome").notNull(),
    colunas: jsonb("colunas").notNull(),
    linhas: jsonb("linhas").notNull(),
    importadaPor: text("importada_por"),
    importadaEm: timestamp("importada_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({ columns: [t.empresaId], foreignColumns: [empresas.id], name: "producao_tbca_importada_empresa_fk" }),
    check("producao_tbca_importada_formato_check", sql`jsonb_typeof(${t.colunas}) = 'array' and jsonb_typeof(${t.linhas}) = 'array' and jsonb_array_length(${t.linhas}) > 0`)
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
    // P-92 (chamada de 11/12/2026): o 2º bloco do pede ao estoque, quando a loja pede ao estoque: dias da semana (0 = domingo … 6 = sábado,
    // até 7) e o horário. Null = sem horário combinado.
    diasLoja: smallint("dias_loja").array(),
    horarioLoja: time("horario_loja"),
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
    check("produtos_regra_pedido_janela_check", sql`${t.janelaInicio} is null or ${t.janelaFim} is null or ${t.janelaFim} > ${t.janelaInicio}`),
    check("produtos_regra_pedido_dias_loja_check", sql`${t.diasLoja} is null or (${t.diasLoja} <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[] and cardinality(${t.diasLoja}) between 1 and 7)`)
  ]
);

// Como se pede com vários processos (Zé, 11/12/2026; SQL aprovado no mesmo dia): todos os processos por que o produto passa, na ordem da
// produção. A Ficha Técnica nova começa com uma etapa para cada um. O processo do equipamento principal continua em
// produtos_regra_pedido.processo_id (o primeiro da lista que o equipamento faz).
export const produtosProcessos = pgTable(
  "produtos_processos",
  {
    empresaId: uuid("empresa_id").notNull(),
    produtoId: text("produto_id").notNull(),
    processoId: text("processo_id").notNull(),
    ordem: smallint("ordem").notNull()
  },
  (t) => [
    primaryKey({ name: "produtos_processos_pk", columns: [t.empresaId, t.produtoId, t.processoId] }),
    unique("produtos_processos_ordem_uq").on(t.empresaId, t.produtoId, t.ordem),
    foreignKey({ columns: [t.empresaId, t.produtoId], foreignColumns: [produtos.empresaId, produtos.id], name: "produtos_processos_produto_fk" }).onDelete("cascade"),
    foreignKey({ columns: [t.empresaId, t.processoId], foreignColumns: [tiposProcesso.empresaId, tiposProcesso.id], name: "produtos_processos_processo_fk" }),
    check("produtos_processos_ordem_check", sql`${t.ordem} >= 0`)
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

/* ---------- Ficha Técnica (Bloco C do plano docs/ficha-produto/estrutura-e-processos.md = entrega 6 da migração React, 10/12/2026) ----------
 * Saem de cicluz-producao-v1 › fichas (o documento fica como estava, com tudo o que não coube aqui). A ficha técnica é de um produto
 * fabricado (MER - Produtos); um produto pode ter mais de uma (ex.: "Do zero", "Com kit") e uma é a padrão, a dos pedidos.
 * Estrutura = o que o produto é feito de (componente + item + quantidade); etapas = o que se faz com ele (PDF, seções 2 a 5). */

// Componentes da estrutura (PDF 2.1): lista por empresa, que cresce sem mudar código. Carga inicial: ingrediente (obrigatório em toda
// ficha), massa, recheio, cobertura, embalagem, com ids fixos comp-*. Componente em uso não se apaga: inativa-se.
export const producaoComponentes = pgTable(
  "producao_componentes",
  {
    empresaId: uuid("empresa_id").notNull(),
    id: text("id").notNull(),
    nome: text("nome").notNull(),
    ordem: smallint("ordem").notNull().default(0),
    ativo: boolean("ativo").notNull().default(true),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "producao_componentes_pk", columns: [t.empresaId, t.id] }),
    foreignKey({ columns: [t.empresaId], foreignColumns: [empresas.id], name: "producao_componentes_empresa_fk" }),
    uniqueIndex("producao_componentes_nome_uq").on(t.empresaId, sql`lower(${t.nome})`),
    check("producao_componentes_nome_check", sql`length(trim(${t.nome})) between 1 and 40`),
    check("producao_componentes_ordem_check", sql`${t.ordem} >= 0`)
  ]
);

// A ficha técnica. rende = quantas unidades de pedido a ficha rende (a "quantidade-base" de antes: os ingredientes são para ela).
// O peso bruto não é coluna: é a soma da estrutura (PDF 8.1). peso_final_kg = o peso final / drenado, já frio (informado).
export const producaoFichasTecnicas = pgTable(
  "producao_fichas_tecnicas",
  {
    empresaId: uuid("empresa_id").notNull(),
    id: text("id").notNull(),
    produtoId: text("produto_id").notNull(),
    nome: text("nome").notNull(),
    padrao: boolean("padrao").notNull().default(false),
    ativa: boolean("ativa").notNull().default(true),
    rende: numeric("rende", { precision: 12, scale: 3 }).notNull(),
    producaoDe: numeric("producao_de", { precision: 12, scale: 3 }),
    producaoAte: numeric("producao_ate", { precision: 12, scale: 3 }),
    pesoFinalKg: numeric("peso_final_kg", { precision: 12, scale: 3 }),
    pesoUnitarioG: numeric("peso_unitario_g", { precision: 12, scale: 3 }),
    porcaoG: numeric("porcao_g", { precision: 12, scale: 3 }),
    versao: integer("versao").notNull().default(1),
    atualizadoPor: text("atualizado_por"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "producao_fichas_tecnicas_pk", columns: [t.empresaId, t.id] }),
    foreignKey({ columns: [t.empresaId, t.produtoId], foreignColumns: [produtos.empresaId, produtos.id], name: "producao_fichas_tecnicas_produto_fk" }),
    index("producao_fichas_tecnicas_produto_idx").on(t.empresaId, t.produtoId),
    // Uma ficha padrão por produto, e a padrão está ativa.
    uniqueIndex("producao_fichas_tecnicas_padrao_uq").on(t.empresaId, t.produtoId).where(sql`${t.padrao}`),
    check("producao_fichas_tecnicas_padrao_ativa_check", sql`not ${t.padrao} or ${t.ativa}`),
    check("producao_fichas_tecnicas_nome_check", sql`length(trim(${t.nome})) between 1 and 60`),
    check("producao_fichas_tecnicas_rende_check", sql`${t.rende} > 0`),
    check("producao_fichas_tecnicas_faixa_check", sql`(${t.producaoDe} is null or ${t.producaoDe} >= 0) and (${t.producaoAte} is null or ${t.producaoAte} >= 0) and (${t.producaoDe} is null or ${t.producaoAte} is null or ${t.producaoDe} <= ${t.producaoAte})`),
    check("producao_fichas_tecnicas_pesos_check", sql`(${t.pesoFinalKg} is null or ${t.pesoFinalKg} >= 0) and (${t.pesoUnitarioG} is null or ${t.pesoUnitarioG} > 0) and (${t.porcaoG} is null or ${t.porcaoG} > 0)`)
  ]
);

// Estrutura (PDF 2): cada linha é um componente com o item (insumo comprado ou produto base, sempre um produto de MER - Produtos) e a
// quantidade para o rendimento da ficha. Base dentro de base sem ciclo: o serviço confere ao salvar (o banco não percorre a árvore).
export const producaoFichaEstrutura = pgTable(
  "producao_ficha_estrutura",
  {
    empresaId: uuid("empresa_id").notNull(),
    id: text("id").notNull(),
    fichaId: text("ficha_id").notNull(),
    ordem: smallint("ordem").notNull(),
    componenteId: text("componente_id").notNull(),
    produtoId: text("produto_id").notNull(),
    quantidade: numeric("quantidade", { precision: 14, scale: 4 }).notNull(),
    unidade: text("unidade").notNull(),
    // P-96 (planilha do Rodrigo, coluna "Corte"): como o ingrediente entra (peneirada, pomada, gema para pincelar…). Texto livre, opcional.
    corte: text("corte"),
    // P-97, entrega 1 (0083): o insumo comprado entra pelo nome comum (o ingrediente da TACO); a marca é escolhida pela compra recente mais
    // barata. produto_id fica com a marca de referência (a de antes da 0083, ou a escolhida quando a linha foi salva). Vazio = produto base.
    ingredienteId: text("ingrediente_id")
  },
  (t) => [
    primaryKey({ name: "producao_ficha_estrutura_pk", columns: [t.empresaId, t.id] }),
    foreignKey({ columns: [t.empresaId, t.fichaId], foreignColumns: [producaoFichasTecnicas.empresaId, producaoFichasTecnicas.id], name: "producao_ficha_estrutura_ficha_fk" }).onDelete("cascade"),
    foreignKey({ columns: [t.empresaId, t.componenteId], foreignColumns: [producaoComponentes.empresaId, producaoComponentes.id], name: "producao_ficha_estrutura_componente_fk" }),
    foreignKey({ columns: [t.empresaId, t.produtoId], foreignColumns: [produtos.empresaId, produtos.id], name: "producao_ficha_estrutura_produto_fk" }),
    foreignKey({ columns: [t.empresaId, t.ingredienteId], foreignColumns: [producaoIngredientes.empresaId, producaoIngredientes.id], name: "producao_ficha_estrutura_ingrediente_fk" }),
    index("producao_ficha_estrutura_ficha_idx").on(t.empresaId, t.fichaId),
    index("producao_ficha_estrutura_ingrediente_idx").on(t.empresaId, t.ingredienteId),
    index("producao_ficha_estrutura_produto_idx").on(t.empresaId, t.produtoId),
    check("producao_ficha_estrutura_ordem_check", sql`${t.ordem} >= 0`),
    check("producao_ficha_estrutura_corte_check", sql`${t.corte} is null or length(trim(${t.corte})) between 1 and 60`),
    check("producao_ficha_estrutura_quantidade_check", sql`${t.quantidade} > 0`),
    check("producao_ficha_estrutura_unidade_check", sql`length(trim(${t.unidade})) between 1 and 10`)
  ]
);

// Etapas (PDF 4 e 5). automatica: pré-pesagem (dos insumos) e separar as bases (das bases), geradas pela regra. processo_id = catálogo
// (tipos_processo); processo_antigo = a chave de antes que não tem par no catálogo (receber, higienizar: pergunta 9), só na cópia.
// alvo_componente_id vazio = "produto montado". tempo_min = minutos POR CICLO (P-80, resposta 1): o nº de ciclos sai da quantidade e da
// capacidade. minutos_presos = no acompanhamento parcial, os minutos do ciclo em que a pessoa fica presa. Nível com os 5 valores de hoje
// (pergunta 7) e cargo da etapa (o custo de mão de obra e o cronograma ainda o usam; saem no Bloco E, pergunta 8).
export const producaoFichaEtapas = pgTable(
  "producao_ficha_etapas",
  {
    empresaId: uuid("empresa_id").notNull(),
    id: text("id").notNull(),
    fichaId: text("ficha_id").notNull(),
    ordem: smallint("ordem").notNull(),
    automatica: text("automatica"),
    processoId: text("processo_id"),
    processoAntigo: text("processo_antigo"),
    alvoComponenteId: text("alvo_componente_id"),
    localId: text("local_id"),
    instrucao: text("instrucao"),
    faixaDe: numeric("faixa_de", { precision: 12, scale: 3 }),
    faixaAte: numeric("faixa_ate", { precision: 12, scale: 3 }),
    gargalo: boolean("gargalo").notNull().default(false),
    capacidadeMin: numeric("capacidade_min", { precision: 12, scale: 3 }),
    capacidadeMax: numeric("capacidade_max", { precision: 12, scale: 3 }),
    capacidadeUnidade: text("capacidade_unidade"),
    // Demanda de 21/12, entrega 3 (0089): 4 casas (segundos sem perder) e o modo do tempo da etapa (fixo, por unidade, por ciclo).
    tempoMin: numeric("tempo_min", { precision: 12, scale: 4 }).notNull().default("0"),
    tempoModo: text("tempo_modo").notNull().default("por_ciclo"),
    acompanhamento: text("acompanhamento").notNull(),
    minutosPresos: numeric("minutos_presos", { precision: 12, scale: 4 }),
    nivelMinimo: text("nivel_minimo"),
    cargoKey: text("cargo_key"),
    cargoNome: text("cargo_nome"),
    cargosAlternativos: jsonb("cargos_alternativos").notNull().default(sql`'[]'::jsonb`)
  },
  (t) => [
    primaryKey({ name: "producao_ficha_etapas_pk", columns: [t.empresaId, t.id] }),
    foreignKey({ columns: [t.empresaId, t.fichaId], foreignColumns: [producaoFichasTecnicas.empresaId, producaoFichasTecnicas.id], name: "producao_ficha_etapas_ficha_fk" }).onDelete("cascade"),
    foreignKey({ columns: [t.empresaId, t.processoId], foreignColumns: [tiposProcesso.empresaId, tiposProcesso.id], name: "producao_ficha_etapas_processo_fk" }),
    foreignKey({ columns: [t.empresaId, t.alvoComponenteId], foreignColumns: [producaoComponentes.empresaId, producaoComponentes.id], name: "producao_ficha_etapas_alvo_fk" }),
    foreignKey({ columns: [t.empresaId, t.localId], foreignColumns: [producaoLocais.empresaId, producaoLocais.id], name: "producao_ficha_etapas_local_fk" }),
    index("producao_ficha_etapas_ficha_idx").on(t.empresaId, t.fichaId),
    index("producao_ficha_etapas_processo_idx").on(t.empresaId, t.processoId),
    // Um equipamento principal (gargalo) por ficha.
    uniqueIndex("producao_ficha_etapas_gargalo_uq").on(t.empresaId, t.fichaId).where(sql`${t.gargalo}`),
    check("producao_ficha_etapas_ordem_check", sql`${t.ordem} >= 0`),
    check("producao_ficha_etapas_automatica_check", sql`${t.automatica} is null or ${t.automatica} in ('pre_pesagem', 'separar_bases')`),
    check("producao_ficha_etapas_processo_check", sql`${t.processoId} is not null or ${t.processoAntigo} is not null`),
    check("producao_ficha_etapas_instrucao_check", sql`${t.instrucao} is null or length(${t.instrucao}) <= 500`),
    check("producao_ficha_etapas_faixa_check", sql`(${t.faixaDe} is null or ${t.faixaDe} >= 0) and (${t.faixaAte} is null or ${t.faixaAte} >= 0) and (${t.faixaDe} is null or ${t.faixaAte} is null or ${t.faixaDe} <= ${t.faixaAte})`),
    check("producao_ficha_etapas_capacidade_check", sql`(${t.capacidadeMin} is null or ${t.capacidadeMin} >= 0) and (${t.capacidadeMax} is null or ${t.capacidadeMax} > 0) and (${t.capacidadeMin} is null or ${t.capacidadeMax} is null or ${t.capacidadeMin} <= ${t.capacidadeMax}) and (${t.capacidadeUnidade} is null or ${t.capacidadeUnidade} in ('KG', 'LT', 'UN', 'UTS'))`),
    check("producao_ficha_etapas_tempo_check", sql`${t.tempoMin} >= 0`),
    check("producao_ficha_etapas_modo_check", sql`${t.tempoModo} in ('fixo', 'por_unidade', 'por_ciclo')`),
    check("producao_ficha_etapas_acompanhamento_check", sql`${t.acompanhamento} in ('com', 'sem', 'parcial')`),
    check("producao_ficha_etapas_presos_check", sql`${t.minutosPresos} is null or (${t.acompanhamento} = 'parcial' and ${t.minutosPresos} >= 0 and ${t.minutosPresos} <= ${t.tempoMin})`),
    check("producao_ficha_etapas_nivel_check", sql`${t.nivelMinimo} is null or ${t.nivelMinimo} in ('ajudante', 'iniciante', 'intermediario', 'avancado', 'especialista')`),
    check("producao_ficha_etapas_cargos_check", sql`jsonb_typeof(${t.cargosAlternativos}) = 'array'`)
  ]
);

// Ingredientes da etapa (PDF 5): quais linhas da estrutura entram nela (no refogar: óleo, alho, arroz; no cozinhar: a água).
export const producaoFichaEtapaItens = pgTable(
  "producao_ficha_etapa_itens",
  {
    empresaId: uuid("empresa_id").notNull(),
    etapaId: text("etapa_id").notNull(),
    estruturaId: text("estrutura_id").notNull()
  },
  (t) => [
    primaryKey({ name: "producao_ficha_etapa_itens_pk", columns: [t.empresaId, t.etapaId, t.estruturaId] }),
    foreignKey({ columns: [t.empresaId, t.etapaId], foreignColumns: [producaoFichaEtapas.empresaId, producaoFichaEtapas.id], name: "producao_ficha_etapa_itens_etapa_fk" }).onDelete("cascade"),
    foreignKey({ columns: [t.empresaId, t.estruturaId], foreignColumns: [producaoFichaEstrutura.empresaId, producaoFichaEstrutura.id], name: "producao_ficha_etapa_itens_estrutura_fk" }).onDelete("cascade")
  ]
);

// Equipamentos e utensílios da etapa (do Patrimônio; o serviço confere que o equipamento faz o processo da etapa). principal = o da
// capacidade da etapa (um por etapa).
export const producaoFichaEtapaBens = pgTable(
  "producao_ficha_etapa_bens",
  {
    empresaId: uuid("empresa_id").notNull(),
    etapaId: text("etapa_id").notNull(),
    bemId: text("bem_id").notNull(),
    papel: text("papel").notNull(),
    principal: boolean("principal").notNull().default(false),
    ordem: smallint("ordem").notNull().default(0),
    // P-97, entrega 4 (0086): o tempo e o acompanhamento de cada equipamento ou utensílio. Sem tempo (null) = o bem não tem tempo próprio;
    // se nenhum bem da etapa tem tempo, vale o tempo da própria etapa (trabalho sem equipamento). Modo (0089): fixo = uma vez; por unidade
    // = vezes a quantidade pedida; por ciclo = vezes os ciclos da etapa. junto_anterior = roda ao mesmo tempo que o bem anterior (a etapa
    // conta o maior); senão, soma.
    tempoMin: numeric("tempo_min", { precision: 12, scale: 4 }),
    tempoModo: text("tempo_modo"),
    acompanhamento: text("acompanhamento"),
    minutosPresos: numeric("minutos_presos", { precision: 12, scale: 4 }),
    juntoAnterior: boolean("junto_anterior").notNull().default(false)
  },
  (t) => [
    primaryKey({ name: "producao_ficha_etapa_bens_pk", columns: [t.empresaId, t.etapaId, t.bemId] }),
    foreignKey({ columns: [t.empresaId, t.etapaId], foreignColumns: [producaoFichaEtapas.empresaId, producaoFichaEtapas.id], name: "producao_ficha_etapa_bens_etapa_fk" }).onDelete("cascade"),
    foreignKey({ columns: [t.empresaId, t.bemId], foreignColumns: [patrimonioBens.empresaId, patrimonioBens.id], name: "producao_ficha_etapa_bens_bem_fk" }),
    index("producao_ficha_etapa_bens_bem_idx").on(t.empresaId, t.bemId),
    uniqueIndex("producao_ficha_etapa_bens_principal_uq").on(t.empresaId, t.etapaId).where(sql`${t.principal}`),
    check("producao_ficha_etapa_bens_papel_check", sql`${t.papel} in ('equipamento', 'utensilio')`),
    check("producao_ficha_etapa_bens_ordem_check", sql`${t.ordem} >= 0`),
    // Entrega 4: com tempo, vêm o modo e o acompanhamento; sem tempo, nenhum dos dois.
    check(
      "producao_ficha_etapa_bens_tempo_check",
      sql`(${t.tempoMin} is null and ${t.tempoModo} is null and ${t.acompanhamento} is null and ${t.minutosPresos} is null) or (${t.tempoMin} >= 0 and ${t.tempoModo} in ('fixo', 'por_unidade', 'por_ciclo') and ${t.acompanhamento} in ('com', 'sem', 'parcial'))`
    ),
    check(
      "producao_ficha_etapa_bens_presos_check",
      sql`${t.minutosPresos} is null or (${t.acompanhamento} = 'parcial' and ${t.minutosPresos} >= 0 and ${t.minutosPresos} <= ${t.tempoMin})`
    )
  ]
);

// O 5S da etapa (P-97, entrega 3; 0085), antes "tarefas de apoio" (PDF 5.3): o senso (UOHPD: utilização, organização, higiene, padronização,
// disciplina), onde (ambiente, equipamentos, utensílios ou ingredientes, e quais bens), o tempo fixo ou por ciclo da etapa (cresce com o
// pedido) e uma descrição opcional (o "tipo" de antes). Entra no tempo da pessoa, separado do tempo de produção.
export const producaoFichaEtapaApoio = pgTable(
  "producao_ficha_etapa_apoio",
  {
    empresaId: uuid("empresa_id").notNull(),
    id: text("id").notNull(),
    etapaId: text("etapa_id").notNull(),
    ordem: smallint("ordem").notNull(),
    senso: text("senso").notNull().default("organizacao"),
    tipo: text("tipo"), // descrição opcional (o que fazer)
    escopo: text("escopo").notNull(),
    tempoMin: numeric("tempo_min", { precision: 12, scale: 4 }).notNull(),
    tempoModo: text("tempo_modo").notNull().default("fixo")
  },
  (t) => [
    primaryKey({ name: "producao_ficha_etapa_apoio_pk", columns: [t.empresaId, t.id] }),
    foreignKey({ columns: [t.empresaId, t.etapaId], foreignColumns: [producaoFichaEtapas.empresaId, producaoFichaEtapas.id], name: "producao_ficha_etapa_apoio_etapa_fk" }).onDelete("cascade"),
    index("producao_ficha_etapa_apoio_etapa_idx").on(t.empresaId, t.etapaId),
    check("producao_ficha_etapa_apoio_ordem_check", sql`${t.ordem} >= 0`),
    check("producao_ficha_etapa_apoio_tipo_check", sql`${t.tipo} is null or length(trim(${t.tipo})) between 1 and 80`),
    check("producao_ficha_etapa_apoio_senso_check", sql`${t.senso} in ('utilizacao', 'organizacao', 'higiene', 'padronizacao', 'disciplina')`),
    check("producao_ficha_etapa_apoio_escopo_check", sql`${t.escopo} in ('ambiente', 'equipamento', 'utensilio', 'ingrediente')`),
    check("producao_ficha_etapa_apoio_tempo_check", sql`${t.tempoMin} >= 0`),
    check("producao_ficha_etapa_apoio_modo_check", sql`${t.tempoModo} in ('fixo', 'por_ciclo') and (${t.tempoModo} = 'fixo' or ${t.escopo} <> 'ambiente')`)
  ]
);
// Quais equipamentos ou utensílios o 5S da etapa trata (do Patrimônio, pelo id). Sem linha = todos os da etapa.
export const producaoFichaEtapaApoioBens = pgTable(
  "producao_ficha_etapa_apoio_bens",
  {
    empresaId: uuid("empresa_id").notNull(),
    apoioId: text("apoio_id").notNull(),
    bemId: text("bem_id").notNull()
  },
  (t) => [
    primaryKey({ name: "producao_ficha_etapa_apoio_bens_pk", columns: [t.empresaId, t.apoioId, t.bemId] }),
    foreignKey({ columns: [t.empresaId, t.apoioId], foreignColumns: [producaoFichaEtapaApoio.empresaId, producaoFichaEtapaApoio.id], name: "producao_ficha_etapa_apoio_bens_apoio_fk" }).onDelete("cascade"),
    foreignKey({ columns: [t.empresaId, t.bemId], foreignColumns: [patrimonioBens.empresaId, patrimonioBens.id], name: "producao_ficha_etapa_apoio_bens_bem_fk" })
  ]
);

// Demanda de 21/12/2026, entrega 4 (0091; plano e SQL aprovados pelo Zé em 21/12, P-99): as sub-etapas de cada etapa, no desenho do
// Rodrigo (folha 1). Tipo (Patrimônio, Embalagem, Material de limpeza, Ingredientes), nível, tarefas (organizar, higienizar, deslocar,
// conferir), tempo nos 3 modos, acompanhamento e a observação. Elas substituem o 5S, os bens e os ingredientes da etapa e o tempo da própria
// etapa; as tabelas de antes ficam guardadas (sem uso) até a migration que as tira, depois do teste do Rodrigo. origem = de onde veio na
// conversão da 0091 (bem, etapa, 5s, itens); null = criada na tela.
export const producaoFichaSubetapas = pgTable(
  "producao_ficha_subetapas",
  {
    empresaId: uuid("empresa_id").notNull(),
    id: text("id").notNull(),
    etapaId: text("etapa_id").notNull(),
    ordem: smallint("ordem").notNull(),
    tipo: text("tipo").notNull(),
    nivel: text("nivel"),
    tarefas: text("tarefas").array().notNull().default(sql`'{}'::text[]`),
    tempoMin: numeric("tempo_min", { precision: 12, scale: 4 }).notNull().default("0"),
    tempoModo: text("tempo_modo").notNull().default("fixo"),
    acompanhamento: text("acompanhamento").notNull().default("com"),
    minutosPresos: numeric("minutos_presos", { precision: 12, scale: 4 }),
    juntoAnterior: boolean("junto_anterior").notNull().default(false),
    observacao: text("observacao"),
    origem: text("origem")
  },
  (t) => [
    primaryKey({ name: "producao_ficha_subetapas_pk", columns: [t.empresaId, t.id] }),
    foreignKey({ columns: [t.empresaId, t.etapaId], foreignColumns: [producaoFichaEtapas.empresaId, producaoFichaEtapas.id], name: "producao_ficha_subetapas_etapa_fk" }).onDelete("cascade"),
    index("producao_ficha_subetapas_etapa_idx").on(t.empresaId, t.etapaId),
    check("producao_ficha_subetapas_ordem_check", sql`${t.ordem} >= 0`),
    check("producao_ficha_subetapas_tipo_check", sql`${t.tipo} in ('patrimonio', 'embalagem', 'limpeza', 'ingredientes')`),
    check("producao_ficha_subetapas_nivel_check", sql`${t.nivel} is null or ${t.nivel} in ('ajudante', 'iniciante', 'intermediario', 'avancado', 'especialista')`),
    check("producao_ficha_subetapas_tarefas_check", sql`${t.tarefas} <@ ARRAY['organizar', 'higienizar', 'deslocar', 'conferir']::text[]`),
    check("producao_ficha_subetapas_tempo_check", sql`${t.tempoMin} >= 0`),
    check("producao_ficha_subetapas_modo_check", sql`${t.tempoModo} in ('fixo', 'por_unidade', 'por_ciclo')`),
    check("producao_ficha_subetapas_acompanhamento_check", sql`${t.acompanhamento} in ('com', 'sem', 'parcial')`),
    check("producao_ficha_subetapas_presos_check", sql`${t.minutosPresos} is null or (${t.acompanhamento} = 'parcial' and ${t.minutosPresos} >= 0 and ${t.minutosPresos} <= ${t.tempoMin})`),
    check("producao_ficha_subetapas_observacao_check", sql`${t.observacao} is null or length(${t.observacao}) <= 500`),
    check("producao_ficha_subetapas_origem_check", sql`${t.origem} is null or ${t.origem} in ('bem', 'etapa', '5s', 'itens')`)
  ]
);
// Os itens da sub-etapa: um bem (Patrimônio), um produto (Embalagem e Material de limpeza; a quantidade espera a pergunta 2 do Rodrigo) ou
// uma linha da estrutura (Ingredientes: só marca, a quantidade fica na estrutura; pergunta 3). principal = o equipamento que dá a capacidade
// do ciclo da etapa (um por etapa: conferido no serviço).
export const producaoFichaSubetapaItens = pgTable(
  "producao_ficha_subetapa_itens",
  {
    empresaId: uuid("empresa_id").notNull(),
    subetapaId: text("subetapa_id").notNull(),
    ordem: smallint("ordem").notNull(),
    bemId: text("bem_id"),
    produtoId: text("produto_id"),
    estruturaId: text("estrutura_id"),
    quantidade: numeric("quantidade", { precision: 12, scale: 4 }),
    unidade: text("unidade"),
    principal: boolean("principal").notNull().default(false)
  },
  (t) => [
    primaryKey({ name: "producao_ficha_subetapa_itens_pk", columns: [t.empresaId, t.subetapaId, t.ordem] }),
    foreignKey({ columns: [t.empresaId, t.subetapaId], foreignColumns: [producaoFichaSubetapas.empresaId, producaoFichaSubetapas.id], name: "producao_ficha_subetapa_itens_subetapa_fk" }).onDelete("cascade"),
    foreignKey({ columns: [t.empresaId, t.bemId], foreignColumns: [patrimonioBens.empresaId, patrimonioBens.id], name: "producao_ficha_subetapa_itens_bem_fk" }),
    foreignKey({ columns: [t.empresaId, t.produtoId], foreignColumns: [produtos.empresaId, produtos.id], name: "producao_ficha_subetapa_itens_produto_fk" }),
    foreignKey({ columns: [t.empresaId, t.estruturaId], foreignColumns: [producaoFichaEstrutura.empresaId, producaoFichaEstrutura.id], name: "producao_ficha_subetapa_itens_estrutura_fk" }).onDelete("cascade"),
    index("producao_ficha_subetapa_itens_bem_idx").on(t.empresaId, t.bemId),
    index("producao_ficha_subetapa_itens_produto_idx").on(t.empresaId, t.produtoId),
    check("producao_ficha_subetapa_itens_um_check", sql`num_nonnulls(${t.bemId}, ${t.produtoId}, ${t.estruturaId}) = 1`),
    check("producao_ficha_subetapa_itens_ordem_check", sql`${t.ordem} >= 0`),
    check("producao_ficha_subetapa_itens_quantidade_check", sql`${t.quantidade} is null or ${t.quantidade} > 0`),
    check("producao_ficha_subetapa_itens_principal_check", sql`not ${t.principal} or ${t.bemId} is not null`)
  ]
);