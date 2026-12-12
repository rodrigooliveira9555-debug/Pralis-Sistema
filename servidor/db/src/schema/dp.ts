import { sql } from "drizzle-orm";
import { boolean, check, date, foreignKey, index, integer, jsonb, pgTable, primaryKey, smallint, text, time, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { usuarioAutenticacao } from "./autenticacao.ts";
import { empresas } from "./cadastro.ts";
import { locais } from "./estrutura.ts";

// Parâmetros do DP com vigência (bloco 02, 0026). Cada linha diz "a partir desta data, vale este valor"; o que vale num dia
// é a linha mais recente já começada (sem linha, o padrão de shared/src/dp/parametros.ts). O banco recusa alterar qualquer
// linha e só deixa apagar a que ainda não começou (agendada por engano): o passado nunca muda.
export const dpParametros = pgTable(
  "dp_parametros",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    chave: text("chave").notNull(),
    valor: integer("valor").notNull(),
    vigenteDesde: date("vigente_desde", { mode: "string" }).notNull(),
    motivo: text("motivo").notNull(),
    criadoPor: text("criado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    primaryKey({ columns: [tabela.empresaId, tabela.chave, tabela.vigenteDesde] }),
    check("dp_parametros_chave_check", sql`${tabela.chave} ~ '^[a-z][a-z0-9_]*$'`),
    check("dp_parametros_valor_check", sql`${tabela.valor} >= 0`),
    check("dp_parametros_motivo_check", sql`length(trim(${tabela.motivo})) >= 3`)
  ]
);

// Etapas do setor (DP bloco 14a, 0059; SQL aprovado pelo Marco em 09/12/2026): a matriz setor × 11 etapas do ciclo do produto
// (conversa de 03/12, §16–18). Uma linha por etapa marcada; desmarcar apaga a linha (a auditoria guarda quem e quando). local_id é o
// id do nó da árvore, sem FK: a projeção "locais" é regravada inteira a cada envio da Estrutura.
export const dpSetorEtapas = pgTable(
  "dp_setor_etapas",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    localId: text("local_id").notNull(),
    etapa: smallint("etapa").notNull(),
    criadoPor: text("criado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    primaryKey({ name: "dp_setor_etapas_pk", columns: [tabela.empresaId, tabela.localId, tabela.etapa] }),
    check("dp_setor_etapas_etapa_check", sql`${tabela.etapa} BETWEEN 1 AND 11`)
  ]
);

// DES - Horários e Escalas de trabalho (bloco 03a, 0032): cópia relacional dos modelos do documento cicluz-horarios-v1, refeita a
// cada gravação (api/src/projecoes/horarios.leitura.ts). O id é o mesmo da tela: o posto (locais) e o cargo apontam para ele.
// Só o modelo; quem trabalha em qual horário fica no aparelho (cicluz-jornadas-v1). Dias da semana: 0 = domingo … 6 = sábado.
export const horarios = pgTable(
  "horarios",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    id: text("id").notNull(),
    nome: text("nome").notNull(),
    sigla: text("sigla"),
    escala: text("escala"),
    diasSemana: smallint("dias_semana").array().notNull(),
    entrada: time("entrada"),
    saida: time("saida"),
    intervaloInicio: time("intervalo_inicio"),
    intervaloMin: smallint("intervalo_min"),
    cargaSemanalMin: integer("carga_semanal_min"),
    porDia: jsonb("por_dia").notNull().default({}),
    ativo: boolean("ativo").notNull(),
    // O registro inteiro como a tela gravou (sem o histórico), para nada se perder na cópia.
    modelo: jsonb("modelo").notNull()
  },
  (tabela) => [
    primaryKey({ columns: [tabela.empresaId, tabela.id] }),
    index("horarios_empresa_ativo_idx").on(tabela.empresaId, tabela.ativo)
  ]
);

