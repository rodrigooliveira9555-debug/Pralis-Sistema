import { and, desc, eq } from "drizzle-orm";
import { dpParametros, usuarioAutenticacao } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

type Executor = TransacaoBanco | typeof banco;

export async function vigenciasDaEmpresa(empresaId: string) {
  return banco
    .select({
      chave: dpParametros.chave,
      valor: dpParametros.valor,
      vigenteDesde: dpParametros.vigenteDesde,
      motivo: dpParametros.motivo,
      criadoPor: usuarioAutenticacao.name,
      criadoEm: dpParametros.criadoEm
    })
    .from(dpParametros)
    .innerJoin(usuarioAutenticacao, eq(usuarioAutenticacao.id, dpParametros.criadoPor))
    .where(eq(dpParametros.empresaId, empresaId))
    .orderBy(dpParametros.chave, desc(dpParametros.vigenteDesde));
}

export async function vigenciasDoParametro(empresaId: string, chave: string) {
  return banco
    .select({ valor: dpParametros.valor, vigenteDesde: dpParametros.vigenteDesde })
    .from(dpParametros)
    .where(and(eq(dpParametros.empresaId, empresaId), eq(dpParametros.chave, chave)));
}

export async function vigencia(executor: Executor, empresaId: string, chave: string, vigenteDesde: string) {
  const [linha] = await executor
    .select()
    .from(dpParametros)
    .where(and(eq(dpParametros.empresaId, empresaId), eq(dpParametros.chave, chave), eq(dpParametros.vigenteDesde, vigenteDesde)));
  return linha ?? null;
}

// Devolve false quando já existe vigência nessa data (a chave primária barra a segunda).
export async function inserirVigencia(
  tx: TransacaoBanco,
  dados: { empresaId: string; chave: string; valor: number; vigenteDesde: string; motivo: string; criadoPor: string }
) {
  const inseridas = await tx.insert(dpParametros).values(dados).onConflictDoNothing().returning({ chave: dpParametros.chave });
  return inseridas.length > 0;
}

export async function apagarVigencia(tx: TransacaoBanco, empresaId: string, chave: string, vigenteDesde: string) {
  await tx
    .delete(dpParametros)
    .where(and(eq(dpParametros.empresaId, empresaId), eq(dpParametros.chave, chave), eq(dpParametros.vigenteDesde, vigenteDesde)));
}
