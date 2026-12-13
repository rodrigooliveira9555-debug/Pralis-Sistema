import { and, asc, desc, eq, inArray, lte } from "drizzle-orm";
import { dpCoberturaChamados as chamados, dpCoberturaConvites as convites, whatsappMensagens } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

// Chamados de cobertura e convites às reservas (Mapa da Loja, 11.3/11.5; 0068). Sempre filtrado pela empresa.
type Executor = TransacaoBanco | typeof banco;
export type LinhaChamado = typeof chamados.$inferSelect;
export type LinhaConvite = typeof convites.$inferSelect;

export async function garantirChamado(tx: TransacaoBanco, c: { empresaId: string; dia: string; postoId: string; vagas: number; criadoPor: string }) {
  await tx.insert(chamados).values(c).onConflictDoNothing();
  const [linha] = await tx
    .select()
    .from(chamados)
    .where(and(eq(chamados.empresaId, c.empresaId), eq(chamados.dia, c.dia), eq(chamados.postoId, c.postoId)))
    .for("update")
    .limit(1);
  return linha!;
}

export async function chamadoTravado(tx: TransacaoBanco, empresaId: string, id: string) {
  const [linha] = await tx
    .select()
    .from(chamados)
    .where(and(eq(chamados.empresaId, empresaId), eq(chamados.id, id)))
    .for("update")
    .limit(1);
  return linha ?? null;
}

export async function ajustarChamado(tx: TransacaoBanco, id: string, campos: { vagas?: number; situacao?: "aberto" | "preenchido" }) {
  await tx.update(chamados).set(campos).where(eq(chamados.id, id));
}

export async function convitesDoChamado(executor: Executor, chamadoId: string) {
  return executor.select().from(convites).where(eq(convites.chamadoId, chamadoId)).orderBy(asc(convites.enviadoEm));
}

/** null = a pessoa já foi convidada para este chamado (o índice único decide, mesmo com dois cliques ao mesmo tempo). */
export async function inserirConvite(
  tx: TransacaoBanco,
  c: { empresaId: string; chamadoId: string; colaboradorId: string; enviadoPor: string }
): Promise<string | null> {
  const [linha] = await tx.insert(convites).values(c).onConflictDoNothing().returning({ id: convites.id });
  return linha?.id ?? null;
}

/** Só quando a mensagem não saiu (falha da Evolution ou número fora da lista de teste): o convite nunca chegou à pessoa. */
export async function desfazerConvite(id: string) {
  await banco.delete(convites).where(and(eq(convites.id, id), eq(convites.situacao, "enviado")));
}

export async function ligarMensagem(id: string, mensagemId: string) {
  await banco.update(convites).set({ mensagemId }).where(eq(convites.id, id));
}

/** Os convites de hoje que a resposta da pessoa pode responder: ainda em aberto (ou com a vaga já preenchida), que saíram de verdade
 *  pelo chip antes da resposta. provedorId é o id da mensagem do convite no WhatsApp (a pessoa pode citá-la ao responder). */
export async function convitesAbertosDaPessoaNoDia(empresaId: string, colaboradorId: string, dia: string, ate: Date) {
  return banco
    .select({ convite: convites, provedorId: whatsappMensagens.provedorId })
    .from(convites)
    .innerJoin(chamados, eq(chamados.id, convites.chamadoId))
    .innerJoin(whatsappMensagens, eq(whatsappMensagens.id, convites.mensagemId))
    .where(
      and(
        eq(convites.empresaId, empresaId),
        eq(convites.colaboradorId, colaboradorId),
        eq(chamados.dia, dia),
        inArray(convites.situacao, ["enviado", "vaga_preenchida"]),
        lte(convites.enviadoEm, ate)
      )
    )
    .orderBy(desc(convites.enviadoEm));
}

export async function conviteTravado(tx: TransacaoBanco, id: string) {
  const [linha] = await tx.select().from(convites).where(eq(convites.id, id)).for("update").limit(1);
  return linha ?? null;
}

export async function responder(
  tx: TransacaoBanco,
  id: string,
  campos: { situacao: "aceito" | "recusado" | "vaga_preenchida"; respondidoEm: Date | null; respostaMensagemId: string }
) {
  await tx.update(convites).set(campos).where(eq(convites.id, id));
}

/** Vaga completa: os convites ainda sem resposta viram "vaga_preenchida". Devolve quem estava esperando. */
export async function fecharAbertos(tx: TransacaoBanco, chamadoId: string) {
  return tx
    .update(convites)
    .set({ situacao: "vaga_preenchida" })
    .where(and(eq(convites.chamadoId, chamadoId), eq(convites.situacao, "enviado")))
    .returning({ id: convites.id, colaboradorId: convites.colaboradorId });
}

/** Chamados e convites do dia (o Mapa mostra a situação de cada reserva convidada e conta quem aceitou). */
export async function coberturasDoDia(empresaId: string, dia: string) {
  const lista = await banco
    .select()
    .from(chamados)
    .where(and(eq(chamados.empresaId, empresaId), eq(chamados.dia, dia)));
  if (!lista.length) return [];
  const todos = await banco
    .select()
    .from(convites)
    .where(inArray(convites.chamadoId, lista.map((c) => c.id)))
    .orderBy(asc(convites.enviadoEm));
  return lista.map((c) => ({ chamado: c, convites: todos.filter((x) => x.chamadoId === c.id) }));
}