// Postos (bloco 03b, 0033): o cargo com UM horário dentro de um setor, local ou sublocal (P-62), com as vagas previstas (decisão do
// Marco, 03/12/2026: a quantidade prevista é por posto). Vêm do documento cicluz-location-tree-v1, na mesma projeção de "locais".
// cargo_id é o id do cargo na tela ("ref:N" no de referência, o id próprio no cadastrado); horario_id aponta para horarios sem FK
// (o modelo pode chegar depois, de outro aparelho).
export const postos = pgTable(
  "postos",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    id: text("id").notNull(),
    localId: text("local_id").notNull(),
    cargoId: text("cargo_id").notNull(),
    horarioId: text("horario_id"),
    contratacao: text("contratacao").notNull(),
    pagamento: text("pagamento").notNull(),
    vagasPrevistas: smallint("vagas_previstas").notNull().default(1)
  },
  (tabela) => [
    primaryKey({ columns: [tabela.empresaId, tabela.id] }),
    foreignKey({ columns: [tabela.empresaId, tabela.localId], foreignColumns: [locais.empresaId, locais.id], name: "postos_local_fk" }),
    check("postos_vagas_previstas_check", sql`${tabela.vagasPrevistas} between 0 and 99`),
    index("postos_empresa_local_idx").on(tabela.empresaId, tabela.localId)
  ]
);

// Colaboradores (bloco 04a, 0035): um cadastro só para candidato e colaborador (decisão do Marco, 03/12/2026), com a situação
// candidato → ativo → inativo, ou cancelado. CPF, WhatsApp e e-mail ficam cifrados (api/src/cripto/dados-pessoais.ts, D-02); o
// CPF repetido é barrado pelo hash de busca, sem o banco ver o número. Regime não mora aqui: contratação e pagamento vêm do posto.
// O id é o mesmo de colaboradores_acesso e de perfis_usuarios.colaborador_id.
export const colaboradores = pgTable(
  "colaboradores",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    id: text("id").notNull(),
    situacao: text("situacao").notNull().default("candidato"),
    nome: text("nome").notNull(),
    cpfCifrado: text("cpf_cifrado").notNull(),
    cpfHash: text("cpf_hash").notNull(),
    whatsappCifrado: text("whatsapp_cifrado"),
    emailCifrado: text("email_cifrado"),
    // Sem cifra: fora da lista da D-02; serve aos aniversariantes do mês.
    nascimento: date("nascimento", { mode: "string" }),
    // Preferência do candidato sem posto; com posto, vale o horário do posto.
    turno: text("turno"),
    // Quando o DP ativou a pessoa pela primeira vez (bloco 05a, 0037): só com exame admissional APTO, período de teste aprovado e
    // Cadastro Completo (a API confere). Reativar depois de inativo não muda.
    ativadoEm: timestamp("ativado_em", { withTimezone: true }),
    ativadoPor: text("ativado_por"),
    versao: integer("versao").notNull().default(1),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    primaryKey({ columns: [tabela.empresaId, tabela.id] }),
    check("colaboradores_situacao_check", sql`${tabela.situacao} IN ('candidato','ativo','inativo','cancelado')`),
    uniqueIndex("colaboradores_cpf_uq").on(tabela.empresaId, tabela.cpfHash)
  ]
);

// Posto de cada colaborador (bloco 04a, 0035): UM por vez (P-62, decisão do Marco 03/12/2026). Trocar encerra o anterior com a data
// de fim; o histórico fica. posto_id sem FK: a tabela postos é refeita a cada gravação do organograma (a API confere que ele existe).
export const colaboradorPostos = pgTable(
  "colaborador_postos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id").notNull(),
    colaboradorId: text("colaborador_id").notNull(),
    postoId: text("posto_id").notNull(),
    inicio: date("inicio", { mode: "string" }).notNull(),
    fim: date("fim", { mode: "string" }),
    criadoPor: text("criado_por").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    foreignKey({
      columns: [tabela.empresaId, tabela.colaboradorId],
      foreignColumns: [colaboradores.empresaId, colaboradores.id],
      name: "colaborador_postos_colaborador_fk"
    }),
    check("colaborador_postos_fim_check", sql`${tabela.fim} IS NULL OR ${tabela.fim} >= ${tabela.inicio}`),
    uniqueIndex("colaborador_postos_um_aberto").on(tabela.empresaId, tabela.colaboradorId).where(sql`${tabela.fim} IS NULL`),
    index("colaborador_postos_posto_idx").on(tabela.empresaId, tabela.postoId).where(sql`${tabela.fim} IS NULL`)
  ]
);

