import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { contas, transferencias, transferenciasDestinos, transferenciasRetornos, usuarioAutenticacao } from "@cicluz/db/schema";
import type { TransferenciaEntrada, TransferenciaResposta } from "@cicluz/shared";
import { banco } from "../banco/conexao.ts";

// As contas da empresa pelos nomes pedidos (sem diferenciar maiúsculas, como o cadastro), com a situação: a conta tem de existir AGORA.
export async function contasPorNome(empresaId: string, nomes: string[]) {
  if (!nomes.length) return [];
  return banco
    .select({ nome: contas.nome, situacao: contas.situacao })
    .from(contas)
    .where(and(eq(contas.empresaId, empresaId), inArray(sql`lower(${contas.nome})`, nomes.map((n) => n.toLowerCase()))));
}

export async function inserirTransferencia(empresaId: string, usuarioId: string, t: TransferenciaEntrada): Promise<string> {
  return banco.transaction(async (tx) => {
    const [linha] = await tx
      .insert(transferencias)
      .values({
        empresaId,
        data: t.data,
        valorCentavos: t.valorCentavos,
        notasCentavos: t.notasCentavos,
        moedasCentavos: t.moedasCentavos,
        origemConta: t.origem,
        lacreComLacre: t.lacreDestino.comLacre,
        lacreNumero: t.lacreDestino.comLacre ? t.lacreDestino.lacreNumero : null,
        aceiteModo: t.aceite?.modo ?? null,
        aceiteDias: t.aceite?.dias ?? null,
        aceiteHoras: t.aceite?.horas ?? null,
        observacao: t.observacao,
        criadoPor: usuarioId
      })
      .returning({ id: transferencias.id });
    const id = linha!.id;
    await tx.insert(transferenciasDestinos).values(t.destinos.map((contaNome, posicao) => ({ transferenciaId: id, posicao, contaNome })));
    if (t.retornos.length)
      await tx
        .insert(transferenciasRetornos)
        .values(t.retornos.map((r, posicao) => ({ transferenciaId: id, posicao, comLacre: r.comLacre, lacreNumero: r.comLacre ? r.lacreNumero : null })));
    return id;
  });
}

/** As transferências da empresa (as mais novas primeiro), com destinos e retornos; id = só uma. */
export async function listarTransferencias(empresaId: string, filtro: { id?: string; limite?: number } = {}): Promise<TransferenciaResposta[]> {
  const linhas = await banco
    .select({ t: transferencias, nome: usuarioAutenticacao.name })
    .from(transferencias)
    .leftJoin(usuarioAutenticacao, eq(usuarioAutenticacao.id, transferencias.criadoPor))
    .where(and(eq(transferencias.empresaId, empresaId), ...(filtro.id ? [eq(transferencias.id, filtro.id)] : [])))
    .orderBy(desc(transferencias.data), desc(transferencias.criadoEm))
    .limit(filtro.limite ?? 200);
  if (!linhas.length) return [];
  const ids = linhas.map((l) => l.t.id);
  const [destinos, retornos] = await Promise.all([
    banco.select().from(transferenciasDestinos).where(inArray(transferenciasDestinos.transferenciaId, ids)).orderBy(asc(transferenciasDestinos.posicao)),
    banco.select().from(transferenciasRetornos).where(inArray(transferenciasRetornos.transferenciaId, ids)).orderBy(asc(transferenciasRetornos.posicao))
  ]);
  return linhas.map(({ t, nome }) => ({
    id: t.id,
    data: t.data,
    valorCentavos: t.valorCentavos,
    notasCentavos: t.notasCentavos,
    moedasCentavos: t.moedasCentavos,
    origem: t.origemConta,
    destinos: destinos.filter((d) => d.transferenciaId === t.id).map((d) => d.contaNome),
    lacreDestino: { comLacre: t.lacreComLacre, lacreNumero: t.lacreNumero },
    retornos: retornos.filter((r) => r.transferenciaId === t.id).map((r) => ({ comLacre: r.comLacre, lacreNumero: r.lacreNumero })),
    aceite: t.aceiteModo ? { modo: t.aceiteModo as "dias" | "horas" | "ambos", dias: t.aceiteDias, horas: t.aceiteHoras } : null,
    observacao: t.observacao,
    criadoPorNome: nome ?? null,
    criadoEm: t.criadoEm.toISOString()
  }));
}
