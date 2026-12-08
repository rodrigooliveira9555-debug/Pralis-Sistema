import { sql } from "drizzle-orm";
import { boolean, check, date, foreignKey, index, integer, pgTable, primaryKey, smallint, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { empresas } from "./cadastro.ts";
import { colaboradores } from "./dp.ts";

// Ocorrências no servidor (DP bloco 08a, 0050; SQL aprovado pelo Marco em 08/12/2026). Antes tudo ficava só no navegador
// (cicluz-ocorrencias-v1). A classificação continua no cadastro DES - Tipos de Ocorrência (matriz, que já sincroniza); aqui fica o
// registro com os ids e os nomes da matriz no momento do registro. Anexos e áudio continuam no aparelho até o armazenamento de
// arquivos (R2). Dados médicos (clínica, CID, médico, CRM) só cifrados e só para quem vê saúde.
export const ocorrencias = pgTable(
  "ocorrencias",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    id: text("id").notNull(),
    colaboradorId: text("colaborador_id").notNull(),
    tipo: text("tipo").notNull(),
    data: date("data", { mode: "string" }).notNull(),
    dias: smallint("dias"),
    matrizLinhaId: text("matriz_linha_id"),
    matrizCategoriaId: text("matriz_categoria_id"),
    matrizSubcategoriaId: text("matriz_subcategoria_id"),
    categoriaNome: text("categoria_nome"),
    subcategoriaNome: text("subcategoria_nome"),
    documentoNome: text("documento_nome"),
    situacao: text("situacao").notNull(),
    comunicado: boolean("comunicado").notNull(),
    motivo: text("motivo"),
    observacao: text("observacao"),
    dadosMedicosCifrados: text("dados_medicos_cifrados"),
    versao: integer("versao").notNull().default(1),
    criadoPor: text("criado_por").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoPor: text("atualizado_por").notNull(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    primaryKey({ columns: [tabela.empresaId, tabela.id] }),
    foreignKey({
      columns: [tabela.empresaId, tabela.colaboradorId],
      foreignColumns: [colaboradores.empresaId, colaboradores.id],
      name: "ocorrencias_colaborador_fk"
    }),
    check(
      "ocorrencias_tipo_check",
      sql`${tabela.tipo} IN ('declaracao','falta_injustificada','falta_justificada','advertencia','suspensao','justa_causa')`
    ),
    check("ocorrencias_dias_check", sql`${tabela.dias} IS NULL OR ${tabela.dias} BETWEEN 1 AND 366`),
    check(
      "ocorrencias_situacao_check",
      sql`${tabela.situacao} IN ('rascunho','registrado','analise_dp','analise_juridica','aprovado','documento_emitido','aguardando_ciencia','concluido','cancelado','pendente','em_analise','justificada','nao_justificada')`
    ),
    check("ocorrencias_motivo_check", sql`${tabela.motivo} IS NULL OR char_length(${tabela.motivo}) <= 1000`),
    check("ocorrencias_observacao_check", sql`${tabela.observacao} IS NULL OR char_length(${tabela.observacao}) <= 1000`),
    // Falta e suspensão exigem a quantidade de dias; suspensão vai até 30 (CLT art. 474).
    check(
      "ocorrencias_dias_obrigatorio_check",
      sql`${tabela.tipo} NOT IN ('falta_injustificada','falta_justificada','suspensao') OR ${tabela.dias} IS NOT NULL`
    ),
    check("ocorrencias_suspensao_check", sql`${tabela.tipo} <> 'suspensao' OR ${tabela.dias} <= 30`),
    check(
      "ocorrencias_justa_causa_check",
      sql`${tabela.tipo} <> 'justa_causa' OR (${tabela.motivo} IS NOT NULL AND char_length(trim(${tabela.motivo})) > 0)`
    ),
    check(
      "ocorrencias_medicos_check",
      sql`${tabela.dadosMedicosCifrados} IS NULL OR ${tabela.tipo} IN ('declaracao','falta_justificada')`
    ),
    index("ocorrencias_colaborador_idx").on(tabela.empresaId, tabela.colaboradorId, tabela.data),
    // A mesma falta não recebe duas medidas.
    uniqueIndex("ocorrencias_uma_medida_uq")
      .on(tabela.empresaId, tabela.colaboradorId, tabela.data, tabela.matrizSubcategoriaId)
      .where(
        sql`${tabela.tipo} IN ('advertencia','suspensao','justa_causa') AND ${tabela.situacao} <> 'cancelado' AND ${tabela.matrizSubcategoriaId} IS NOT NULL`
      )
  ]
);

// Histórico de situação (passagem pelo DP e pelo jurídico antes da formalização). Uma linha por mudança, na ordem.
export const ocorrenciaSituacoes = pgTable(
  "ocorrencia_situacoes",
  {
    empresaId: uuid("empresa_id").notNull(),
    ocorrenciaId: text("ocorrencia_id").notNull(),
    ordem: integer("ordem").notNull(),
    de: text("de"),
    para: text("para").notNull(),
    por: text("por").notNull(),
    // Id da conta que registrou a passagem (0051, decisão do Marco em 08/12/2026). Vazio só na passagem que veio do aparelho
    // (lá só havia o nome); quem transferiu fica na auditoria da transferência.
    porId: text("por_id"),
    em: timestamp("em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    primaryKey({ columns: [tabela.empresaId, tabela.ocorrenciaId, tabela.ordem] }),
    foreignKey({
      columns: [tabela.empresaId, tabela.ocorrenciaId],
      foreignColumns: [ocorrencias.empresaId, ocorrencias.id],
      name: "ocorrencia_situacoes_ocorrencia_fk"
    })
  ]
);
