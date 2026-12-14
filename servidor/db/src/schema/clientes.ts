import { sql } from "drizzle-orm";
import { bigint, bigserial, boolean, check, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { usuarioAutenticacao } from "./autenticacao.ts";
import { empresas } from "./cadastro.ts";
import { documentosHistorico } from "./documentos.ts";

// VND - Clientes no servidor (P-71, 12/12/2026; plano docs/CLIENTES_NO_SERVIDOR_PLANO.md). Migration 0078.
// Cada empresa tem os próprios clientes; o id vem da tela (o mesmo "cl-…" do documento), então a chave é (empresa, id).
// CPF e CNPJ PODEM repetir (P-71, 2): nenhum índice único neles.
// Cifra campo a campo (P-71, 5 e 14; api/src/cripto/dados-pessoais.ts, AES-256-GCM com o contexto "clientes.<coluna>"):
//   cpf_cifrado (+ cpf_hash para busca exata), whatsapp_cifrado (+ whatsapp_hash), email_cifrado, razao_social_cifrada
//   (sempre: a razão social de MEI é o nome e o CPF da pessoa, e o MEI não é detectável pelo CNPJ), pessoais_cifrado
//   (bloco JSON: RG, órgão, gênero, nacionalidade, estado civil, profissão, nascimento, aniversário, endereço da PF,
//   representação legal da PF e o financeiro antigo) e responsavel_cifrado (bloco JSON: responsável financeiro da PJ —
//   contatoNome e contatoAniversario — e quem assina pela empresa, com a representação dele).
// Abertos (P-71, 14): tipo, modalidade, situação, nome de exibição, nome da PF, CNPJ, nome fantasia, regime, endereço da PJ
// e o contrato (jsonb com lista fechada de chaves; a empresa contratada sai dele numa coluna gerada, para o vínculo).

/** Chaves aceitas no jsonb do contrato (as mesmas de contratoClienteSchema em shared/src/clientes.ts; um teste confere). */
export const CHAVES_CONTRATO_CLIENTE = [
  "tem",
  "temDocumento",
  "contratadaEmpresaId",
  "contratanteEmpresaId",
  "clienteMensal",
  "formaPagamento",
  "recorrencia",
  "recorrenciaPersonalizada",
  "terminoMensal",
  "diaPagamento",
  "vencimentoDia",
  "vencimentoData",
  "valorCentavos",
  "salarioMinimo",
  "inicio",
  "fim",
  "reajuste",
  "reajustePercentual",
  "observacoes",
  "rescisao",
  "renovacao",
  "modeloId",
  "modeloNome",
  "modeloVersao",
  "clausulas",
  "atividadesIncluidas",
  "atividadesExcluidas",
  "camposAdicionaisDef",
  "camposAdicionais",
  "objeto"
] as const;
const listaSql = sql.raw(`ARRAY[${CHAVES_CONTRATO_CLIENTE.map((c) => `'${c}'`).join(", ")}]::text[]`);
const TETO_CENTAVOS = 99_999_999_999;

export const clientes = pgTable(
  "clientes",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    id: text("id").notNull(),
    tipoPessoa: text("tipo_pessoa").notNull(),
    cadastro: text("cadastro").notNull(),
    situacao: text("situacao").notNull().default("ativo"),
    // Cadastro recebido pelo link de teste (fica inativo até alguém conferir).
    statusCadastro: text("status_cadastro"),
    origem: text("origem"),
    // Nome para lista e busca (nomeCliente): o nome da PF ou o nome fantasia da PJ. Nunca a razão social de MEI.
    nomeExibicao: text("nome_exibicao").notNull(),
    nome: text("nome"),
    cpfCifrado: text("cpf_cifrado"),
    cpfHash: text("cpf_hash"),
    whatsappCifrado: text("whatsapp_cifrado"),
    whatsappHash: text("whatsapp_hash"),
    emailCifrado: text("email_cifrado"),
    cnpj: text("cnpj"),
    razaoSocialCifrada: text("razao_social_cifrada"),
    nomeFantasia: text("nome_fantasia"),
    regimeTributario: text("regime_tributario"),
    // Só da pessoa jurídica; o endereço da PF vai cifrado em pessoais_cifrado.
    enderecoPj: jsonb("endereco_pj"),
    pessoaisCifrado: text("pessoais_cifrado"),
    responsavelCifrado: text("responsavel_cifrado"),
    contrato: jsonb("contrato"),
    // Id da empresa do documento (dist/acessos/empresa.js) que é a contratada: impede excluir empresa em uso.
    contratadaEmpresaDocId: text("contratada_empresa_doc_id").generatedAlwaysAs(sql`NULLIF("contrato" ->> 'contratadaEmpresaId', '')`),
    // Trocas de tipo/modalidade ({ em, de, para }): sem dado pessoal.
    historico: jsonb("historico").notNull().default(sql`'[]'::jsonb`),
    versao: integer("versao").notNull().default(1),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    criadoPor: text("criado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoPor: text("atualizado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id)
  },
  (t) => [
    primaryKey({ name: "clientes_pk", columns: [t.empresaId, t.id] }),
    check("clientes_id_check", sql`length(${t.id}) BETWEEN 1 AND 80`),
    check("clientes_tipo_pessoa_check", sql`${t.tipoPessoa} IN ('fisica', 'juridica')`),
    check("clientes_cadastro_check", sql`${t.cadastro} IN ('simples', 'completo')`),
    check("clientes_situacao_check", sql`${t.situacao} IN ('ativo', 'inativo')`),
    check("clientes_status_cadastro_check", sql`${t.statusCadastro} IS NULL OR ${t.statusCadastro} = 'recebido'`),
    check("clientes_origem_check", sql`${t.origem} IS NULL OR ${t.origem} = 'link-teste'`),
    check("clientes_nome_exibicao_check", sql`length(${t.nomeExibicao}) <= 160`),
    check("clientes_regime_check", sql`${t.regimeTributario} IS NULL OR ${t.regimeTributario} IN ('', 'mei', 'simples', 'presumido', 'real', 'imune-isenta', 'nao-informado')`),
    check("clientes_cpf_hash_check", sql`(${t.cpfCifrado} IS NULL) = (${t.cpfHash} IS NULL)`),
    check("clientes_whatsapp_hash_check", sql`${t.whatsappHash} IS NULL OR ${t.whatsappCifrado} IS NOT NULL`),
    // Endereço aberto só na pessoa jurídica (o da PF é dado pessoal, P-71 14).
    check("clientes_endereco_pj_check", sql`${t.enderecoPj} IS NULL OR (${t.tipoPessoa} = 'juridica' AND jsonb_typeof(${t.enderecoPj}) = 'object')`),
    check("clientes_contrato_chaves_check", sql`${t.contrato} IS NULL OR (jsonb_typeof(${t.contrato}) = 'object' AND (${t.contrato} - ${listaSql}) = '{}'::jsonb)`),
    check(
      "clientes_contrato_valor_check",
      sql`${t.contrato} IS NULL OR ${t.contrato} -> 'valorCentavos' IS NULL OR jsonb_typeof(${t.contrato} -> 'valorCentavos') = 'null' OR (jsonb_typeof(${t.contrato} -> 'valorCentavos') = 'number' AND (${t.contrato} ->> 'valorCentavos')::numeric BETWEEN 0 AND ${sql.raw(String(TETO_CENTAVOS))} AND (${t.contrato} ->> 'valorCentavos')::numeric = trunc((${t.contrato} ->> 'valorCentavos')::numeric))`
    ),
    check("clientes_historico_check", sql`jsonb_typeof(${t.historico}) = 'array'`),
    check("clientes_versao_check", sql`${t.versao} >= 1`),
    index("clientes_lista_idx").on(t.empresaId, t.situacao, t.nomeExibicao),
    index("clientes_cpf_hash_idx").on(t.empresaId, t.cpfHash),
    index("clientes_whatsapp_hash_idx").on(t.empresaId, t.whatsappHash),
    index("clientes_cnpj_idx").on(t.empresaId, t.cnpj),
    index("clientes_contratada_idx").on(t.empresaId, t.contratadaEmpresaDocId)
  ]
);

