import { and, asc, countDistinct, eq, ne, sql } from "drizzle-orm";
import {
  clientes,
  clientesOrigem,
  clientesTransferencia,
} from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

// VND - Clientes (P-71). Sempre filtrado pela empresa de quem pergunta.
export type LinhaCliente = typeof clientes.$inferSelect;
export type NovoCliente = typeof clientes.$inferInsert;
type Executor = typeof banco | TransacaoBanco;

export async function listarClientes(empresaId: string) {
  return banco
    .select()
    .from(clientes)
    .where(eq(clientes.empresaId, empresaId))
    .orderBy(asc(clientes.nomeExibicao), asc(clientes.id));
}

export async function obterCliente(
  executor: Executor,
  empresaId: string,
  id: string,
) {
  const [linha] = await executor
    .select()
    .from(clientes)
    .where(and(eq(clientes.empresaId, empresaId), eq(clientes.id, id)));
  return linha ?? null;
}

/** Trava a linha para a edição (duas gravações ao mesmo tempo: a segunda espera e confere a versão). */
export async function obterParaEditar(
  tx: TransacaoBanco,
  empresaId: string,
  id: string,
) {
  const [linha] = await tx
    .select()
    .from(clientes)
    .where(and(eq(clientes.empresaId, empresaId), eq(clientes.id, id)))
    .for("update");
  return linha ?? null;
}

/** Insere; devolve false se o id já existe na empresa (a cópia roda de novo sem duplicar). */
export async function inserirCliente(executor: Executor, linha: NovoCliente) {
  const feitas = await executor
    .insert(clientes)
    .values(linha)
    .onConflictDoNothing()
    .returning({ id: clientes.id });
  return feitas.length > 0;
}

export async function atualizarComVersao(
  tx: TransacaoBanco,
  empresaId: string,
  id: string,
  versao: number,
  dados: Partial<NovoCliente>,
) {
  const [linha] = await tx
    .update(clientes)
    .set({
      ...dados,
      versao: sql`${clientes.versao} + 1`,
      atualizadoEm: new Date(),
    })
    .where(
      and(
        eq(clientes.empresaId, empresaId),
        eq(clientes.id, id),
        eq(clientes.versao, versao),
      ),
    )
    .returning({ id: clientes.id });
  return linha ?? null;
}

/* ---------- Cópia do aparelho (P-71, 6 e 11) ---------- */
export async function guardarOriginal(
  tx: TransacaoBanco,
  dados: {
    empresaId: string;
    clienteId: string;
    motivo: "transferencia" | "quarentena";
    originalCifrado: string;
    originalHmac: string;
    detalhe: string | null;
    recebidoPor: string;
  },
) {
  await tx.insert(clientesOrigem).values(dados).onConflictDoNothing();
}

export async function estadoTransferencia(
  executor: Executor,
  empresaId: string,
) {
  const [linha] = await executor
    .select()
    .from(clientesTransferencia)
    .where(eq(clientesTransferencia.empresaId, empresaId));
  return linha ?? null;
}

/** Recebidos = clientes diferentes guardados como transferidos; quarentena = os que só ficaram de quarentena. */
export async function contarOriginais(tx: TransacaoBanco, empresaId: string) {
  const [recebidos] = await tx
    .select({ n: countDistinct(clientesOrigem.clienteId) })
    .from(clientesOrigem)
    .where(
      and(
        eq(clientesOrigem.empresaId, empresaId),
        eq(clientesOrigem.motivo, "transferencia"),
      ),
    );
  const [quarentena] = await tx
    .select({ n: countDistinct(clientesOrigem.clienteId) })
    .from(clientesOrigem)
    .where(
      and(
        eq(clientesOrigem.empresaId, empresaId),
        eq(clientesOrigem.motivo, "quarentena"),
        sql`(not exists (select 1 from ${clientesOrigem} t where t.empresa_id = ${clientesOrigem.empresaId} and t.cliente_id = ${clientesOrigem.clienteId} and t.motivo = 'transferencia') or ${clientesOrigem.detalhe} like 'divergente%')`,
      ),
    );
  return {
    recebidos: Number(recebidos?.n ?? 0),
    quarentena: Number(quarentena?.n ?? 0),
  };
}

export async function gravarTransferencia(
  tx: TransacaoBanco,
  dados: {
    empresaId: string;
    esperados: number;
    recebidos: number;
    quarentena: number;
    atorId: string;
    concluir: boolean;
  },
) {
  const agora = new Date();
  // Concluída: esperados = recebidos (o banco exige o par). Não concluída: volta a em andamento (reabre se um lote tardio trouxe
  // quarentena ou divergência).
  const conclusao = dados.concluir
    ? { situacao: "concluida", concluidaEm: agora, concluidaPor: dados.atorId, esperados: dados.recebidos }
    : { situacao: "em_andamento", concluidaEm: null, concluidaPor: null };
  await tx
    .insert(clientesTransferencia)
    .values({
      empresaId: dados.empresaId,
      esperados: dados.esperados,
      recebidos: dados.recebidos,
      quarentena: dados.quarentena,
      iniciadaPor: dados.atorId,
      ...conclusao,
    })
    .onConflictDoUpdate({
      target: clientesTransferencia.empresaId,
      set: {
        esperados: dados.esperados,
        recebidos: dados.recebidos,
        quarentena: dados.quarentena,
        ...conclusao,
      },
    });
}

/** P-71 (9): outro cliente com o mesmo nome e o mesmo WhatsApp (pelo hash; o WhatsApp de ninguém é aberto para comparar). */
export async function existeMesmoNomeEWhatsapp(
  tx: TransacaoBanco,
  empresaId: string,
  id: string,
  nomeExibicao: string,
  whatsappHash: string,
) {
  const [achou] = await tx
    .select({ id: clientes.id })
    .from(clientes)
    .where(
      and(
        eq(clientes.empresaId, empresaId),
        ne(clientes.id, id),
        eq(clientes.whatsappHash, whatsappHash),
        sql`lower(${clientes.nomeExibicao}) = lower(${nomeExibicao})`,
      ),
    )
    .limit(1);
  return Boolean(achou);
}

/** Clientes com contrato gerado (pasta VND - Contratos Clientes). */
export async function listarComContrato(empresaId: string) {
  return banco
    .select()
    .from(clientes)
    .where(and(eq(clientes.empresaId, empresaId), sql`(${clientes.contrato} ->> 'temDocumento') = 'true'`))
    .orderBy(asc(clientes.nomeExibicao));
}

/** Quantos contratos de cliente usam a empresa (id do documento de Dados da Empresa) como contratada. */
export async function contarContratosDaEmpresa(empresaId: string, empresaDocId: string) {
  const [linha] = await banco
    .select({ n: sql<number>`count(*)::int` })
    .from(clientes)
    .where(
      and(
        eq(clientes.empresaId, empresaId),
        eq(clientes.contratadaEmpresaDocId, empresaDocId),
        sql`(${clientes.contrato} ->> 'temDocumento') = 'true'`,
      ),
    );
  return Number(linha?.n ?? 0);
}
