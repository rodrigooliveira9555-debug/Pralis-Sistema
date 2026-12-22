import { sql } from "drizzle-orm";
import { boolean, check, date, index, integer, jsonb, numeric, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { empresas } from "./cadastro.ts";

// Produtos da empresa (plano docs/PRODUTOS_NO_SERVIDOR_PLANO.md, SQL aprovado pelo Zé em 09/11/2026).
// Em coluna fica o que busca, filtra, ordena, garante unicidade ou é dinheiro; o resto do cadastro da tela
// (embalagem, medidas, estoques mín/máx, locais de venda, fiscal, transformação, promoções, conversões,
// origemApp, vinculoManual, foto) vai em `dados`, no mesmo formato que a tela já usa.
// grupo_id, subgrupo_id e local_id SEM chave estrangeira: fin_grupos e locais são tabelas derivadas,
// refeitas a partir dos documentos; o vínculo quebrado vira alerta na consulta, não erro de banco.
export const produtos = pgTable(
  "produtos",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    id: text("id").notNull(),
    codigoInterno: text("codigo_interno").notNull(),
    codigoBarras: text("codigo_barras"),
    nome: text("nome").notNull(),
    descricao: text("descricao").notNull(),
    marca: text("marca"),
    tipo: text("tipo").notNull(),
    status: text("status").notNull(),
    liberadoCompra: boolean("liberado_compra").notNull().default(true),
    grupoId: text("grupo_id"),
    subgrupoId: text("subgrupo_id"),
    localId: text("local_id"),
    custo: numeric("custo", { precision: 14, scale: 2 }),
    margem: numeric("margem", { precision: 9, scale: 6 }),
    precoVenda: numeric("preco_venda", { precision: 14, scale: 2 }),
    calculoAutomatico: boolean("calculo_automatico").notNull().default(false),
    dados: jsonb("dados").notNull().default(sql`'{}'::jsonb`),
    appId: text("app_id"),
    appLojaId: text("app_loja_id"),
    versao: integer("versao").notNull().default(1),
    criadoPor: text("criado_por"),
    atualizadoPor: text("atualizado_por"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
    // Passo 3 da Ficha do Produto (migration 0025, SQL aprovado pelo Zé em 02/12/2026): origem do produto, papel na
    // produção (final ou base; P-72 resposta 1: não existe "ambos") e situação da ficha (só o fabricado).
    origem: text("origem").notNull().default("comprado"),
    papelProducao: text("papel_producao"),
    situacaoFicha: text("situacao_ficha"),
    // Ficha do Produto, Bloco B (migration 0066, SQL aprovado pelo Zé em 10/12/2026): B5 a situação ganha "basica" (quando vale é a
    // pergunta 5 do Rodrigo: até lá nenhum produto fica básica) e B6 o prazo para completar a ficha, só no fabricado. Vencer o prazo só avisa.
    prazoFicha: date("prazo_ficha"),
    // Ponto de vínculo do responsável (P-72 resposta 9): setor e cargo do módulo Gestão de Pessoas, ainda a criar.
    setorResponsavelId: text("setor_responsavel_id"),
    cargoResponsavelId: text("cargo_responsavel_id"),
    // P-76 (seção 9, G2.01 a G2.03 e G2.08; Zé, 07/12/2026): o que o produto é. Pode ser mais de um. O tipo antigo (revenda/transformação)
    // fica guardado: na prática ele era só comprado/fabricado. Transferível: só o campo, sem o módulo.
    vendido: boolean("vendido").notNull().default(false),
    insumo: boolean("insumo").notNull().default(false),
    materialUso: boolean("material_uso").notNull().default(false),
    transferivel: boolean("transferivel").notNull().default(false)
  },
  (t) => [
    primaryKey({ columns: [t.empresaId, t.id] }),
    check("produtos_origem_check", sql`${t.origem} in ('comprado', 'fabricado')`),
    check(
      "produtos_papel_check",
      sql`(${t.origem} = 'comprado' and ${t.papelProducao} is null and ${t.situacaoFicha} is null) or (${t.origem} = 'fabricado' and ${t.papelProducao} in ('final', 'base') and ${t.situacaoFicha} in ('pendente', 'basica', 'completa'))`
    ),
    check("produtos_prazo_ficha_check", sql`${t.prazoFicha} is null or ${t.origem} = 'fabricado'`),
    index("produtos_origem_idx").on(t.empresaId, t.origem, t.papelProducao),
    check("produtos_tipo_check", sql`${t.tipo} in ('revenda', 'transformacao')`),
    check("produtos_status_check", sql`${t.status} in ('ativo', 'inativo')`),
    check("produtos_valores_check", sql`coalesce(${t.custo}, 0) >= 0 and coalesce(${t.precoVenda}, 0) >= 0`),
    uniqueIndex("produtos_codigo_interno_uq").on(t.empresaId, t.codigoInterno),
    uniqueIndex("produtos_app_id_uq").on(t.empresaId, t.appId).where(sql`${t.appId} is not null`),
    index("produtos_busca_idx").on(t.empresaId, t.status, t.nome),
    // P-72, resposta 6 (migration 0090, aprovada pelo Zé em 21/12/2026): o código de barras não se repete na empresa. Em 21/12 não havia
    // nenhum repetido; o servidor recusa antes (CODIGO_BARRAS_EM_USO) e o índice garante quando dois gravam ao mesmo tempo.
    uniqueIndex("produtos_barras_unico")
      .on(t.empresaId, t.codigoBarras)
      .where(sql`${t.codigoBarras} is not null and ${t.codigoBarras} <> ''`),
    index("produtos_grupo_idx").on(t.empresaId, t.grupoId, t.subgrupoId)
  ]
);

// Maior código interno já usado (app de produtos + S2): o próximo produto nunca repete código do PDV,
// nem quando dois aparelhos criam ao mesmo tempo (a linha é travada na transação).
export const produtosCodigo = pgTable("produtos_codigo", {
  empresaId: uuid("empresa_id")
    .primaryKey()
    .references(() => empresas.id),
  ultimo: integer("ultimo").notNull()
});