// O original de cada cliente recebido, cifrado inteiro (contexto "clientes_origem.original"), nunca alterado nem apagado
// (P-71, 6 e 17): transferencia = o que entrou na tabela; quarentena = o que não pôde entrar (fica guardado para conferir);
// historico = o que só existe numa versão antiga do documento. original_hmac (HMAC do JSON) deixa rodar a cópia 2× sem duplicar.
export const clientesOrigem = pgTable(
  "clientes_origem",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    clienteId: text("cliente_id").notNull(),
    motivo: text("motivo").notNull(),
    originalCifrado: text("original_cifrado").notNull(),
    originalHmac: text("original_hmac").notNull(),
    // De qual versão antiga veio (motivo historico); sem dado pessoal.
    documentoHistoricoId: bigint("documento_historico_id", { mode: "number" }).references(() => documentosHistorico.id),
    // Por que ficou de quarentena (ex.: "chave desconhecida: x"); nunca o valor.
    detalhe: text("detalhe"),
    recebidoEm: timestamp("recebido_em", { withTimezone: true }).notNull().defaultNow(),
    recebidoPor: text("recebido_por")
      .notNull()
      .references(() => usuarioAutenticacao.id)
  },
  (t) => [
    check("clientes_origem_motivo_check", sql`${t.motivo} IN ('transferencia', 'quarentena', 'historico')`),
    check("clientes_origem_cliente_check", sql`length(${t.clienteId}) BETWEEN 1 AND 200`),
    check("clientes_origem_detalhe_check", sql`${t.detalhe} IS NULL OR length(${t.detalhe}) <= 500`),
    uniqueIndex("clientes_origem_uq").on(t.empresaId, t.clienteId, t.motivo, t.originalHmac),
    index("clientes_origem_empresa_idx").on(t.empresaId, t.motivo)
  ]
);