// Cadastro Completo (bloco 04b, 0036): um por colaborador (decisão do Marco, 04/12/2026). Dados pessoais, endereço e dependentes num
// documento só, cifrado (contexto "colaboradores.completo", D-02): o banco não vê nada além do número de dependentes. Ler e gravar é
// de quem edita colaboradores. O nome, o CPF e o nascimento continuam em colaboradores (a mesma pessoa, sem cópia solta).
export const colaboradorCompleto = pgTable(
  "colaborador_completo",
  {
    empresaId: uuid("empresa_id").notNull(),
    colaboradorId: text("colaborador_id").notNull(),
    dadosCifrados: text("dados_cifrados").notNull(),
    dependentes: integer("dependentes").notNull().default(0),
    concluidoPor: text("concluido_por").notNull(),
    concluidoEm: timestamp("concluido_em", { withTimezone: true }).notNull().defaultNow(),
    versao: integer("versao").notNull().default(1),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    primaryKey({ name: "colaborador_completo_pk", columns: [tabela.empresaId, tabela.colaboradorId] }),
    foreignKey({
      columns: [tabela.empresaId, tabela.colaboradorId],
      foreignColumns: [colaboradores.empresaId, colaboradores.id],
      name: "colaborador_completo_colaborador_fk"
    }),
    check("colaborador_completo_dependentes_check", sql`${tabela.dependentes} between 0 and 100`)
  ]
);

// Exames ocupacionais (bloco 05a, 0037; decisão do Marco, 06/12/2026: os 5 tipos no servidor, regras de validade e periodicidade no
// bloco 06). As colunas são o que a trava da admissão precisa ler (tipo, agenda, resultado); o encaminhamento inteiro (empresa, cópia
// dos dados da pessoa, unidade, ASO) fica num documento cifrado (contexto "colaboradores.exame", D-02). Um APTO admissional por pessoa.
export const colaboradorExames = pgTable(
  "colaborador_exames",
  {
    empresaId: uuid("empresa_id").notNull(),
    id: text("id").notNull(),
    colaboradorId: text("colaborador_id").notNull(),
    tipo: text("tipo").notNull(),
    agenda: text("agenda").notNull().default("pendente"),
    data: date("data", { mode: "string" }),
    hora: text("hora"),
    resultado: text("resultado").notNull().default("aguardando"),
    resultadoEm: timestamp("resultado_em", { withTimezone: true }),
    // Bloco 06 (0040): próximo periódico — o do ASO ou o APTO + a periodicidade do cargo. Fica aberto para o aviso de vencimento.
    venceEm: date("vence_em", { mode: "string" }),
    dadosCifrados: text("dados_cifrados").notNull(),
    versao: integer("versao").notNull().default(1),
    criadoPor: text("criado_por").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    primaryKey({ name: "colaborador_exames_pk", columns: [tabela.empresaId, tabela.id] }),
    foreignKey({
      columns: [tabela.empresaId, tabela.colaboradorId],
      foreignColumns: [colaboradores.empresaId, colaboradores.id],
      name: "colaborador_exames_colaborador_fk"
    }),
    check(
      "colaborador_exames_tipo_check",
      sql`${tabela.tipo} IN ('admissional','periodico','retorno','mudanca_funcao','demissional')`
    ),
    check("colaborador_exames_agenda_check", sql`${tabela.agenda} IN ('pendente','agendado','realizado','cancelado')`),
    check("colaborador_exames_resultado_check", sql`${tabela.resultado} IN ('aguardando','apto','nao_apto')`),
    check("colaborador_exames_hora_check", sql`${tabela.hora} IS NULL OR ${tabela.hora} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'`),
    check(
      "colaborador_exames_agendado_check",
      sql`${tabela.agenda} <> 'agendado' OR (${tabela.data} IS NOT NULL AND ${tabela.hora} IS NOT NULL)`
    ),
    uniqueIndex("colaborador_exames_um_apto")
      .on(tabela.empresaId, tabela.colaboradorId)
      .where(sql`${tabela.tipo} = 'admissional' AND ${tabela.resultado} = 'apto'`),
    index("colaborador_exames_vence_em_idx")
      .on(tabela.empresaId, tabela.venceEm)
      .where(sql`${tabela.venceEm} IS NOT NULL`)
  ]
);

