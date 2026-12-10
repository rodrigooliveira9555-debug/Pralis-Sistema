import { and, asc, eq, inArray, or, sql } from "drizzle-orm";
import { locaisDaProducaoNaArvore, PatrimonioDominio } from "@cicluz/shared";
import { documentos, locais, patrimonioBemProcessos, patrimonioBemUtensilios, patrimonioBens, produtos, produtosLocaisVenda, produtosRegraPedido, produtosUtensilios, tiposProcesso } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

export type LinhaBem = typeof patrimonioBens.$inferSelect;
export type NovoBem = typeof patrimonioBens.$inferInsert;
type Executor = typeof banco | TransacaoBanco;

// Vínculos lidos junto com o bem (ordenados para a resposta ser estável). As colunas do bem vão com o nome da
// tabela escrito: interpoladas, sairiam sem ele e casariam com a coluna da subconsulta (vínculo de outra empresa).
const processoIdsSql = sql<string[]>`coalesce((select array_agg(p.tipo_processo_id order by p.tipo_processo_id) from ${patrimonioBemProcessos} p
  where p.empresa_id = "patrimonio_bens"."empresa_id" and p.bem_id = "patrimonio_bens"."id"), '{}')`;
const utensilioIdsSql = sql<string[]>`coalesce((select array_agg(u.utensilio_id order by u.utensilio_id) from ${patrimonioBemUtensilios} u
  where u.empresa_id = "patrimonio_bens"."empresa_id" and u.bem_id = "patrimonio_bens"."id"), '{}')`;
const colunasComVinculos = { bem: patrimonioBens, processoIds: processoIdsSql, utensilioIds: utensilioIdsSql };
export type BemComVinculos = { bem: LinhaBem; processoIds: string[]; utensilioIds: string[] };

export async function listarBens(empresaId: string): Promise<BemComVinculos[]> {
  return banco.select(colunasComVinculos).from(patrimonioBens).where(eq(patrimonioBens.empresaId, empresaId)).orderBy(asc(patrimonioBens.nome));
}

/** P-76 (resposta 10): os locais que ficam na produção (regra em locaisDaProducaoNaArvore, no shared). */
export async function locaisDaProducao(empresaId: string, executor: Executor = banco): Promise<Set<string>> {
  const linhas = await executor.select({ id: locais.id, paiId: locais.paiId, nome: locais.nome }).from(locais).where(eq(locais.empresaId, empresaId));
  return locaisDaProducaoNaArvore(linhas);
}

export async function obterBem(empresaId: string, id: string, executor: Executor = banco): Promise<BemComVinculos | null> {
  const [linha] = await executor
    .select(colunasComVinculos)
    .from(patrimonioBens)
    .where(and(eq(patrimonioBens.empresaId, empresaId), eq(patrimonioBens.id, id)))
    .limit(1);
  return linha ?? null;
}

export async function idsDeBens(empresaId: string, ids: string[], executor: Executor = banco) {
  if (!ids.length) return new Set<string>();
  const r = await executor.select({ id: patrimonioBens.id }).from(patrimonioBens).where(and(eq(patrimonioBens.empresaId, empresaId), inArray(patrimonioBens.id, ids)));
  return new Set(r.map((x) => x.id));
}

export async function idsDeProcessos(empresaId: string, ids: string[], executor: Executor = banco) {
  if (!ids.length) return new Set<string>();
  const r = await executor.select({ id: tiposProcesso.id }).from(tiposProcesso).where(and(eq(tiposProcesso.empresaId, empresaId), inArray(tiposProcesso.id, ids)));
  return new Set(r.map((x) => x.id));
}

/** Número de patrimônio já usado por OUTRO bem (a tela mostra a mensagem antes do erro do banco). */
export async function donoDoNumero(tx: TransacaoBanco, empresaId: string, numero: string) {
  const [linha] = await tx
    .select({ id: patrimonioBens.id, nome: patrimonioBens.nome })
    .from(patrimonioBens)
    .where(and(eq(patrimonioBens.empresaId, empresaId), eq(patrimonioBens.numero, numero)))
    .limit(1);
  return linha ?? null;
}

