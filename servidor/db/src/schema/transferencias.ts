import { sql } from "drizzle-orm";
import { bigint, boolean, check, date, index, integer, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { usuarioAutenticacao } from "./autenticacao.ts";
import { empresas } from "./cadastro.ts";

// CNT - Transferências (0110, migração para TypeScript, 22/12/2026; P-48). A Nova Transferência passou de esboço a gravar no servidor.
// Dinheiro em CENTAVOS (inteiro): o total e as somas de Notas e de Moedas da calculadora (P-48 h). As contas vêm do cadastro CNT - Grupos
// de Contas, cuja chave é o NOME (tabela derivada `contas`, reconstruída a cada gravação do documento): por isso não há FK; a API confere
// que a conta existe e está ativa no momento de gravar e guarda o nome, como os lançamentos fazem (lancamentos.conta_nome).

export const transferencias = pgTable(
  "transferencias",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    data: date("data").notNull(),
    valorCentavos: bigint("valor_centavos", { mode: "number" }).notNull(),
    notasCentavos: bigint("notas_centavos", { mode: "number" }).notNull(),
    moedasCentavos: bigint("moedas_centavos", { mode: "number" }).notNull(),
    origemConta: text("origem_conta").notNull(),
    lacreComLacre: boolean("lacre_com_lacre").notNull(),
    lacreNumero: text("lacre_numero"),
    // Tempo de aceite (P-51): só guardado; o que acontece ao vencer ainda não foi decidido.
    aceiteModo: text("aceite_modo"),
    aceiteDias: integer("aceite_dias"),
    aceiteHoras: text("aceite_horas"),
    observacao: text("observacao").notNull().default(""),
    criadoPor: text("criado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    check("transferencias_valor_check", sql`${t.valorCentavos} > 0 and ${t.valorCentavos} = ${t.notasCentavos} + ${t.moedasCentavos}`),
    check("transferencias_lacre_check", sql`${t.lacreComLacre} = (${t.lacreNumero} is not null and length(${t.lacreNumero}) between 1 and 100)`),
    check(
      "transferencias_aceite_check",
      sql`(${t.aceiteModo} is null and ${t.aceiteDias} is null and ${t.aceiteHoras} is null) or (${t.aceiteModo} in ('dias', 'horas', 'ambos') and (${t.aceiteModo} = 'horas') = (${t.aceiteDias} is null) and (${t.aceiteModo} = 'dias') = (${t.aceiteHoras} is null) and (${t.aceiteDias} is null or ${t.aceiteDias} between 1 and 365) and (${t.aceiteHoras} is null or ${t.aceiteHoras} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'))`
    ),
    check("transferencias_observacao_check", sql`length(${t.observacao}) <= 500`),
    index("transferencias_empresa_data_idx").on(t.empresaId, t.data)
  ]
);

// Destino (um ou vários, com Múltiplo destino). A origem nunca é destino e a mesma conta não se repete.
export const transferenciasDestinos = pgTable(
  "transferencias_destinos",
  {
    transferenciaId: uuid("transferencia_id")
      .notNull()
      .references(() => transferencias.id, { onDelete: "cascade" }),
    posicao: integer("posicao").notNull(),
    contaNome: text("conta_nome").notNull()
  },
  (t) => [
    primaryKey({ columns: [t.transferenciaId, t.posicao] }),
    uniqueIndex("transferencias_destinos_conta_idx").on(t.transferenciaId, sql`lower(${t.contaNome})`)
  ]
);

// Transferências de retorno (Retorno 1, 2…, cada uma com ou sem lacre).
export const transferenciasRetornos = pgTable(
  "transferencias_retornos",
  {
    transferenciaId: uuid("transferencia_id")
      .notNull()
      .references(() => transferencias.id, { onDelete: "cascade" }),
    posicao: integer("posicao").notNull(),
    comLacre: boolean("com_lacre").notNull(),
    lacreNumero: text("lacre_numero")
  },
  (t) => [
    primaryKey({ columns: [t.transferenciaId, t.posicao] }),
    check("transferencias_retornos_lacre_check", sql`${t.comLacre} = (${t.lacreNumero} is not null and length(${t.lacreNumero}) between 1 and 100)`)
  ]
);
