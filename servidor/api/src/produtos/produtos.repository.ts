import { and, asc, count, desc, eq, ilike, inArray, ne, or, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { documentos, empresas, finGrupos, locais, patrimonioBens, produtos, produtosCodigo, produtosLocaisVenda } from "@cicluz/db/schema";
import type { FiltroProdutos, GrupoParaCasar, LocalParaCasar } from "@cicluz/shared";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

export type LinhaProduto = typeof produtos.$inferSelect;
export type NovoProduto = typeof produtos.$inferInsert;
type Executor = typeof banco | TransacaoBanco;

/* ---------- Alertas calculados na consulta (grupos e locais são tabelas derivadas) ----------
 * As colunas do produto vão com o nome da tabela ESCRITO ("produtos"."..."): interpoladas pelo drizzle saem sem ele e, dentro
 * da subconsulta, casariam com a coluna da tabela de dentro (ex.: g.empresa_id = g.empresa_id), e o grupo ou o local de OUTRA
 * empresa apagaria o alerta (achado em 02/12/2026; teste "alerta 'sem grupo' e 'sem local' não some..."). */
const semGrupoSql = sql<boolean>`(
  "produtos"."grupo_id" is null
  or not exists (select 1 from ${finGrupos} g where g.empresa_id = "produtos"."empresa_id" and g.colecao = 'mercadorias'
                 and g.item_id = "produtos"."grupo_id" and g.pai_id is null)
  or ("produtos"."subgrupo_id" is not null and not exists (select 1 from ${finGrupos} s where s.empresa_id = "produtos"."empresa_id"
                 and s.colecao = 'mercadorias' and s.item_id = "produtos"."subgrupo_id" and s.pai_id = "produtos"."grupo_id"))
)`;
const semLocalSql = sql<boolean>`(
  "produtos"."local_id" is null
  or not exists (select 1 from ${locais} l where l.empresa_id = "produtos"."empresa_id" and l.id = "produtos"."local_id")
)`;
// Fora da regra (P-72, resposta 6): só alerta; a trava liga depois que tudo estiver corrigido.
const nomeComNumeroSql = sql<boolean>`("produtos"."nome" ~ '[0-9]')`;
const barrasRepetidoSql = sql<boolean>`("produtos"."codigo_barras" is not null and exists (select 1 from ${produtos} o
  where o.empresa_id = "produtos"."empresa_id" and o.codigo_barras = "produtos"."codigo_barras" and o.id <> "produtos"."id"))`;
// Locais de venda em ordem (passo 6, 0027); mesma regra do nome da tabela escrito.
const locaisVendaSql = sql<string[]>`coalesce((select array_agg(lv.bem_id order by lv.ordem) from ${produtosLocaisVenda} lv
  where lv.empresa_id = "produtos"."empresa_id" and lv.produto_id = "produtos"."id"), '{}'::text[])`;
const colunasComAlerta = {
  produto: produtos, semGrupo: semGrupoSql, semLocal: semLocalSql, nomeComNumero: nomeComNumeroSql, barrasRepetido: barrasRepetidoSql, locaisVendaIds: locaisVendaSql
};
// Sem acento e sem caixa nos dois lados (o banco não tem a extensão unaccent).
const ACENTOS = ["áàâãäéèêëíìîïóòôõöúùûüç", "aaaaaeeeeiiiiooooouuuuc"] as const;
const dobrarSql = (coluna: SQL | AnyPgColumn) => sql`translate(lower(coalesce(${coluna}, '')), ${ACENTOS[0]}, ${ACENTOS[1]})`;
export const dobrar = (texto: string) => {
  let t = texto.toLowerCase();
  for (let i = 0; i < ACENTOS[0].length; i++) t = t.split(ACENTOS[0][i]!).join(ACENTOS[1][i]!);
  return t;
};

function condicoes(empresaId: string, filtro: FiltroProdutos, { semVinculo = true } = {}) {
  const c: SQL[] = [eq(produtos.empresaId, empresaId)];
  if (filtro.status !== "todos") c.push(eq(produtos.status, filtro.status));
  if (filtro.tipo) c.push(eq(produtos.tipo, filtro.tipo));
  if (filtro.grupoId) c.push(eq(produtos.grupoId, filtro.grupoId));
  if (filtro.busca) {
    const termo = `%${dobrar(filtro.busca).replace(/[\\%_]/g, (x) => "\\" + x)}%`;
    c.push(
      or(
        sql`${dobrarSql(produtos.nome)} like ${termo}`,
        sql`${dobrarSql(produtos.descricao)} like ${termo}`,
        sql`${dobrarSql(produtos.marca)} like ${termo}`,
        ilike(produtos.codigoInterno, termo),
        ilike(produtos.codigoBarras, termo)
      )!
    );
  }
  if (semVinculo && filtro.vinculo === "sem_grupo") c.push(semGrupoSql);
  if (semVinculo && filtro.vinculo === "sem_local") c.push(semLocalSql);
  if (semVinculo && filtro.vinculo === "sem_vinculo") c.push(sql`(${semGrupoSql} or ${semLocalSql})`);
  return and(...c)!;
}

const ORDEM = {
  recentes: [desc(produtos.criadoEm), asc(produtos.nome)],
  nome: [asc(produtos.nome)],
  codigo: [asc(sql`length(${produtos.codigoInterno})`), asc(produtos.codigoInterno)]
} as const;

export async function listarProdutos(empresaId: string, filtro: FiltroProdutos) {
  const onde = condicoes(empresaId, filtro);
  const [{ total } = { total: 0 }] = await banco.select({ total: count() }).from(produtos).where(onde);
  const linhas = await banco
    .select(colunasComAlerta)
    .from(produtos)
    .where(onde)
    .orderBy(...ORDEM[filtro.ordem])
    .limit(filtro.tamanho)
    .offset((filtro.pagina - 1) * filtro.tamanho);
  return { total, linhas };
}

// Contagens dos chips (ativos/inativos e alertas dos ATIVOS), sem os filtros da tela.
export async function contarProdutos(empresaId: string) {
  const [linha] = await banco
    .select({
      ativos: sql<number>`count(*) filter (where ${produtos.status} = 'ativo')`.mapWith(Number),
      inativos: sql<number>`count(*) filter (where ${produtos.status} = 'inativo')`.mapWith(Number),
      semGrupo: sql<number>`count(*) filter (where ${produtos.status} = 'ativo' and ${semGrupoSql})`.mapWith(Number),
      semLocal: sql<number>`count(*) filter (where ${produtos.status} = 'ativo' and ${semLocalSql})`.mapWith(Number),
      semVinculo: sql<number>`count(*) filter (where ${produtos.status} = 'ativo' and (${semGrupoSql} or ${semLocalSql}))`.mapWith(Number)
    })
    .from(produtos)
    .where(eq(produtos.empresaId, empresaId));
  return linha ?? { ativos: 0, inativos: 0, semGrupo: 0, semLocal: 0, semVinculo: 0 };
}

export async function listarAtivos(empresaId: string) {
  return banco
    .select(colunasComAlerta)
    .from(produtos)
    .where(and(eq(produtos.empresaId, empresaId), eq(produtos.status, "ativo")))
    .orderBy(asc(produtos.nome));
}

export async function obterProduto(empresaId: string, id: string, executor: Executor = banco) {
  const [linha] = await executor
    .select(colunasComAlerta)
    .from(produtos)
    .where(and(eq(produtos.empresaId, empresaId), eq(produtos.id, id)))
    .limit(1);
  return linha ?? null;
}

/** P-72, resposta 6: o produto (outro que não `ignorarId`) que já tem este código de barras. */
export async function donoDoCodigoBarras(tx: TransacaoBanco, empresaId: string, codigoBarras: string, ignorarId: string | null) {
  const [linha] = await tx
    .select({ id: produtos.id, nome: produtos.nome, codigoInterno: produtos.codigoInterno })
    .from(produtos)
    .where(and(eq(produtos.empresaId, empresaId), eq(produtos.codigoBarras, codigoBarras), ...(ignorarId ? [ne(produtos.id, ignorarId)] : [])))
    .limit(1);
  return linha ?? null;
}

export async function existeCodigo(tx: TransacaoBanco, empresaId: string, codigoInterno: string) {
  const [linha] = await tx
    .select({ id: produtos.id })
    .from(produtos)
    .where(and(eq(produtos.empresaId, empresaId), eq(produtos.codigoInterno, codigoInterno)))
    .limit(1);
  return linha?.id ?? null;
}

/* ---------- Próximo código interno: linha travada até o fim da transação ---------- */
// Maior código de produto (abaixo de 700000) já gravado na tabela.
export async function maiorCodigoGravado(tx: TransacaoBanco, empresaId: string) {
  const [maior] = await tx
    .select({ maior: sql<number | null>`max(${produtos.codigoInterno}::bigint) filter (where ${produtos.codigoInterno} ~ '^[0-9]+$' and ${produtos.codigoInterno}::bigint < 700000)`.mapWith(Number) })
    .from(produtos)
    .where(eq(produtos.empresaId, empresaId));
  return maior?.maior ?? 0;
}
export async function travarUltimoCodigo(tx: TransacaoBanco, empresaId: string, piso: number) {
  await tx.insert(produtosCodigo).values({ empresaId, ultimo: piso }).onConflictDoNothing();
  const [linha] = await tx.select({ ultimo: produtosCodigo.ultimo }).from(produtosCodigo).where(eq(produtosCodigo.empresaId, empresaId)).for("update");
  // Código digitado em outro lugar (produto importado ou antigo) também conta.
  return Math.max(linha?.ultimo ?? piso, piso, await maiorCodigoGravado(tx, empresaId));
}
// Na transferência o catálogo ainda não vale (sem linha em produtos_codigo): serializa por empresa com trava da transação.
export async function travarEmpresa(tx: TransacaoBanco, empresaId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"produtos:" + empresaId}))`);
}
export async function gravarUltimoCodigo(tx: TransacaoBanco, empresaId: string, ultimo: number) {
  await tx
    .insert(produtosCodigo)
    .values({ empresaId, ultimo })
    .onConflictDoUpdate({ target: produtosCodigo.empresaId, set: { ultimo: sql`greatest(${produtosCodigo.ultimo}, ${ultimo})` } });
}

// Catálogo já está no servidor? (a linha de produtos_codigo nasce na primeira importação, transferência ou criação)
/** G3.05: o arredondamento do preço sugerido da empresa, em centavos. */
export async function arredondamentoDaEmpresa(empresaId: string) {
  const [l] = await banco.select({ v: empresas.arredondamentoPreco }).from(empresas).where(eq(empresas.id, empresaId)).limit(1);
  return l?.v ?? 1;
}
export async function gravarArredondamento(empresaId: string, centavos: number) {
  await banco.update(empresas).set({ arredondamentoPreco: centavos, atualizadoEm: new Date() }).where(eq(empresas.id, empresaId));
}
export async function catalogoAtivado(empresaId: string) {
  const [linha] = await banco.select({ ultimo: produtosCodigo.ultimo }).from(produtosCodigo).where(eq(produtosCodigo.empresaId, empresaId)).limit(1);
  return Boolean(linha);
}

// Insere só o que não existe (mesmo id, mesmo código interno ou mesmo id do app): nunca sobrescreve.
export async function inserirSeNaoExiste(tx: TransacaoBanco, linhas: NovoProduto[]) {
  if (!linhas.length) return [] as string[];
  const r = await tx.insert(produtos).values(linhas).onConflictDoNothing().returning({ id: produtos.id });
  return r.map((x) => x.id);
}
export async function idsExistentes(empresaId: string, ids: string[]) {
  if (!ids.length) return new Set<string>();
  const r = await banco.select({ id: produtos.id }).from(produtos).where(and(eq(produtos.empresaId, empresaId), inArray(produtos.id, ids)));
  return new Set(r.map((x) => x.id));
}

export async function inserirProduto(tx: TransacaoBanco, dados: NovoProduto) {
  await tx.insert(produtos).values(dados);
}

// Grava só se a versão ainda é a que a tela tinha; devolve a linha nova ou null (alguém salvou antes).
export async function atualizarComVersao(tx: TransacaoBanco, empresaId: string, id: string, versao: number, dados: Partial<NovoProduto>) {
  const [linha] = await tx
    .update(produtos)
    .set({ ...dados, versao: sql`${produtos.versao} + 1`, atualizadoEm: new Date() })
    .where(and(eq(produtos.empresaId, empresaId), eq(produtos.id, id), eq(produtos.versao, versao)))
    .returning({ id: produtos.id });
  return linha ?? null;
}

/* ---------- Importação e revinculação ---------- */
export async function produtosPorAppOuCodigo(tx: TransacaoBanco, empresaId: string, appIds: string[], codigos: string[]) {
  return tx
    .select()
    .from(produtos)
    .where(and(eq(produtos.empresaId, empresaId), or(inArray(produtos.appId, appIds.length ? appIds : [""]), inArray(produtos.codigoInterno, codigos.length ? codigos : [""]))));
}

export async function gravarProdutos(tx: TransacaoBanco, linhas: NovoProduto[]) {
  if (!linhas.length) return;
  await tx
    .insert(produtos)
    .values(linhas)
    .onConflictDoUpdate({
      target: [produtos.empresaId, produtos.id],
      set: {
        codigoInterno: sql`excluded.codigo_interno`,
        codigoBarras: sql`excluded.codigo_barras`,
        nome: sql`excluded.nome`,
        descricao: sql`excluded.descricao`,
        marca: sql`excluded.marca`,
        tipo: sql`excluded.tipo`,
        status: sql`excluded.status`,
        liberadoCompra: sql`excluded.liberado_compra`,
        grupoId: sql`excluded.grupo_id`,
        subgrupoId: sql`excluded.subgrupo_id`,
        localId: sql`excluded.local_id`,
        custo: sql`excluded.custo`,
        margem: sql`excluded.margem`,
        precoVenda: sql`excluded.preco_venda`,
        calculoAutomatico: sql`excluded.calculo_automatico`,
        dados: sql`excluded.dados`,
        appId: sql`excluded.app_id`,
        appLojaId: sql`excluded.app_loja_id`,
        origem: sql`excluded.origem`,
        papelProducao: sql`excluded.papel_producao`,
        situacaoFicha: sql`excluded.situacao_ficha`,
        atualizadoPor: sql`excluded.atualizado_por`,
        atualizadoEm: sql`now()`,
        versao: sql`${produtos.versao} + 1`
      }
    });
}

export async function todosOsProdutos(empresaId: string, executor: Executor = banco) {
  return executor.select().from(produtos).where(eq(produtos.empresaId, empresaId));
}

export async function atualizarVinculo(tx: TransacaoBanco, empresaId: string, id: string, v: { grupoId: string | null; subgrupoId: string | null; localId: string | null }) {
  await tx
    .update(produtos)
    .set({ ...v, versao: sql`${produtos.versao} + 1`, atualizadoEm: new Date() })
    .where(and(eq(produtos.empresaId, empresaId), eq(produtos.id, id)));
}

/* ---------- Grupos de mercadorias e árvore de locais da empresa (para casar por nome) ---------- */
export async function gruposParaCasar(empresaId: string, executor: Executor = banco): Promise<GrupoParaCasar[]> {
  const linhas = await executor
    .select({ id: finGrupos.itemId, paiId: finGrupos.paiId, nome: finGrupos.nome })
    .from(finGrupos)
    .where(and(eq(finGrupos.empresaId, empresaId), eq(finGrupos.colecao, "mercadorias")));
  return linhas
    .filter((l) => !l.paiId)
    .map((g) => ({ id: g.id, nome: g.nome, subgrupos: linhas.filter((s) => s.paiId === g.id).map((s) => ({ id: s.id, nome: s.nome })) }));
}

export async function locaisParaCasar(empresaId: string, executor: Executor = banco): Promise<LocalParaCasar[]> {
  const linhas = await executor.select({ id: locais.id, paiId: locais.paiId, nome: locais.nome }).from(locais).where(eq(locais.empresaId, empresaId));
  const porId = new Map(linhas.map((l) => [l.id, l]));
  const caminho = (l: (typeof linhas)[number]): string[] => {
    const c: string[] = [];
    let atual: (typeof linhas)[number] | undefined = l;
    for (let i = 0; atual && i < 6; i++) { c.unshift(atual.nome); atual = atual.paiId ? porId.get(atual.paiId) : undefined; }
    return c;
  };
  return linhas.map((l) => ({ id: l.id, nome: l.nome, caminho: caminho(l) }));
}

/* ---------- Locais de venda (passo 6, 0027) ---------- */
export async function bensDosLocais(tx: TransacaoBanco, empresaId: string, ids: string[]) {
  if (!ids.length) return [];
  return tx
    .select({ id: patrimonioBens.id, nome: patrimonioBens.nome, situacao: patrimonioBens.situacao, dados: patrimonioBens.dados })
    .from(patrimonioBens)
    .where(and(eq(patrimonioBens.empresaId, empresaId), inArray(patrimonioBens.id, ids)));
}
/** Ligação promoção → compromissos da Agenda (agendaItemIds) gravada de volta no produto, depois da Agenda responder. */
export async function gravarPromocoes(empresaId: string, id: string, promocoes: unknown[]) {
  await banco
    .update(produtos)
    .set({ dados: sql`jsonb_set(${produtos.dados}, '{promocoes}', ${JSON.stringify(promocoes)}::jsonb)`, versao: sql`${produtos.versao} + 1`, atualizadoEm: new Date() })
    .where(and(eq(produtos.empresaId, empresaId), eq(produtos.id, id)));
}
/** Troca a lista inteira (a ordem é a posição no array, começando em 1). */
export async function trocarLocaisVenda(tx: TransacaoBanco, empresaId: string, produtoId: string, ids: string[]) {
  await tx.delete(produtosLocaisVenda).where(and(eq(produtosLocaisVenda.empresaId, empresaId), eq(produtosLocaisVenda.produtoId, produtoId)));
  if (ids.length) await tx.insert(produtosLocaisVenda).values(ids.map((bemId, i) => ({ empresaId, produtoId, bemId, ordem: i + 1 })));
}

/* ---------- Origem do produto (Ficha do Produto, passo 3) ---------- */
// Árvore de grupos da empresa como a tela gravou (documento sincronizado): de onde sai o papel na produção de cada grupo.
export async function arvoreDeGrupos(empresaId: string, executor: Executor = banco): Promise<unknown> {
  const [linha] = await executor
    .select({ valor: documentos.valor })
    .from(documentos)
    .where(and(eq(documentos.empresaId, empresaId), eq(documentos.chave, "cicluz-financial-hierarchy-v1")))
    .limit(1);
  if (!linha) return null;
  try {
    return JSON.parse(linha.valor) as unknown;
  } catch {
    return null;
  }
}
export async function produtosParaOrigem(tx: TransacaoBanco, empresaId: string) {
  return tx
    .select({ id: produtos.id, grupoId: produtos.grupoId, origem: produtos.origem, papelProducao: produtos.papelProducao, situacaoFicha: produtos.situacaoFicha })
    .from(produtos)
    .where(eq(produtos.empresaId, empresaId))
    .for("update");
}
export async function gravarOrigem(tx: TransacaoBanco, empresaId: string, id: string, v: { origem: string; papelProducao: string | null; situacaoFicha: string | null }) {
  await tx
    .update(produtos)
    // O prazo da ficha (B6, 0066) só existe no fabricado: o produto que deixa de ser fabricado perde o prazo (o banco exige).
    .set({ ...v, ...(v.origem === "fabricado" ? {} : { prazoFicha: null }), versao: sql`${produtos.versao} + 1`, atualizadoEm: new Date() })
    .where(and(eq(produtos.empresaId, empresaId), eq(produtos.id, id)));
}