export async function inserirBem(tx: TransacaoBanco, linha: NovoBem) {
  await tx.insert(patrimonioBens).values(linha);
}

// Grava só se a versão ainda é a que a tela tinha; devolve true ou false (alguém salvou antes).
export async function atualizarComVersao(tx: TransacaoBanco, empresaId: string, id: string, versao: number, dados: Partial<NovoBem>) {
  const [linha] = await tx
    .update(patrimonioBens)
    .set({ ...dados, versao: sql`${patrimonioBens.versao} + 1`, atualizadoEm: new Date() })
    .where(and(eq(patrimonioBens.empresaId, empresaId), eq(patrimonioBens.id, id), eq(patrimonioBens.versao, versao)))
    .returning({ id: patrimonioBens.id });
  return Boolean(linha);
}

/** Equipamentos em que o bem entra como utensílio (impede excluir um utensílio em uso, RI03). */
export async function equipamentosQueUsam(tx: TransacaoBanco, empresaId: string, utensilioId: string) {
  return tx
    .select({ id: patrimonioBens.id, nome: patrimonioBens.nome })
    .from(patrimonioBemUtensilios)
    .innerJoin(patrimonioBens, and(eq(patrimonioBens.empresaId, patrimonioBemUtensilios.empresaId), eq(patrimonioBens.id, patrimonioBemUtensilios.bemId)))
    .where(and(eq(patrimonioBemUtensilios.empresaId, empresaId), eq(patrimonioBemUtensilios.utensilioId, utensilioId)));
}

/** Produtos cuja Ficha (Etapa 1) usa este bem como equipamento principal ou como utensílio (RI03). */
export async function fichasQueUsam(tx: TransacaoBanco, empresaId: string, bemId: string) {
  const comoEquipamento = tx
    .select({ id: produtos.id, nome: produtos.nome })
    .from(produtosRegraPedido)
    .innerJoin(produtos, and(eq(produtos.empresaId, produtosRegraPedido.empresaId), eq(produtos.id, produtosRegraPedido.produtoId)))
    .where(and(eq(produtosRegraPedido.empresaId, empresaId), eq(produtosRegraPedido.equipamentoId, bemId)));
  const comoUtensilio = tx
    .select({ id: produtos.id, nome: produtos.nome })
    .from(produtosUtensilios)
    .innerJoin(produtos, and(eq(produtos.empresaId, produtosUtensilios.empresaId), eq(produtos.id, produtosUtensilios.produtoId)))
    .where(and(eq(produtosUtensilios.empresaId, empresaId), eq(produtosUtensilios.utensilioId, bemId)));
  const todos = [...(await comoEquipamento), ...(await comoUtensilio)];
  return [...new Map(todos.map((p) => [p.id, p])).values()];
}

/** O documento da Produção do site antigo (as fichas técnicas moram nele até a Ficha Técnica nova, bloco C). null = a empresa não tem. */
export async function documentoDaProducao(empresaId: string, executor: Executor = banco): Promise<string | null> {
  const [l] = await executor
    .select({ valor: documentos.valor })
    .from(documentos)
    .where(and(eq(documentos.empresaId, empresaId), eq(documentos.chave, "cicluz-producao-v1")));
  return l?.valor ?? null;
}

/** Nomes dos produtos (para dizer de qual produto é a ficha técnica). */
export async function nomesDeProdutos(empresaId: string, ids: string[], executor: Executor = banco) {
  if (!ids.length) return new Map<string, string>();
  const r = await executor.select({ id: produtos.id, nome: produtos.nome }).from(produtos).where(and(eq(produtos.empresaId, empresaId), inArray(produtos.id, ids)));
  return new Map(r.map((p) => [p.id, p.nome]));
}