// Exames por cargo (bloco 06, 0040; decisão do Marco, 06/12/2026): de quantos em quantos meses é o periódico e uma SUGESTÃO de
// complementares, que vem marcada na guia e o DP pode mudar (o PCMSO e o médico decidem). A chave é a mesma de cargos ("ref:3").
export const cargoExames = pgTable(
  "cargo_exames",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    cargoChave: text("cargo_chave").notNull(),
    periodicidadeMeses: integer("periodicidade_meses"),
    complementares: text("complementares").array().notNull().default(sql`'{}'`),
    observacao: text("observacao"),
    versao: integer("versao").notNull().default(1),
    atualizadoPor: text("atualizado_por").notNull(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    primaryKey({ columns: [tabela.empresaId, tabela.cargoChave] }),
    check(
      "cargo_exames_periodicidade_check",
      sql`${tabela.periodicidadeMeses} IS NULL OR ${tabela.periodicidadeMeses} BETWEEN 1 AND 60`
    ),
    check("cargo_exames_observacao_check", sql`${tabela.observacao} IS NULL OR length(${tabela.observacao}) <= 500`)
  ]
);

// Exames próprios da vaga (ficha da vaga, 0071; P-81 D5, Marco 10/12/2026): no molde de cargo_exames, substituem os do cargo para
// quem está no posto. posto_id sem FK (postos é refeita a cada gravação da Área / Setor / Local; a API confere). cargo_chave = cargo
// do posto quando foi gravado: o posto que mudou de cargo não usa esta linha (fica guardada).
export const postoExames = pgTable(
  "posto_exames",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    postoId: text("posto_id").notNull(),
    cargoChave: text("cargo_chave").notNull(),
    periodicidadeMeses: integer("periodicidade_meses"),
    complementares: text("complementares").array().notNull().default(sql`'{}'`),
    observacao: text("observacao"),
    versao: integer("versao").notNull().default(1),
    atualizadoPor: text("atualizado_por").notNull(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    primaryKey({ name: "posto_exames_pk", columns: [tabela.empresaId, tabela.postoId] }),
    check(
      "posto_exames_periodicidade_check",
      sql`${tabela.periodicidadeMeses} IS NULL OR ${tabela.periodicidadeMeses} BETWEEN 1 AND 60`
    ),
    check("posto_exames_observacao_check", sql`${tabela.observacao} IS NULL OR length(${tabela.observacao}) <= 500`)
  ]
);

// Período de Teste (bloco 05a, 0037): um por candidato, entre o exame admissional APTO e o Cadastro Completo. A situação (aguardando
// início, em andamento, prazo encerrado) sai das datas; a decisão é sempre do DP (aprovado ou reprovado), com quem e quando.
export const colaboradorPeriodoTeste = pgTable(
  "colaborador_periodo_teste",
  {
    empresaId: uuid("empresa_id").notNull(),
    colaboradorId: text("colaborador_id").notNull(),
    inicio: date("inicio", { mode: "string" }).notNull(),
    fim: date("fim", { mode: "string" }).notNull(),
    cancelado: boolean("cancelado").notNull().default(false),
    observacoes: text("observacoes"),
    decisao: text("decisao"),
    decididoPor: text("decidido_por"),
    decididoEm: timestamp("decidido_em", { withTimezone: true }),
    versao: integer("versao").notNull().default(1),
    criadoPor: text("criado_por").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    primaryKey({ name: "colaborador_periodo_teste_pk", columns: [tabela.empresaId, tabela.colaboradorId] }),
    foreignKey({
      columns: [tabela.empresaId, tabela.colaboradorId],
      foreignColumns: [colaboradores.empresaId, colaboradores.id],
      name: "colaborador_periodo_teste_colaborador_fk"
    }),
    check("colaborador_periodo_teste_datas_check", sql`${tabela.fim} >= ${tabela.inicio}`),
    check("colaborador_periodo_teste_decisao_check", sql`${tabela.decisao} IS NULL OR ${tabela.decisao} IN ('aprovado','reprovado')`),
    check("colaborador_periodo_teste_decidido_check", sql`(${tabela.decisao} IS NULL) = (${tabela.decididoEm} IS NULL)`)
  ]
);

