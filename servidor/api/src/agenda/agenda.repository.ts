import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { agendaArquivos, agendaChatLeituras, agendaMensagens, usuarioAutenticacao } from "@cicluz/db/schema";
import { banco } from "../banco/conexao.ts";

/** atividadeId: o chat de uma atividade (0015); '' = o chat do compromisso. */
export async function listarMensagens(empresaId: string, compromissoId: string, depois?: string, atividadeId = "") {
  const filtros = [eq(agendaMensagens.empresaId, empresaId), eq(agendaMensagens.compromissoId, compromissoId), eq(agendaMensagens.atividadeId, atividadeId)];
  // O horário vai à tela em milissegundos; o banco guarda microssegundos: compara no mesmo grau.
  if (depois) filtros.push(sql`date_trunc('milliseconds', ${agendaMensagens.criadoEm}) > ${new Date(depois).toISOString()}::timestamptz`);
  // As 500 mais recentes, em ordem de envio.
  const linhas = await banco
    .select({
      id: agendaMensagens.id, autorId: agendaMensagens.autorId, autorNome: usuarioAutenticacao.name, texto: agendaMensagens.texto, criadoEm: agendaMensagens.criadoEm,
      arquivoId: agendaArquivos.id, arquivoNome: agendaArquivos.nome, arquivoTipo: agendaArquivos.tipo
    })
    .from(agendaMensagens)
    .innerJoin(usuarioAutenticacao, eq(usuarioAutenticacao.id, agendaMensagens.autorId))
    .leftJoin(agendaArquivos, and(eq(agendaArquivos.id, agendaMensagens.arquivoId), eq(agendaArquivos.empresaId, agendaMensagens.empresaId)))
    .where(and(...filtros))
    .orderBy(desc(agendaMensagens.criadoEm), desc(agendaMensagens.id))
    .limit(500);
  return linhas.reverse();
}

export async function inserirMensagem(empresaId: string, compromissoId: string, autorId: string, texto: string, arquivoId: string | null = null, atividadeId = "") {
  const [l] = await banco.insert(agendaMensagens).values({ empresaId, compromissoId, atividadeId, autorId, texto, arquivoId }).returning();
  return l!;
}

export async function marcarLido(empresaId: string, compromissoId: string, usuarioId: string, atividadeId = "") {
  await banco
    .insert(agendaChatLeituras)
    .values({ empresaId, compromissoId, atividadeId, usuarioId, lidoAte: sql`now()` })
    .onConflictDoUpdate({ target: [agendaChatLeituras.empresaId, agendaChatLeituras.compromissoId, agendaChatLeituras.atividadeId, agendaChatLeituras.usuarioId], set: { lidoAte: sql`now()` } });
}

/** Mensagens de outras pessoas depois da última leitura, por chat (compromisso e atividade; '' = o do compromisso). */
export async function contarNaoLidas(empresaId: string, usuarioId: string) {
  return banco
    .select({ compromissoId: agendaMensagens.compromissoId, atividadeId: agendaMensagens.atividadeId, total: sql<number>`count(*)::int` })
    .from(agendaMensagens)
    .leftJoin(
      agendaChatLeituras,
      and(
        eq(agendaChatLeituras.empresaId, agendaMensagens.empresaId), eq(agendaChatLeituras.compromissoId, agendaMensagens.compromissoId),
        eq(agendaChatLeituras.atividadeId, agendaMensagens.atividadeId), eq(agendaChatLeituras.usuarioId, usuarioId)
      )
    )
    .where(and(eq(agendaMensagens.empresaId, empresaId), ne(agendaMensagens.autorId, usuarioId), sql`(${agendaChatLeituras.lidoAte} is null or ${agendaMensagens.criadoEm} > ${agendaChatLeituras.lidoAte})`))
    .groupBy(agendaMensagens.compromissoId, agendaMensagens.atividadeId);
}

/** A última mensagem de cada chat (compromisso e atividade) destes compromissos, com o nome de quem escreveu. */
export async function ultimasPorChat(empresaId: string, ids: string[]) {
  if (!ids.length) return [];
  return banco
    .selectDistinctOn([agendaMensagens.compromissoId, agendaMensagens.atividadeId], {
      compromissoId: agendaMensagens.compromissoId, atividadeId: agendaMensagens.atividadeId, texto: agendaMensagens.texto,
      autorNome: usuarioAutenticacao.name, criadoEm: agendaMensagens.criadoEm
    })
    .from(agendaMensagens)
    .innerJoin(usuarioAutenticacao, eq(usuarioAutenticacao.id, agendaMensagens.autorId))
    .where(and(eq(agendaMensagens.empresaId, empresaId), inArray(agendaMensagens.compromissoId, ids)))
    .orderBy(agendaMensagens.compromissoId, agendaMensagens.atividadeId, desc(agendaMensagens.criadoEm), desc(agendaMensagens.id));
}

/** Nome de uma conta (para o aviso no chat). */
export async function nomeDe(usuarioId: string) {
  const [l] = await banco.select({ nome: usuarioAutenticacao.name }).from(usuarioAutenticacao).where(eq(usuarioAutenticacao.id, usuarioId)).limit(1);
  return l?.nome ?? "";
}

const camposArquivo = {
  id: agendaArquivos.id,
  compromissoId: agendaArquivos.compromissoId,
  nome: agendaArquivos.nome,
  tipo: agendaArquivos.tipo,
  tamanho: agendaArquivos.tamanho,
  papel: agendaArquivos.papel,
  enviadoPor: agendaArquivos.enviadoPor,
  enviadoPorNome: usuarioAutenticacao.name,
  criadoEm: agendaArquivos.criadoEm
};

export async function listarArquivos(empresaId: string, compromissoId: string) {
  return banco
    .select(camposArquivo)
    .from(agendaArquivos)
    .innerJoin(usuarioAutenticacao, eq(usuarioAutenticacao.id, agendaArquivos.enviadoPor))
    .where(and(eq(agendaArquivos.empresaId, empresaId), eq(agendaArquivos.compromissoId, compromissoId)))
    .orderBy(asc(agendaArquivos.criadoEm));
}

export async function inserirArquivo(valores: typeof agendaArquivos.$inferInsert) {
  const [l] = await banco.insert(agendaArquivos).values(valores).returning({ id: agendaArquivos.id });
  return l!.id;
}

export async function obterArquivo(empresaId: string, id: string, comConteudo: boolean) {
  const [l] = await banco
    .select({ ...camposArquivo, ...(comConteudo ? { conteudo: agendaArquivos.conteudo } : {}) })
    .from(agendaArquivos)
    .innerJoin(usuarioAutenticacao, eq(usuarioAutenticacao.id, agendaArquivos.enviadoPor))
    .where(and(eq(agendaArquivos.empresaId, empresaId), eq(agendaArquivos.id, id)));
  return (l as (typeof l & { conteudo?: Buffer }) | undefined) ?? null;
}

export async function excluirArquivo(empresaId: string, id: string) {
  await banco.delete(agendaArquivos).where(and(eq(agendaArquivos.empresaId, empresaId), eq(agendaArquivos.id, id)));
}