/** Produtos que têm este bem (balcão ou vitrine) como local de venda (passo 6, 0027). */
export async function produtosQueVendemNo(tx: TransacaoBanco, empresaId: string, bemId: string) {
  return tx
    .select({ id: produtos.id, nome: produtos.nome })
    .from(produtosLocaisVenda)
    .innerJoin(produtos, and(eq(produtos.empresaId, produtosLocaisVenda.empresaId), eq(produtos.id, produtosLocaisVenda.produtoId)))
    .where(and(eq(produtosLocaisVenda.empresaId, empresaId), eq(produtosLocaisVenda.bemId, bemId)));
}

export async function excluirComVersao(tx: TransacaoBanco, empresaId: string, id: string, versao: number) {
  await tx.delete(patrimonioBemProcessos).where(and(eq(patrimonioBemProcessos.empresaId, empresaId), eq(patrimonioBemProcessos.bemId, id)));
  await tx.delete(patrimonioBemUtensilios).where(and(eq(patrimonioBemUtensilios.empresaId, empresaId), eq(patrimonioBemUtensilios.bemId, id)));
  const r = await tx
    .delete(patrimonioBens)
    .where(and(eq(patrimonioBens.empresaId, empresaId), eq(patrimonioBens.id, id), eq(patrimonioBens.versao, versao)))
    .returning({ id: patrimonioBens.id });
  return r.length > 0;
}

/** Troca os vínculos do bem pelos da tela (a tabela é a fonte; o que sai, sai). */
export async function trocarVinculos(tx: TransacaoBanco, empresaId: string, bemId: string, processoIds: string[], utensilioIds: string[]) {
  await tx.delete(patrimonioBemProcessos).where(and(eq(patrimonioBemProcessos.empresaId, empresaId), eq(patrimonioBemProcessos.bemId, bemId)));
  await tx.delete(patrimonioBemUtensilios).where(and(eq(patrimonioBemUtensilios.empresaId, empresaId), eq(patrimonioBemUtensilios.bemId, bemId)));
  if (processoIds.length) await tx.insert(patrimonioBemProcessos).values(processoIds.map((tipoProcessoId) => ({ empresaId, bemId, tipoProcessoId })));
  if (utensilioIds.length) await tx.insert(patrimonioBemUtensilios).values(utensilioIds.map((utensilioId) => ({ empresaId, bemId, utensilioId })));
}

/**
 * Em quais equipamentos o utensílio entra (UT.03): é o mesmo vínculo da lista de utensílios de cada equipamento (PT.04). Põe o utensílio nos
 * equipamentos de `entrar` e tira dos de `sair`; cada equipamento que mudou ganha versão nova (quem o editava vê que mudou).
 */
