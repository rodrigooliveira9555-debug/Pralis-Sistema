import { and, desc, eq, gte, isNotNull, lt } from "drizzle-orm";
import { whatsappMensagens } from "@cicluz/db/schema";
import type { Whatsapp as W } from "@cicluz/shared";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

type Executor = TransacaoBanco | typeof banco;

export type NovaMensagem = {
  empresaId: string;
  direcao: "enviada" | "recebida";
  provedorId: string | null;
  numeroHash: string;
  numeroFinal: string;
  colaboradorId: string | null;
  finalidade: W.Finalidade | null;
  referenciaId: string | null;
  situacao: "enviada" | "bloqueada_teste" | "falhou" | "recebida";
  textoCifrado: string | null;
  erro: string | null;
  enviadoPor: string | null;
  whatsappEm: Date | null;
};

export async function inserirMensagem(executor: Executor, m: NovaMensagem): Promise<{ id: string; criadoEm: Date }> {
  const [linha] = await executor
    .insert(whatsappMensagens)
    .values(m)
    .returning({ id: whatsappMensagens.id, criadoEm: whatsappMensagens.criadoEm });
  return linha!;
}

/** Recebida: o mesmo key.id duas vezes (a Evolution reenvia) não grava de novo. null = já estava gravada. */
export async function inserirRecebida(executor: Executor, m: NovaMensagem): Promise<{ id: string; criadoEm: Date } | null> {
  const [linha] = await executor
    .insert(whatsappMensagens)
    .values(m)
    .onConflictDoNothing()
    .returning({ id: whatsappMensagens.id, criadoEm: whatsappMensagens.criadoEm });
  return linha ?? null;
}

export async function mensagem(executor: Executor, empresaId: string, id: string) {
  const [linha] = await executor
    .select()
    .from(whatsappMensagens)
    .where(and(eq(whatsappMensagens.empresaId, empresaId), eq(whatsappMensagens.id, id)))
    .limit(1);
  return linha ?? null;
}

/** Retenção (LGPD, P-88): apaga o texto das mensagens criadas antes do instante. Hora, final do número e vínculos ficam. */
export async function apagarTextosAntes(antes: Date): Promise<number> {
  const linhas = await banco
    .update(whatsappMensagens)
    .set({ textoCifrado: null })
    .where(and(lt(whatsappMensagens.criadoEm, antes), isNotNull(whatsappMensagens.textoCifrado)))
    .returning({ id: whatsappMensagens.id });
  return linhas.length;
}

/** Recebidas de uma pessoa que chegaram ao servidor entre os dois instantes, a mais nova primeiro. */
export async function recebidasDaPessoa(empresaId: string, colaboradorId: string, desde: Date, ate: Date) {
  return banco
    .select({
      id: whatsappMensagens.id,
      textoCifrado: whatsappMensagens.textoCifrado,
      whatsappEm: whatsappMensagens.whatsappEm,
      criadoEm: whatsappMensagens.criadoEm
    })
    .from(whatsappMensagens)
    .where(
      and(
        eq(whatsappMensagens.empresaId, empresaId),
        eq(whatsappMensagens.colaboradorId, colaboradorId),
        eq(whatsappMensagens.direcao, "recebida"),
        gte(whatsappMensagens.criadoEm, desde),
        lt(whatsappMensagens.criadoEm, ate)
      )
    )
    .orderBy(desc(whatsappMensagens.criadoEm))
    .limit(30);
}
