import { and, asc, desc, eq, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";
import {
  colaboradores,
  colaboradorPostos,
  dpPontoAjustes,
  dpPontoBatidas,
  dpPontoImportacoes,
  dpPontoRelogios,
  horarios,
  usuarioAutenticacao
} from "@cicluz/db/schema";
import { diaNegocio, type Ponto as P } from "@cicluz/shared";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

type ImportacaoCobre = P.ImportacaoCobre;

// Ponto (DP bloco 10, 0063 e 0068). As três tabelas do ponto só recebem INSERT; o banco recusa UPDATE e DELETE (menos o DELETE do que
// é exemplo). O cadastro de relógios (0068) só desativa.

type Executor = TransacaoBanco | typeof banco;

export type NovaImportacao = Omit<typeof dpPontoImportacoes.$inferInsert, "id" | "empresaId" | "importadoEm">;
export type NovaBatida = Omit<typeof dpPontoBatidas.$inferInsert, "id" | "empresaId" | "importacaoId" | "criadoEm">;
export type NovoAjuste = Omit<typeof dpPontoAjustes.$inferInsert, "id" | "empresaId" | "criadoEm">;
export type NovoRelogio = Omit<typeof dpPontoRelogios.$inferInsert, "id" | "empresaId" | "ativo" | "criadoEm">;

/** De onde é a batida: do relógio cadastrado (chave relógio + NSR) ou do exemplo (chave CNPJ + REP + NSR, sem relógio). */
export type ChaveDaFonte = { relogioId: string } | { relogioId: null; empregadorDoc: string; repNumero: string };

const daFonte = (f: ChaveDaFonte) =>
  f.relogioId !== null
    ? eq(dpPontoBatidas.relogioId, f.relogioId)
    : and(isNull(dpPontoBatidas.relogioId), eq(dpPontoBatidas.empregadorDoc, f.empregadorDoc), eq(dpPontoBatidas.repNumero, f.repNumero));

/** Uma gravação de ponto por vez na empresa (importar, gerar ou apagar o exemplo): a conta de novas e repetidas, o NSR do exemplo e a
 * regra "relógio e exemplo não se misturam no dia" não correm com outra ao mesmo tempo, de qualquer relógio ou CNPJ. */
export async function travarPonto(tx: TransacaoBanco, empresaId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${"dp_ponto:" + empresaId}, 0))`);
}

/** O que já está gravado desta fonte, para os NSRs do arquivo: NSR → hash da linha. */
export async function jaGravadas(tx: TransacaoBanco, empresaId: string, fonte: ChaveDaFonte, nsrs: number[]) {
  const mapa = new Map<number, string>();
  for (let i = 0; i < nsrs.length; i += 5000) {
    const linhas = await tx
      .select({ nsr: dpPontoBatidas.nsr, registroHash: dpPontoBatidas.registroHash })
      .from(dpPontoBatidas)
      .where(
        and(
          eq(dpPontoBatidas.empresaId, empresaId),
          daFonte(fonte),
          inArray(dpPontoBatidas.nsr, nsrs.slice(i, i + 5000))
        )
      );
    for (const l of linhas) mapa.set(l.nsr, l.registroHash);
  }
  return mapa;
}

/** Linhas (pelo HMAC) que já entraram por OUTRO relógio da empresa: o mesmo AFD subido no relógio errado e depois no certo. */
export async function linhasDeOutroRelogio(tx: TransacaoBanco, empresaId: string, relogioId: string, hashes: string[]) {
  for (let i = 0; i < hashes.length; i += 5000) {
    const [l] = await tx
      .select({ id: dpPontoBatidas.id })
      .from(dpPontoBatidas)
      .where(
        and(
          eq(dpPontoBatidas.empresaId, empresaId),
          eq(dpPontoBatidas.origem, "relogio"),
          sql`${dpPontoBatidas.relogioId} <> ${relogioId}`,
          inArray(dpPontoBatidas.registroHash, hashes.slice(i, i + 5000))
        )
      )
      .limit(1);
    if (l) return true;
  }
  return false;
}

export async function inserirImportacao(tx: TransacaoBanco, empresaId: string, i: NovaImportacao) {
  const [l] = await tx
    .insert(dpPontoImportacoes)
    .values({ empresaId, ...i })
    .returning({ id: dpPontoImportacoes.id, importadoEm: dpPontoImportacoes.importadoEm });
  return l!;
}

export async function inserirBatidas(tx: TransacaoBanco, empresaId: string, importacaoId: string, batidas: NovaBatida[]) {
  for (let i = 0; i < batidas.length; i += 1000) {
    await tx
      .insert(dpPontoBatidas)
      .values(batidas.slice(i, i + 1000).map((b) => ({ empresaId, importacaoId, ...b })))
      .onConflictDoNothing();
  }
}

export async function importacoes(empresaId: string, limite = 200) {
  return banco
    .select({ i: dpPontoImportacoes, importadoPorNome: usuarioAutenticacao.name, relogioNome: dpPontoRelogios.nome })
    .from(dpPontoImportacoes)
    .innerJoin(usuarioAutenticacao, eq(usuarioAutenticacao.id, dpPontoImportacoes.importadoPor))
    .leftJoin(dpPontoRelogios, eq(dpPontoRelogios.id, dpPontoImportacoes.relogioId))
    .where(eq(dpPontoImportacoes.empresaId, empresaId))
    .orderBy(desc(dpPontoImportacoes.importadoEm))
    .limit(limite);
}

export async function importacao(executor: Executor, empresaId: string, id: string) {
  const [l] = await executor
    .select({ i: dpPontoImportacoes, importadoPorNome: usuarioAutenticacao.name, relogioNome: dpPontoRelogios.nome })
    .from(dpPontoImportacoes)
    .innerJoin(usuarioAutenticacao, eq(usuarioAutenticacao.id, dpPontoImportacoes.importadoPor))
    .leftJoin(dpPontoRelogios, eq(dpPontoRelogios.id, dpPontoImportacoes.relogioId))
    .where(and(eq(dpPontoImportacoes.empresaId, empresaId), eq(dpPontoImportacoes.id, id)))
    .limit(1);
  return l ?? null;
}

/** Os arquivos cujo período (do cabeçalho) toca [de, ate], com o relógio e a hora da geração (ponto-cobertura.ts). */
export async function periodosCobertos(executor: Executor, empresaId: string, de: string, ate: string) {
  const linhas = await executor
    .select({
      relogioId: dpPontoImportacoes.relogioId,
      de: dpPontoImportacoes.periodoDe,
      ate: dpPontoImportacoes.periodoAte,
      geradoEm: dpPontoImportacoes.geradoEm
    })
    .from(dpPontoImportacoes)
    .where(
      and(
        eq(dpPontoImportacoes.empresaId, empresaId),
        lte(dpPontoImportacoes.periodoDe, ate),
        gte(dpPontoImportacoes.periodoAte, de)
      )
    );
  return linhas.map((l): ImportacaoCobre => ({ ...l, geradoEm: l.geradoEm?.toISOString() ?? null }));
}

/** Batidas de [de, ate], de todos ou só dos hashes de CPF dados. */
export async function batidas(executor: Executor, empresaId: string, de: string, ate: string, cpfHashes?: string[]) {
  return executor
    .select({
      id: dpPontoBatidas.id,
      data: dpPontoBatidas.data,
      hora: dpPontoBatidas.hora,
      nsr: dpPontoBatidas.nsr,
      origem: dpPontoBatidas.origem,
      cpfHash: dpPontoBatidas.cpfHash,
      cpfCifrado: dpPontoBatidas.cpfCifrado
    })
    .from(dpPontoBatidas)
    .where(
      and(
        eq(dpPontoBatidas.empresaId, empresaId),
        gte(dpPontoBatidas.data, de),
        lte(dpPontoBatidas.data, ate),
        cpfHashes ? inArray(dpPontoBatidas.cpfHash, cpfHashes.length ? cpfHashes : [""]) : undefined
      )
    )
    .orderBy(asc(dpPontoBatidas.data), asc(dpPontoBatidas.hora), asc(dpPontoBatidas.nsr));
}

export async function batida(executor: Executor, empresaId: string, id: string) {
  const [l] = await executor
    .select({ id: dpPontoBatidas.id, data: dpPontoBatidas.data, cpfHash: dpPontoBatidas.cpfHash, origem: dpPontoBatidas.origem })
    .from(dpPontoBatidas)
    .where(and(eq(dpPontoBatidas.empresaId, empresaId), eq(dpPontoBatidas.id, id)))
    .limit(1);
  return l ?? null;
}

export async function ajustes(executor: Executor, empresaId: string, de: string, ate: string, colaboradorId?: string) {
  return executor
    .select({ a: dpPontoAjustes, porNome: usuarioAutenticacao.name })
    .from(dpPontoAjustes)
    .innerJoin(usuarioAutenticacao, eq(usuarioAutenticacao.id, dpPontoAjustes.criadoPor))
    .where(
      and(
        eq(dpPontoAjustes.empresaId, empresaId),
        gte(dpPontoAjustes.dia, de),
        lte(dpPontoAjustes.dia, ate),
        colaboradorId ? eq(dpPontoAjustes.colaboradorId, colaboradorId) : undefined
      )
    )
    .orderBy(asc(dpPontoAjustes.criadoEm), asc(dpPontoAjustes.id));
}

export async function inserirAjuste(tx: TransacaoBanco, empresaId: string, a: NovoAjuste) {
  const [l] = await tx.insert(dpPontoAjustes).values({ empresaId, ...a }).returning({ id: dpPontoAjustes.id });
  return l!.id;
}

/** Colaboradores com o hash do CPF (para ligar a batida), de todos ou de um. */
export async function pessoas(executor: Executor, empresaId: string, id?: string) {
  return executor
    .select({
      id: colaboradores.id,
      nome: colaboradores.nome,
      situacao: colaboradores.situacao,
      cpfHash: colaboradores.cpfHash,
      cpfCifrado: colaboradores.cpfCifrado
    })
    .from(colaboradores)
    .where(and(eq(colaboradores.empresaId, empresaId), id ? eq(colaboradores.id, id) : undefined));
}

/** Postos de cada colaborador que tocam [de, ate] (o vínculo que valia em cada dia). */
export async function vinculos(empresaId: string, de: string, ate: string, colaboradorId?: string) {
  return banco
    .select({
      colaboradorId: colaboradorPostos.colaboradorId,
      postoId: colaboradorPostos.postoId,
      inicio: colaboradorPostos.inicio,
      fim: colaboradorPostos.fim
    })
    .from(colaboradorPostos)
    .where(
      and(
        eq(colaboradorPostos.empresaId, empresaId),
        lte(colaboradorPostos.inicio, ate),
        or(isNull(colaboradorPostos.fim), gte(colaboradorPostos.fim, de)),
        colaboradorId ? eq(colaboradorPostos.colaboradorId, colaboradorId) : undefined
      )
    );
}

export async function horariosDaEmpresa(empresaId: string) {
  return banco
    .select({
      id: horarios.id,
      nome: horarios.nome,
      escala: horarios.escala,
      diasSemana: horarios.diasSemana,
      entrada: horarios.entrada,
      saida: horarios.saida,
      intervaloInicio: horarios.intervaloInicio,
      intervaloMin: horarios.intervaloMin,
      porDia: horarios.porDia
    })
    .from(horarios)
    .where(eq(horarios.empresaId, empresaId));
}

/** O dia do colaborador tem dado de relógio (batida dele, ou um arquivo de relógio cobrindo o dia)? Decide se o ajuste é de exemplo. */
export async function diaTemRelogio(tx: TransacaoBanco, empresaId: string, cpfHash: string, dia: string) {
  const [b] = await tx
    .select({ id: dpPontoBatidas.id })
    .from(dpPontoBatidas)
    .where(
      and(
        eq(dpPontoBatidas.empresaId, empresaId),
        eq(dpPontoBatidas.cpfHash, cpfHash),
        eq(dpPontoBatidas.data, dia),
        eq(dpPontoBatidas.origem, "relogio")
      )
    )
    .limit(1);
  if (b) return true;
  const [i] = await tx
    .select({ id: dpPontoImportacoes.id })
    .from(dpPontoImportacoes)
    .where(
      and(
        eq(dpPontoImportacoes.empresaId, empresaId),
        eq(dpPontoImportacoes.origem, "relogio"),
        lte(dpPontoImportacoes.periodoDe, dia),
        gte(dpPontoImportacoes.periodoAte, dia)
      )
    )
    .limit(1);
  return !!i;
}

/** Dias de [de, ate] que já têm dado de relógio: batida de alguém ou um arquivo de relógio cobrindo o dia. */
export async function diasComRelogio(tx: Executor, empresaId: string, de: string, ate: string) {
  const [bs, is] = await Promise.all([
    tx
      .selectDistinct({ data: dpPontoBatidas.data })
      .from(dpPontoBatidas)
      .where(
        and(
          eq(dpPontoBatidas.empresaId, empresaId),
          eq(dpPontoBatidas.origem, "relogio"),
          gte(dpPontoBatidas.data, de),
          lte(dpPontoBatidas.data, ate)
        )
      ),
    tx
      .select({ de: dpPontoImportacoes.periodoDe, ate: dpPontoImportacoes.periodoAte })
      .from(dpPontoImportacoes)
      .where(
        and(
          eq(dpPontoImportacoes.empresaId, empresaId),
          eq(dpPontoImportacoes.origem, "relogio"),
          lte(dpPontoImportacoes.periodoDe, ate),
          gte(dpPontoImportacoes.periodoAte, de)
        )
      )
  ]);
  const dias = new Set(bs.map((b) => b.data));
  const cobre = (d: string) => is.some((i) => i.de !== null && i.ate !== null && i.de <= d && i.ate >= d);
  return { tem: (d: string) => dias.has(d) || cobre(d) };
}

/** Maior NSR já gravado da fonte (o exemplo continua a numeração). */
export async function maiorNsr(tx: TransacaoBanco, empresaId: string, fonte: ChaveDaFonte) {
  const [l] = await tx
    .select({ n: sql<number>`coalesce(max(${dpPontoBatidas.nsr}), 0)::int` })
    .from(dpPontoBatidas)
    .where(and(eq(dpPontoBatidas.empresaId, empresaId), daFonte(fonte)));
  return l?.n ?? 0;
}

/** Último hash do REP-P da fonte, CIFRADO (o próximo do exemplo encadeia nele; quem chama decifra). */
export async function ultimoHashCifrado(tx: TransacaoBanco, empresaId: string, fonte: ChaveDaFonte) {
  const [l] = await tx
    .select({ h: dpPontoBatidas.repHashCifrado })
    .from(dpPontoBatidas)
    .where(and(eq(dpPontoBatidas.empresaId, empresaId), daFonte(fonte)))
    .orderBy(desc(dpPontoBatidas.nsr))
    .limit(1);
  return l?.h ?? null;
}

// ---------- Relógios (0068) ----------

/** Os relógios para a cobertura do dia (ponto-cobertura.ts), com o dia em que cada um foi cadastrado. */
export async function relogiosQueCobrem(executor: Executor, empresaId: string): Promise<P.RelogioCobre[]> {
  const linhas = await executor
    .select({ id: dpPontoRelogios.id, localId: dpPontoRelogios.localId, ativo: dpPontoRelogios.ativo, criadoEm: dpPontoRelogios.criadoEm })
    .from(dpPontoRelogios)
    .where(eq(dpPontoRelogios.empresaId, empresaId));
  return linhas.map(({ criadoEm, ...r }) => ({ ...r, desde: diaNegocio(criadoEm) }));
}

export async function relogios(executor: Executor, empresaId: string) {
  return executor
    .select({
      id: dpPontoRelogios.id,
      nome: dpPontoRelogios.nome,
      empregadorDoc: dpPontoRelogios.empregadorDoc,
      repNumero: dpPontoRelogios.repNumero,
      localId: dpPontoRelogios.localId,
      ativo: dpPontoRelogios.ativo
    })
    .from(dpPontoRelogios)
    .where(eq(dpPontoRelogios.empresaId, empresaId))
    .orderBy(desc(dpPontoRelogios.ativo), asc(dpPontoRelogios.nome));
}

export async function relogio(executor: Executor, empresaId: string, id: string) {
  const [l] = await executor
    .select()
    .from(dpPontoRelogios)
    .where(and(eq(dpPontoRelogios.empresaId, empresaId), eq(dpPontoRelogios.id, id)))
    .limit(1);
  return l ?? null;
}

export async function inserirRelogio(tx: TransacaoBanco, empresaId: string, r: NovoRelogio) {
  const [l] = await tx.insert(dpPontoRelogios).values({ empresaId, ...r }).returning({ id: dpPontoRelogios.id });
  return l!.id;
}

/** Desativa (não apaga: as batidas continuam ligadas a ele). Devolve false se já estava desativado ou não existe. */
export async function desativarRelogio(tx: TransacaoBanco, empresaId: string, id: string) {
  const l = await tx
    .update(dpPontoRelogios)
    .set({ ativo: false })
    .where(and(eq(dpPontoRelogios.empresaId, empresaId), eq(dpPontoRelogios.id, id), eq(dpPontoRelogios.ativo, true)))
    .returning({ id: dpPontoRelogios.id });
  return l.length > 0;
}

/** Dias de [de, ate] em que já existe batida de exemplo (gerar de novo não duplica). */
export async function diasComExemplo(tx: TransacaoBanco, empresaId: string, de: string, ate: string) {
  const linhas = await tx
    .selectDistinct({ data: dpPontoBatidas.data })
    .from(dpPontoBatidas)
    .where(
      and(eq(dpPontoBatidas.empresaId, empresaId), eq(dpPontoBatidas.origem, "exemplo"), gte(dpPontoBatidas.data, de), lte(dpPontoBatidas.data, ate))
    );
  return new Set(linhas.map((l) => l.data));
}

export async function temExemplo(empresaId: string) {
  const [l] = await banco
    .select({ id: dpPontoImportacoes.id })
    .from(dpPontoImportacoes)
    .where(and(eq(dpPontoImportacoes.empresaId, empresaId), eq(dpPontoImportacoes.origem, "exemplo")))
    .limit(1);
  return !!l;
}

/** Apaga tudo o que é exemplo (ajustes, batidas, importações, nesta ordem). O trigger recusa qualquer linha de relógio. */
export async function apagarExemplo(tx: TransacaoBanco, empresaId: string) {
  const a = await tx
    .delete(dpPontoAjustes)
    .where(and(eq(dpPontoAjustes.empresaId, empresaId), eq(dpPontoAjustes.origem, "exemplo")))
    .returning({
      id: dpPontoAjustes.id,
      colaboradorId: dpPontoAjustes.colaboradorId,
      dia: dpPontoAjustes.dia,
      posicao: dpPontoAjustes.posicao,
      tipo: dpPontoAjustes.tipo,
      motivo: dpPontoAjustes.motivo,
      criadoPor: dpPontoAjustes.criadoPor
    });
  const b = await tx
    .delete(dpPontoBatidas)
    .where(and(eq(dpPontoBatidas.empresaId, empresaId), eq(dpPontoBatidas.origem, "exemplo")))
    .returning({ id: dpPontoBatidas.id });
  const i = await tx
    .delete(dpPontoImportacoes)
    .where(and(eq(dpPontoImportacoes.empresaId, empresaId), eq(dpPontoImportacoes.origem, "exemplo")))
    .returning({ id: dpPontoImportacoes.id });
  return { ajustes: a.length, batidas: b.length, importacoes: i.length, ajustesApagados: a };
}