// Estado da cópia dos clientes do documento para a tabela, por empresa (P-71, 6 e 11). A conclusão só vale com a contagem
// igual (o banco recusa o contrário). A retirada dos clientes do documento é um passo separado, liberado pelo Rodrigo.
export const clientesTransferencia = pgTable(
  "clientes_transferencia",
  {
    empresaId: uuid("empresa_id")
      .primaryKey()
      .references(() => empresas.id),
    situacao: text("situacao").notNull().default("em_andamento"),
    esperados: integer("esperados").notNull().default(0),
    recebidos: integer("recebidos").notNull().default(0),
    quarentena: integer("quarentena").notNull().default(0),
    iniciadaEm: timestamp("iniciada_em", { withTimezone: true }).notNull().defaultNow(),
    iniciadaPor: text("iniciada_por")
      .notNull()
      .references(() => usuarioAutenticacao.id),
    concluidaEm: timestamp("concluida_em", { withTimezone: true }),
    concluidaPor: text("concluida_por").references(() => usuarioAutenticacao.id),
    documentoLimpoEm: timestamp("documento_limpo_em", { withTimezone: true }),
    documentoLimpoPor: text("documento_limpo_por").references(() => usuarioAutenticacao.id)
  },
  (t) => [
    check("clientes_transferencia_situacao_check", sql`${t.situacao} IN ('em_andamento', 'concluida')`),
    check("clientes_transferencia_contagens_check", sql`${t.esperados} >= 0 AND ${t.recebidos} >= 0 AND ${t.quarentena} >= 0`),
    check(
      "clientes_transferencia_conclusao_check",
      sql`(${t.situacao} = 'concluida') = (${t.concluidaEm} IS NOT NULL AND ${t.concluidaPor} IS NOT NULL) AND (${t.situacao} <> 'concluida' OR (${t.recebidos} = ${t.esperados} AND ${t.quarentena} = 0))`
    ),
    check(
      "clientes_transferencia_limpeza_check",
      sql`(${t.documentoLimpoEm} IS NULL) = (${t.documentoLimpoPor} IS NULL) AND (${t.documentoLimpoEm} IS NULL OR ${t.situacao} = 'concluida')`
    )
  ]
);

// Permissões dadas por uma migration, sem pessoa por trás (a auditoria de cargos pede um autor): o que foi dado, a quem e por qual regra.
export const permissoesAuditoriaMigracao = pgTable(
  "permissoes_auditoria_migracao",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    migracao: text("migracao").notNull(),
    alvoTipo: text("alvo_tipo").notNull(),
    alvoId: text("alvo_id").notNull(),
    permissao: text("permissao").notNull(),
    permitido: boolean("permitido").notNull(),
    regra: text("regra").notNull(),
    em: timestamp("em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    check("permissoes_auditoria_migracao_alvo_check", sql`${t.alvoTipo} IN ('cargo', 'usuario')`),
    index("permissoes_auditoria_migracao_empresa_idx").on(t.empresaId, t.migracao)
  ]
);