// Contrato de experiência (0074, 11/12/2026, P-89): um por colaborador, registrado em DES - Contrato de Trabalho e acompanhado em
// DES - Período de Teste. Começa na admissão; 1ª etapa e uma prorrogação só, no máximo 90 dias somados (CLT art. 445, parágrafo único, e
// art. 451). As datas de fim saem do início e dos dias (shared/src/dp/experiencia.ts); o aviso de vencimento é o parâmetro do DP
// aviso_experiencia_dias. Antes ficava só no aparelho (localStorage de dist/contracts.js).
export const colaboradorContratoExperiencia = pgTable(
  "colaborador_contrato_experiencia",
  {
    empresaId: uuid("empresa_id").notNull(),
    colaboradorId: text("colaborador_id").notNull(),
    inicio: date("inicio", { mode: "string" }).notNull(),
    primeiraEtapaDias: integer("primeira_etapa_dias").notNull(),
    prorrogacaoDias: integer("prorrogacao_dias").notNull().default(0),
    observacoes: text("observacoes"),
    versao: integer("versao").notNull().default(1),
    criadoPor: text("criado_por").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoPor: text("atualizado_por").notNull(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    primaryKey({ name: "colaborador_contrato_experiencia_pk", columns: [tabela.empresaId, tabela.colaboradorId] }),
    foreignKey({
      columns: [tabela.empresaId, tabela.colaboradorId],
      foreignColumns: [colaboradores.empresaId, colaboradores.id],
      name: "colaborador_contrato_experiencia_colaborador_fk"
    }),
    check("colaborador_contrato_experiencia_primeira_check", sql`${tabela.primeiraEtapaDias} BETWEEN 1 AND 90`),
    check("colaborador_contrato_experiencia_prorrogacao_check", sql`${tabela.prorrogacaoDias} BETWEEN 0 AND 89`),
    check(
      "colaborador_contrato_experiencia_total_check",
      sql`${tabela.primeiraEtapaDias} + ${tabela.prorrogacaoDias} <= 90`
    ),
    check(
      "colaborador_contrato_experiencia_observacoes_check",
      sql`${tabela.observacoes} IS NULL OR length(${tabela.observacoes}) <= 2000`
    )
  ]
);

// Checklist de admissão e de demissão (bloco 05b, 0038; o 05c usa a mesma tabela com processo 'demissao'). A situação de cada item
// sai da fonte dele (exame, período, Cadastro Completo, ativação no servidor; documentos, contrato e uniforme nas telas de sempre);
// aqui fica só o que é manual: quem responde pela pendência, o prazo, a observação e, nos itens sem fonte (capacitação) ou sem
// "não aplicável" na própria tela (uniforme), a situação marcada pelo DP. Uma linha por item; a lista de itens está no shared.
export const colaboradorChecklist = pgTable(
  "colaborador_checklist",
  {
    empresaId: uuid("empresa_id").notNull(),
    colaboradorId: text("colaborador_id").notNull(),
    processo: text("processo").notNull(),
    item: text("item").notNull(),
    situacao: text("situacao"),
    concluidoEm: date("concluido_em", { mode: "string" }),
    responsavelId: text("responsavel_id"),
    prazo: date("prazo", { mode: "string" }),
    observacao: text("observacao"),
    versao: integer("versao").notNull().default(1),
    criadoPor: text("criado_por").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoPor: text("atualizado_por").notNull(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    primaryKey({ name: "colaborador_checklist_pk", columns: [tabela.empresaId, tabela.colaboradorId, tabela.processo, tabela.item] }),
    foreignKey({
      columns: [tabela.empresaId, tabela.colaboradorId],
      foreignColumns: [colaboradores.empresaId, colaboradores.id],
      name: "colaborador_checklist_colaborador_fk"
    }),
    check("colaborador_checklist_processo_check", sql`${tabela.processo} IN ('admissao','demissao')`),
    check("colaborador_checklist_item_check", sql`${tabela.item} ~ '^[a-z_]{2,30}$'`),
    check("colaborador_checklist_situacao_check", sql`${tabela.situacao} IS NULL OR ${tabela.situacao} IN ('entregue','nao_aplicavel')`),
    check("colaborador_checklist_concluido_check", sql`(${tabela.situacao} IS NOT DISTINCT FROM 'entregue') = (${tabela.concluidoEm} IS NOT NULL)`),
    check("colaborador_checklist_motivo_check", sql`${tabela.situacao} IS DISTINCT FROM 'nao_aplicavel' OR ${tabela.observacao} IS NOT NULL`),
    check("colaborador_checklist_observacao_check", sql`${tabela.observacao} IS NULL OR length(${tabela.observacao}) <= 500`)
  ]
);

// Devolução no desligamento (0076, 11/12/2026, P-91): crachá, chave e EPI que ficam fora do DES - Uniformes (o uniforme e o EPI entregues
// por lá já entram em "Uniformes devolvidos"). O DP lista o que a pessoa tem a devolver e registra a devolução; o item "Crachá, chave
// e EPI devolvidos" do checklist da demissão sai daqui. Item lançado por engano é retirado (removido_em), nunca apagado.
export const colaboradorDevolucoes = pgTable(
  "colaborador_devolucoes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id").notNull(),
    colaboradorId: text("colaborador_id").notNull(),
    tipo: text("tipo").notNull(),
    descricao: text("descricao").notNull(),
    identificacao: text("identificacao"),
    situacao: text("situacao").notNull().default("pendente"),
    devolvidoEm: date("devolvido_em", { mode: "string" }),
    observacao: text("observacao"),
    removidoPor: text("removido_por"),
    removidoEm: timestamp("removido_em", { withTimezone: true }),
    versao: integer("versao").notNull().default(1),
    criadoPor: text("criado_por").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoPor: text("atualizado_por").notNull(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    foreignKey({
      columns: [tabela.empresaId, tabela.colaboradorId],
      foreignColumns: [colaboradores.empresaId, colaboradores.id],
      name: "colaborador_devolucoes_colaborador_fk"
    }),
    index("colaborador_devolucoes_pessoa_idx").on(tabela.empresaId, tabela.colaboradorId),
    check("colaborador_devolucoes_tipo_check", sql`${tabela.tipo} IN ('cracha','chave','epi','outro')`),
    check("colaborador_devolucoes_descricao_check", sql`length(${tabela.descricao}) BETWEEN 1 AND 120`),
    check(
      "colaborador_devolucoes_identificacao_check",
      sql`${tabela.identificacao} IS NULL OR length(${tabela.identificacao}) <= 60`
    ),
    check("colaborador_devolucoes_situacao_check", sql`${tabela.situacao} IN ('pendente','devolvido','nao_devolvido')`),
    check("colaborador_devolucoes_devolvido_check", sql`(${tabela.situacao} = 'devolvido') = (${tabela.devolvidoEm} IS NOT NULL)`),
    check(
      "colaborador_devolucoes_motivo_check",
      sql`${tabela.situacao} <> 'nao_devolvido' OR ${tabela.observacao} IS NOT NULL`
    ),
    check("colaborador_devolucoes_observacao_check", sql`${tabela.observacao} IS NULL OR length(${tabela.observacao}) <= 500`),
    check("colaborador_devolucoes_removido_check", sql`(${tabela.removidoEm} IS NULL) = (${tabela.removidoPor} IS NULL)`)
  ]
);

// Desligamento (DP bloco 05c, 0039): sai do aparelho e vai ao servidor. Um em andamento por pessoa (índice único parcial); concluir
// inativa a pessoa na mesma transação; cancelar mantém ativa. Os anteriores ficam como histórico (nunca se apagam).
export const colaboradorDesligamentos = pgTable(
  "colaborador_desligamentos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id").notNull(),
    colaboradorId: text("colaborador_id").notNull(),
    situacao: text("situacao").notNull().default("andamento"),
    iniciadoPor: text("iniciado_por").notNull(),
    iniciadoEm: timestamp("iniciado_em", { withTimezone: true }).notNull().defaultNow(),
    dataDesligamento: date("data_desligamento", { mode: "string" }),
    observacoes: text("observacoes"),
    exameId: text("exame_id"),
    concluidoPor: text("concluido_por"),
    concluidoEm: timestamp("concluido_em", { withTimezone: true }),
    canceladoPor: text("cancelado_por"),
    canceladoEm: timestamp("cancelado_em", { withTimezone: true }),
    versao: integer("versao").notNull().default(1)
  },
  (tabela) => [
    foreignKey({
      columns: [tabela.empresaId, tabela.colaboradorId],
      foreignColumns: [colaboradores.empresaId, colaboradores.id],
      name: "colaborador_desligamentos_colaborador_fk"
    }),
    uniqueIndex("colaborador_desligamentos_um_andamento")
      .on(tabela.empresaId, tabela.colaboradorId)
      .where(sql`${tabela.situacao} = 'andamento'`),
    check("colaborador_desligamentos_situacao_check", sql`${tabela.situacao} IN ('andamento','concluido','cancelado')`),
    check(
      "colaborador_desligamentos_concluido_check",
      sql`(${tabela.situacao} = 'concluido') = (${tabela.dataDesligamento} IS NOT NULL AND ${tabela.concluidoEm} IS NOT NULL)`
    ),
    check("colaborador_desligamentos_cancelado_check", sql`(${tabela.situacao} = 'cancelado') = (${tabela.canceladoEm} IS NOT NULL)`),
    check("colaborador_desligamentos_observacoes_check", sql`${tabela.observacoes} IS NULL OR length(${tabela.observacoes}) <= 1000`)
  ]
);

