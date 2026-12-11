import { sql } from "drizzle-orm";
import { boolean, check, date, foreignKey, index, integer, pgTable, primaryKey, smallint, text, time, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { empresas } from "./cadastro.ts";
import { colaboradores } from "./dp.ts";
import { whatsappMensagens } from "./whatsapp.ts";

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
    // Aviso de ausência (DP bloco 09a, 0057; SQL aprovado pelo Marco em 09/12/2026): quando e por onde a pessoa avisou a falta, a
    // entrada prevista do dia (hora local da loja, sem fuso) e a exceção grave marcada pelo gestor com justificativa. Registros antigos
    // ficam sem aviso.
    avisoEm: timestamp("aviso_em", { mode: "string" }),
    avisoCanal: text("aviso_canal"),
    entradaPrevista: time("entrada_prevista"),
    excecaoGrave: boolean("excecao_grave").notNull().default(false),
    excecaoJustificativa: text("excecao_justificativa"),
    // Atestado pendente (DP bloco 09b, 0058; SQL aprovado pelo Marco em 09/12/2026): quando a pessoa foi avisada do prazo para entregar
    // o atestado da falta e por onde, o prazo (fixado pelo servidor na ciência, com o parâmetro atestado_prazo_h vigente) e a entrega.
    // Hora local da loja, sem fuso.
    atestadoCienciaEm: timestamp("atestado_ciencia_em", { mode: "string" }),
    atestadoCienciaCanal: text("atestado_ciencia_canal"),
    atestadoPrazoEm: timestamp("atestado_prazo_em", { mode: "string" }),
    atestadoEntregueEm: timestamp("atestado_entregue_em", { mode: "string" }),
    // WhatsApp pela Evolution (TESTE, 10/12/2026): a mensagem recebida que é o aviso de ausência. Com ela, aviso_em é a hora em que a
    // mensagem chegou (o servidor fixa; ninguém digita).
    avisoMensagemId: uuid("aviso_mensagem_id").references(() => whatsappMensagens.id),
    versao: integer("versao").notNull().default(1),
    criadoPor: text("criado_por").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoPor: text("atualizado_por").notNull(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    primaryKey({ columns: [tabela.empresaId, tabela.id] }),
    check(
      "ocorrencias_aviso_canal_check",
      sql`${tabela.avisoCanal} IS NULL OR ${tabela.avisoCanal} IN ('whatsapp','ligacao','pessoalmente','outro')`
    ),
    check("ocorrencias_aviso_completo_check", sql`(${tabela.avisoEm} IS NULL) = (${tabela.avisoCanal} IS NULL)`),
    check(
      "ocorrencias_aviso_mensagem_check",
      sql`${tabela.avisoMensagemId} IS NULL OR (${tabela.avisoCanal} = 'whatsapp' AND ${tabela.avisoEm} IS NOT NULL)`
    ),
    check("ocorrencias_aviso_comunicado_check", sql`${tabela.avisoEm} IS NULL OR ${tabela.comunicado}`),
    check(
      "ocorrencias_aviso_tipo_check",
      sql`(${tabela.avisoEm} IS NULL AND ${tabela.entradaPrevista} IS NULL AND NOT ${tabela.excecaoGrave}) OR ${tabela.tipo} IN ('falta_injustificada','falta_justificada')`
    ),
    check(
      "ocorrencias_excecao_check",
      sql`NOT ${tabela.excecaoGrave} OR (${tabela.excecaoJustificativa} IS NOT NULL AND char_length(trim(${tabela.excecaoJustificativa})) > 0)`
    ),
    check(
      "ocorrencias_excecao_tamanho_check",
      sql`${tabela.excecaoJustificativa} IS NULL OR char_length(${tabela.excecaoJustificativa}) <= 1000`
    ),
    check(
      "ocorrencias_atestado_canal_check",
      sql`${tabela.atestadoCienciaCanal} IS NULL OR ${tabela.atestadoCienciaCanal} IN ('whatsapp','ligacao','pessoalmente','outro')`
    ),
    check(
      "ocorrencias_atestado_completo_check",
      sql`(${tabela.atestadoCienciaEm} IS NULL) = (${tabela.atestadoCienciaCanal} IS NULL) AND (${tabela.atestadoCienciaEm} IS NULL) = (${tabela.atestadoPrazoEm} IS NULL)`
    ),
    check("ocorrencias_atestado_prazo_check", sql`${tabela.atestadoPrazoEm} IS NULL OR ${tabela.atestadoPrazoEm} > ${tabela.atestadoCienciaEm}`),
    check("ocorrencias_atestado_entregue_check", sql`${tabela.atestadoEntregueEm} IS NULL OR ${tabela.atestadoCienciaEm} IS NOT NULL`),
    check(
      "ocorrencias_atestado_tipo_check",
      sql`${tabela.atestadoCienciaEm} IS NULL OR ${tabela.tipo} IN ('falta_injustificada','falta_justificada')`
    ),
    foreignKey({
      columns: [tabela.empresaId, tabela.colaboradorId],
      foreignColumns: [colaboradores.empresaId, colaboradores.id],
      name: "ocorrencias_colaborador_fk"
    }),
    check(
      "ocorrencias_tipo_check",
      sql`${tabela.tipo} IN ('declaracao','falta_injustificada','falta_justificada','advertencia','suspensao','justa_causa','ferias','afastamento','retorno_afastamento','licenca','falta_legal','reconhecimento')`
    ),
    check("ocorrencias_dias_check", sql`${tabela.dias} IS NULL OR ${tabela.dias} BETWEEN 1 AND 366`),
    check(
      "ocorrencias_situacao_check",
      sql`${tabela.situacao} IN ('rascunho','registrado','analise_dp','analise_juridica','aprovado','documento_emitido','aguardando_ciencia','concluido','cancelado','pendente','em_analise','justificada','nao_justificada')`
    ),
    check("ocorrencias_motivo_check", sql`${tabela.motivo} IS NULL OR char_length(${tabela.motivo}) <= 1000`),
    check("ocorrencias_observacao_check", sql`${tabela.observacao} IS NULL OR char_length(${tabela.observacao}) <= 1000`),
    // Falta, suspensão e (08d, 0054) férias, afastamento, licença e falta legal exigem a quantidade de dias; suspensão vai até 30
    // (CLT art. 474).
    check(
      "ocorrencias_dias_obrigatorio_check",
      sql`${tabela.tipo} NOT IN ('falta_injustificada','falta_justificada','suspensao','ferias','afastamento','licenca','falta_legal') OR ${tabela.dias} IS NOT NULL`
    ),
    check("ocorrencias_suspensao_check", sql`${tabela.tipo} <> 'suspensao' OR ${tabela.dias} <= 30`),
    check(
      "ocorrencias_justa_causa_check",
      sql`${tabela.tipo} <> 'justa_causa' OR (${tabela.motivo} IS NOT NULL AND char_length(trim(${tabela.motivo})) > 0)`
    ),
    check(
      "ocorrencias_medicos_check",
      sql`${tabela.dadosMedicosCifrados} IS NULL OR ${tabela.tipo} IN ('declaracao','falta_justificada','afastamento')`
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

// Catálogo DES - Tipos de Ocorrência (DP bloco 08c, 0053; SQL aprovado pelo Marco em 08/12/2026). Antes só no aparelho
// (cicluz-ocorrencias-catalogo-v1). O id é o mesmo da linha do aparelho, que ocorrencias.matriz_linha_id já guarda. Grupos A–E e
// níveis da especificação do Rodrigo (2.8); o grupo E (registros sem punição) nunca é medida. Categoria e subcategoria continuam
// na matriz sincronizada (cicluz-ocorrencias-matriz-v1); aqui ficam os ids e os nomes.
export const ocorrenciaCatalogo = pgTable(
  "ocorrencia_catalogo",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    id: text("id").notNull(),
    tipo: text("tipo").notNull(),
    grupo: text("grupo").notNull(),
    nivel: text("nivel"),
    categoriaId: text("categoria_id").notNull(),
    categoriaNome: text("categoria_nome").notNull(),
    subcategoriaId: text("subcategoria_id"),
    subcategoriaNome: text("subcategoria_nome"),
    // Modelo em Documentações (DES - Documentos Colaboradores); vazio = sem documento associado.
    documentoId: text("documento_id"),
    exigeDp: boolean("exige_dp").notNull().default(false),
    exigeJuridico: boolean("exige_juridico").notNull().default(false),
    orientacao: text("orientacao"),
    ativo: boolean("ativo").notNull().default(true),
    versao: integer("versao").notNull().default(1),
    criadoPor: text("criado_por").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoPor: text("atualizado_por").notNull(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    primaryKey({ columns: [tabela.empresaId, tabela.id] }),
    check(
      "ocorrencia_catalogo_tipo_check",
      sql`${tabela.tipo} IN ('declaracao','falta_injustificada','falta_justificada','advertencia','suspensao','justa_causa','ferias','afastamento','retorno_afastamento','licenca','falta_legal','reconhecimento')`
    ),
    check("ocorrencia_catalogo_grupo_check", sql`${tabela.grupo} IN ('A','B','C','D','E')`),
    check(
      "ocorrencia_catalogo_nivel_check",
      sql`${tabela.nivel} IS NULL OR ${tabela.nivel} IN ('leve','medio','grave','registro','positiva')`
    ),
    // A–D: só os níveis com punição. E: nunca medida, e só Registro ou Positiva.
    check(
      "ocorrencia_catalogo_nivel_punicao_check",
      sql`${tabela.grupo} = 'E' OR ${tabela.nivel} IS NULL OR ${tabela.nivel} IN ('leve','medio','grave')`
    ),
    check(
      "ocorrencia_catalogo_grupo_e_check",
      sql`${tabela.grupo} <> 'E' OR (${tabela.tipo} IN ('declaracao','falta_justificada','ferias','afastamento','retorno_afastamento','licenca','falta_legal','reconhecimento') AND (${tabela.nivel} IS NULL OR ${tabela.nivel} IN ('registro','positiva')))`
    ),
    // 08d (0054, SQL aprovado pelo Marco em 08/12/2026): os tipos novos do grupo E só existem no grupo E.
    check(
      "ocorrencia_catalogo_so_grupo_e_check",
      sql`${tabela.tipo} NOT IN ('ferias','afastamento','retorno_afastamento','licenca','falta_legal','reconhecimento') OR ${tabela.grupo} = 'E'`
    ),
    check("ocorrencia_catalogo_orientacao_check", sql`${tabela.orientacao} IS NULL OR char_length(${tabela.orientacao}) <= 1000`),
    uniqueIndex("ocorrencia_catalogo_uq")
      .on(tabela.empresaId, tabela.tipo, tabela.categoriaId, sql`coalesce(${tabela.subcategoriaId}, '')`)
      .where(sql`${tabela.ativo}`)
  ]
);

// Escada por reincidência (especificação 2.8), por nível. Vem preenchida com a da especificação e o DP ajusta. Só SUGERE: quem
// decide é o gestor/DP. O período da reincidência NÃO fica aqui: são os Parâmetros do DP reincidencia_leve/media/grave_meses.
export const ocorrenciaEscala = pgTable(
  "ocorrencia_escala",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    nivel: text("nivel").notNull(),
    passo: smallint("passo").notNull(),
    medida: text("medida").notNull(),
    diasMin: smallint("dias_min"),
    diasMax: smallint("dias_max"),
    versao: integer("versao").notNull().default(1),
    atualizadoPor: text("atualizado_por").notNull(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    primaryKey({ columns: [tabela.empresaId, tabela.nivel, tabela.passo] }),
    check("ocorrencia_escala_nivel_check", sql`${tabela.nivel} IN ('leve','medio','grave')`),
    check("ocorrencia_escala_passo_check", sql`${tabela.passo} BETWEEN 1 AND 10`),
    check(
      "ocorrencia_escala_medida_check",
      sql`${tabela.medida} IN ('comunicado','advertencia','suspensao','suspensao_ou_justa_causa','justa_causa')`
    ),
    check(
      "ocorrencia_escala_dias_check",
      sql`(${tabela.medida} IN ('suspensao','suspensao_ou_justa_causa')) = (${tabela.diasMin} IS NOT NULL AND ${tabela.diasMax} IS NOT NULL)`
    ),
    check(
      "ocorrencia_escala_dias_faixa_check",
      sql`${tabela.diasMin} IS NULL OR (${tabela.diasMin} BETWEEN 1 AND 30 AND ${tabela.diasMax} BETWEEN ${tabela.diasMin} AND 30)`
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
