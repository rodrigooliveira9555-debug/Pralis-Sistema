import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { dpAvaliacoesSetor, dpAvaliacoesSetorItens, locais, patrimonioBens, produtos, usuarioAutenticacao } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

type Executor = TransacaoBanco | typeof banco;

export async function lugares(empresaId: string) {
  return banco
    .select({ id: locais.id, nome: locais.nome, paiId: locais.paiId, nivel: locais.nivel })
    .from(locais)
    .where(eq(locais.empresaId, empresaId))
    .orderBy(asc(locais.nivel), asc(locais.ordem));
}

// Insumos, embalagens e materiais de apoio (conversa L437): produtos comprados, ativos e liberados para compra (os que o pedido
// urgente de Compras oferece).
export async function insumos(executor: Executor, empresaId: string, ids?: string[]) {
  if (ids && !ids.length) return [];
  return executor
    .select({ id: produtos.id, nome: produtos.nome })
    .from(produtos)
    .where(
      and(
        eq(produtos.empresaId, empresaId),
        eq(produtos.status, "ativo"),
        eq(produtos.liberadoCompra, true),
        eq(produtos.origem, "comprado"),
        ids ? inArray(produtos.id, ids) : undefined
      )
    )
    .orderBy(sql`lower(${produtos.nome})`);
}

// Bens que estão em uso no lugar e abaixo dele (ativos ou já em manutenção). Baixado, inativo, em estoque e emprestado não se avaliam.
export async function bensDosLugares(executor: Executor, empresaId: string, localIds: string[], ids?: string[]) {
  if (!localIds.length || (ids && !ids.length)) return [];
  return executor
    .select({ id: patrimonioBens.id, nome: patrimonioBens.nome, numero: patrimonioBens.numero, situacao: patrimonioBens.situacao, localId: patrimonioBens.localId })
    .from(patrimonioBens)
    .where(
      and(
        eq(patrimonioBens.empresaId, empresaId),
        inArray(patrimonioBens.localId, localIds),
        inArray(patrimonioBens.situacao, ["ativo", "manutencao"]),
        ids ? inArray(patrimonioBens.id, ids) : undefined
      )
    )
    .orderBy(sql`lower(${patrimonioBens.nome})`);
}

export type NovoItem = Omit<typeof dpAvaliacoesSetorItens.$inferInsert, "empresaId" | "avaliacaoId" | "id">;
export async function inserir(tx: TransacaoBanco, empresaId: string, a: { localId: string; observacao: string; avaliadoPor: string }, itens: NovoItem[]) {
  const [l] = await tx.insert(dpAvaliacoesSetor).values({ empresaId, ...a }).returning({ id: dpAvaliacoesSetor.id });
  const avaliacaoId = l!.id;
  await tx.insert(dpAvaliacoesSetorItens).values(itens.map((i) => ({ ...i, empresaId, avaliacaoId })));
  return avaliacaoId;
}

const avaliador = alias(usuarioAutenticacao, "avaliador");
const decisor = alias(usuarioAutenticacao, "decisor");

// Pendentes (todas) e confirmadas (as mais recentes), com quem avaliou e quem decidiu.
export async function pendencias(empresaId: string, confirmadas = 200) {
  const base = () =>
    banco
      .select({ i: dpAvaliacoesSetorItens, localId: dpAvaliacoesSetor.localId, avaliadoEm: dpAvaliacoesSetor.avaliadoEm, avaliadoPor: avaliador.name, decididoPor: decisor.name })
      .from(dpAvaliacoesSetorItens)
      .innerJoin(dpAvaliacoesSetor, and(eq(dpAvaliacoesSetor.empresaId, dpAvaliacoesSetorItens.empresaId), eq(dpAvaliacoesSetor.id, dpAvaliacoesSetorItens.avaliacaoId)))
      .innerJoin(avaliador, eq(avaliador.id, dpAvaliacoesSetor.avaliadoPor))
      .leftJoin(decisor, eq(decisor.id, dpAvaliacoesSetorItens.decididoPor));
  const [abertas, feitas] = await Promise.all([
    base()
      .where(and(eq(dpAvaliacoesSetorItens.empresaId, empresaId), eq(dpAvaliacoesSetorItens.situacao, "pendente")))
      .orderBy(asc(dpAvaliacoesSetor.avaliadoEm), asc(dpAvaliacoesSetorItens.nome)),
    base()
      .where(and(eq(dpAvaliacoesSetorItens.empresaId, empresaId), eq(dpAvaliacoesSetorItens.situacao, "confirmada")))
      .orderBy(desc(dpAvaliacoesSetorItens.decididoEm))
      .limit(confirmadas)
  ]);
  return [...abertas, ...feitas];
}

/** As manutenções gravadas nos bens (para mostrar se a aberta pela avaliação já foi feita). */
export async function manutencoesDosBens(empresaId: string, bemIds: string[]) {
  if (!bemIds.length) return [];
  return banco
    .select({ id: patrimonioBens.id, manutencoes: sql<unknown>`${patrimonioBens.dados} -> 'manutencoes'` })
    .from(patrimonioBens)
    .where(and(eq(patrimonioBens.empresaId, empresaId), inArray(patrimonioBens.id, bemIds)));
}

export async function itemParaDecidir(tx: TransacaoBanco, empresaId: string, id: string) {
  const [l] = await tx
    .select()
    .from(dpAvaliacoesSetorItens)
    .where(and(eq(dpAvaliacoesSetorItens.empresaId, empresaId), eq(dpAvaliacoesSetorItens.id, id)))
    .for("update")
    .limit(1);
  return l ?? null;
}

export async function bemTravado(tx: TransacaoBanco, empresaId: string, id: string) {
  const [l] = await tx
    .select({ id: patrimonioBens.id, situacao: patrimonioBens.situacao, dados: patrimonioBens.dados })
    .from(patrimonioBens)
    .where(and(eq(patrimonioBens.empresaId, empresaId), eq(patrimonioBens.id, id)))
    .for("update")
    .limit(1);
  return l ?? null;
}

export async function gravarDadosDoBem(tx: TransacaoBanco, empresaId: string, id: string, dados: Record<string, unknown>, usuarioId: string) {
  await tx
    .update(patrimonioBens)
    .set({ dados, versao: sql`${patrimonioBens.versao} + 1`, atualizadoEm: new Date(), atualizadoPor: usuarioId })
    .where(and(eq(patrimonioBens.empresaId, empresaId), eq(patrimonioBens.id, id)));
}

export async function decidir(
  tx: TransacaoBanco,
  empresaId: string,
  id: string,
  d: Pick<typeof dpAvaliacoesSetorItens.$inferInsert, "situacao" | "prazo" | "manutencaoId" | "solicitacaoRef" | "decididoPor" | "motivoDescarte">
) {
  await tx
    .update(dpAvaliacoesSetorItens)
    .set({ ...d, decididoEm: new Date() })
    .where(and(eq(dpAvaliacoesSetorItens.empresaId, empresaId), eq(dpAvaliacoesSetorItens.id, id), eq(dpAvaliacoesSetorItens.situacao, "pendente")));
}