// Capacitação (DP bloco 15.1, 0061): treinamentos com o link do vídeo (arquivo só com o bucket R2) e o quiz de múltipla escolha
// (shared/src/dp/treinamentos-regras.ts valida as perguntas; o banco só exige a lista). Sem apagar: desativa. cargos = chaves de cargo
// ("ref:3", como cargo_exames); vazio = todos.
export const dpTreinamentos = pgTable(
  "dp_treinamentos",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    id: text("id").notNull(),
    titulo: text("titulo").notNull(),
    descricao: text("descricao"),
    videoUrl: text("video_url").notNull(),
    cargos: text("cargos").array().notNull().default(sql`'{}'`),
    perguntas: jsonb("perguntas").$type<{ id: string; enunciado: string; alternativas: string[]; correta: number }[]>().notNull().default(sql`'[]'::jsonb`),
    ativo: boolean("ativo").notNull().default(true),
    versao: integer("versao").notNull().default(1),
    criadoPor: text("criado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoPor: text("atualizado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    primaryKey({ name: "dp_treinamentos_pk", columns: [tabela.empresaId, tabela.id] }),
    check("dp_treinamentos_titulo_check", sql`length(trim(${tabela.titulo})) BETWEEN 3 AND 120`),
    check("dp_treinamentos_descricao_check", sql`${tabela.descricao} IS NULL OR length(${tabela.descricao}) <= 1000`),
    check("dp_treinamentos_video_check", sql`${tabela.videoUrl} ~ '^https://' AND length(${tabela.videoUrl}) <= 500`),
    check("dp_treinamentos_perguntas_check", sql`jsonb_typeof(${tabela.perguntas}) = 'array'`),
    uniqueIndex("dp_treinamentos_titulo_uq").on(tabela.empresaId, sql`lower(trim(${tabela.titulo}))`).where(sql`${tabela.ativo}`)
  ]
);