export async function trocarEquipamentosDoUtensilio(tx: TransacaoBanco, empresaId: string, utensilioId: string, entrar: string[], sair: string[], por: string) {
  if (sair.length) await tx.delete(patrimonioBemUtensilios).where(and(eq(patrimonioBemUtensilios.empresaId, empresaId), eq(patrimonioBemUtensilios.utensilioId, utensilioId), inArray(patrimonioBemUtensilios.bemId, sair)));
  if (entrar.length) await tx.insert(patrimonioBemUtensilios).values(entrar.map((bemId) => ({ empresaId, bemId, utensilioId }))).onConflictDoNothing();
  const mudaram = [...entrar, ...sair];
  if (mudaram.length)
    await tx
      .update(patrimonioBens)
      .set({ versao: sql`${patrimonioBens.versao} + 1`, atualizadoEm: new Date(), atualizadoPor: por })
      .where(and(eq(patrimonioBens.empresaId, empresaId), inArray(patrimonioBens.id, mudaram)));
}
/* ---------- Transferência (uma vez por empresa) ---------- */
export async function travarTransferencia(tx: TransacaoBanco, empresaId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"patrimonio:" + empresaId}))`);
}
// Insere só o que não existe (mesmo id ou mesmo número de patrimônio): nunca sobrescreve.
export async function inserirSeNaoExiste(tx: TransacaoBanco, linhas: NovoBem[]) {
  if (!linhas.length) return;
  await tx.insert(patrimonioBens).values(linhas).onConflictDoNothing();
}
/** Bens de uma transferência que não concluiu (ainda com os vínculos guardados): saem para entrar o documento de agora. */
export async function apagarNaoConcluidos(tx: TransacaoBanco, empresaId: string) {
  const ids = (await bensComVinculosPendentes(tx, empresaId)).map((b) => b.id);
  if (!ids.length) return;
  await tx.delete(patrimonioBemProcessos).where(and(eq(patrimonioBemProcessos.empresaId, empresaId), inArray(patrimonioBemProcessos.bemId, ids)));
  await tx.delete(patrimonioBemUtensilios).where(and(eq(patrimonioBemUtensilios.empresaId, empresaId), or(inArray(patrimonioBemUtensilios.bemId, ids), inArray(patrimonioBemUtensilios.utensilioId, ids))));
  await tx.delete(patrimonioBens).where(and(eq(patrimonioBens.empresaId, empresaId), inArray(patrimonioBens.id, ids)));
}
export async function bensComVinculosPendentes(tx: TransacaoBanco, empresaId: string) {
  return tx
    .select({ id: patrimonioBens.id, dados: patrimonioBens.dados })
    .from(patrimonioBens)
    .where(and(eq(patrimonioBens.empresaId, empresaId), sql`${patrimonioBens.dados} ? '_vinculosPendentes'`));
}
export async function gravarDados(tx: TransacaoBanco, empresaId: string, id: string, dados: Record<string, unknown>) {
  await tx.update(patrimonioBens).set({ dados }).where(and(eq(patrimonioBens.empresaId, empresaId), eq(patrimonioBens.id, id)));
}

/* ---------- Catálogo de processos ---------- */
/**
 * A1: a carga inicial dos 19 processos (a mesma da migration 0065) numa empresa. Só insere: o id ou o nome (sem diferença de maiúsculas)
 * que a empresa já tem fica como está. Usada quando a empresa é criada.
 */
export async function inserirProcessosIniciais(empresaId: string, executor: Executor = banco) {
  await executor
    .insert(tiposProcesso)
    .values(PatrimonioDominio.PROCESSOS_INICIAIS.map(([id, nome]) => ({ empresaId, id, nome })))
    .onConflictDoNothing();
}

export async function listarTiposProcesso(empresaId: string) {
  return banco
    .select({
      id: tiposProcesso.id,
      nome: tiposProcesso.nome,
      ativo: tiposProcesso.ativo,
      usos: sql<number>`(select count(*) from ${patrimonioBemProcessos} p where p.empresa_id = "tipos_processo"."empresa_id" and p.tipo_processo_id = "tipos_processo"."id")`.mapWith(Number),
      fichas: sql<number>`(select count(*) from ${produtosRegraPedido} r where r.empresa_id = "tipos_processo"."empresa_id" and r.processo_id = "tipos_processo"."id")`.mapWith(Number)
    })
    .from(tiposProcesso)
    .where(eq(tiposProcesso.empresaId, empresaId))
    .orderBy(asc(tiposProcesso.nome));
}
export async function nomeDeProcessoEmUso(empresaId: string, nome: string, menosId: string | null) {
  const r = await banco
    .select({ id: tiposProcesso.id })
    .from(tiposProcesso)
    .where(and(eq(tiposProcesso.empresaId, empresaId), sql`lower(${tiposProcesso.nome}) = lower(${nome})`));
  return r.some((x) => x.id !== menosId);
}
export async function inserirTipoProcesso(empresaId: string, id: string, nome: string, ativo: boolean) {
  await banco.insert(tiposProcesso).values({ empresaId, id, nome, ativo });
}
export async function atualizarTipoProcesso(empresaId: string, id: string, nome: string, ativo: boolean) {
  const r = await banco
    .update(tiposProcesso)
    .set({ nome, ativo, atualizadoEm: new Date() })
    .where(and(eq(tiposProcesso.empresaId, empresaId), eq(tiposProcesso.id, id)))
    .returning({ id: tiposProcesso.id });
  return r.length > 0;
}