// Quem fez cada treinamento (0061): a pessoa responde o quiz no aparelho do DP e o servidor corrige. Não se edita nem se apaga: outra
// tentativa é outro registro. respostas guarda o quiz daquele dia com a alternativa escolhida (o histórico continua legível se o
// quiz mudar depois); treinamento_versao diz qual versão foi respondida.
export const dpTreinamentoRegistros = pgTable(
  "dp_treinamento_registros",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id").notNull(),
    colaboradorId: text("colaborador_id").notNull(),
    treinamentoId: text("treinamento_id").notNull(),
    treinamentoVersao: integer("treinamento_versao").notNull(),
    data: date("data", { mode: "string" }).notNull(),
    acertos: smallint("acertos").notNull(),
    total: smallint("total").notNull(),
    nota: smallint("nota").notNull(),
    respostas: jsonb("respostas").$type<{ enunciado: string; alternativas: string[]; correta: number; escolhida: number }[]>().notNull(),
    registradoPor: text("registrado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id),
    registradoEm: timestamp("registrado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    foreignKey({
      columns: [tabela.empresaId, tabela.colaboradorId],
      foreignColumns: [colaboradores.empresaId, colaboradores.id],
      name: "dp_treinamento_registros_colaborador_fk"
    }),
    foreignKey({
      columns: [tabela.empresaId, tabela.treinamentoId],
      foreignColumns: [dpTreinamentos.empresaId, dpTreinamentos.id],
      name: "dp_treinamento_registros_treinamento_fk"
    }),
    check(
      "dp_treinamento_registros_nota_check",
      sql`${tabela.total} >= 1 AND ${tabela.acertos} BETWEEN 0 AND ${tabela.total} AND ${tabela.nota} BETWEEN 0 AND 100`
    ),
    index("dp_treinamento_registros_colaborador_idx").on(tabela.empresaId, tabela.colaboradorId, tabela.data)
  ]
);
