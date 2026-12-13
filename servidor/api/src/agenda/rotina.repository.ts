import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lte, ne, sql } from "drizzle-orm";
import {
  agendaCompromissos,
  agendaConfigPessoas,
  agendaGrupoLeituras,
  agendaGrupoMensagens,
  agendaHorasFora,
  agendaParticipantes,
  expedientesColaboradores,
  perfisUsuarios,
  usuarioAutenticacao
} from "@cicluz/db/schema";
import type { ConfigPessoa, ExpedientesEnvio } from "@cicluz/shared";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

// Consultas da rotina da Agenda (0008): configurações por pessoa, desempenho, tarefas vindas de tela e chat do grupo.

type Executor = typeof banco | TransacaoBanco;

/* ---------- Pessoas e configurações ---------- */

export async function contas(empresaId: string) {
  return banco
    .select({ id: perfisUsuarios.usuarioId, nome: perfisUsuarios.nome, ativo: perfisUsuarios.ativo, papel: perfisUsuarios.papel, colaboradorId: perfisUsuarios.colaboradorId })
    .from(perfisUsuarios)
    .where(eq(perfisUsuarios.empresaId, empresaId))
    .orderBy(asc(perfisUsuarios.nome));
}

export async function configs(empresaId: string) {
  return banco.select().from(agendaConfigPessoas).where(eq(agendaConfigPessoas.empresaId, empresaId));
}

export async function salvarConfig(empresaId: string, usuarioId: string, c: ConfigPessoa, por: string) {
  const valores = {
    expedienteDias: [...new Set(c.expedienteDias)].sort((a, b) => a - b),
    expedienteInicio: c.expedienteInicio || null,
    expedienteFim: c.expedienteFim || null,
    foraExpediente: c.foraExpediente,
    inatividadeMinutos: c.inatividadeMinutos,
    saiPorTempoParado: c.saiPorTempoParado,
    atualizadoEm: new Date(),
    atualizadoPor: por
  };
  const [l] = await banco
    .insert(agendaConfigPessoas)
    .values({ empresaId, usuarioId, ...valores })
    .onConflictDoUpdate({ target: [agendaConfigPessoas.empresaId, agendaConfigPessoas.usuarioId], set: valores })
    .returning();
  return l!;
}

/* ---------- Expediente vindo dos Horários/Escalas (0009, P-46 item 5) ---------- */

export async function colaboradorDaConta(ex: Executor, empresaId: string, usuarioId: string) {
  const [l] = await ex
    .select({ colaboradorId: perfisUsuarios.colaboradorId })
    .from(perfisUsuarios)
    .where(and(eq(perfisUsuarios.empresaId, empresaId), eq(perfisUsuarios.usuarioId, usuarioId)))
    .limit(1);
  return l?.colaboradorId ?? null;
}

/** Os dias pedidos do colaborador (só os que o aparelho já mandou). */
export async function diasDoColaborador(ex: Executor, empresaId: string, colaboradorId: string, dias: string[]) {
  return ex
    .select({ dia: expedientesColaboradores.dia, trabalha: expedientesColaboradores.trabalha, inicio: expedientesColaboradores.inicio, fim: expedientesColaboradores.fim })
    .from(expedientesColaboradores)
    .where(and(eq(expedientesColaboradores.empresaId, empresaId), eq(expedientesColaboradores.colaboradorId, colaboradorId), inArray(expedientesColaboradores.dia, dias)));
}

/** Ids dos colaboradores ligados a contas ativas (o aparelho só calcula e manda estes). Sem nomes. */
export async function colaboradoresLigados(empresaId: string) {
  const r = await banco
    .select({ colaboradorId: perfisUsuarios.colaboradorId })
    .from(perfisUsuarios)
    .where(and(eq(perfisUsuarios.empresaId, empresaId), eq(perfisUsuarios.ativo, true), isNotNull(perfisUsuarios.colaboradorId)));
  return r.map((x) => x.colaboradorId!);
}

/** Troca os dias de `de` a `ate` de cada colaborador enviado pelo que o aparelho calculou. */
export async function substituirExpedientes(tx: TransacaoBanco, empresaId: string, por: string, e: ExpedientesEnvio) {
  for (const c of e.colaboradores) {
    // Sem nenhum dia (aparelho sem a escala, por exemplo): não apaga o que outro aparelho mandou.
    if (!c.dias.length) continue;
    await tx
      .delete(expedientesColaboradores)
      .where(and(eq(expedientesColaboradores.empresaId, empresaId), eq(expedientesColaboradores.colaboradorId, c.colaboradorId), gte(expedientesColaboradores.dia, e.de), lte(expedientesColaboradores.dia, e.ate)));
    const dias = [...new Map(c.dias.map((d) => [d.dia, d])).values()];
    if (!dias.length) continue;
    await tx.insert(expedientesColaboradores).values(
      dias.map((d) => ({ empresaId, colaboradorId: c.colaboradorId, dia: d.dia, trabalha: d.trabalha, inicio: d.trabalha ? d.inicio : null, fim: d.trabalha ? d.fim : null, atualizadoPor: por }))
    );
  }
}

/** Conta de posto do caixa (PDV × turno): fica de fora do tempo parado (Zé, 24/11/2026). */
export async function ehPosto(ex: Executor, empresaId: string, usuarioId: string) {
  const [l] = await ex
    .select({ pdv: perfisUsuarios.postoPdv })
    .from(perfisUsuarios)
    .where(and(eq(perfisUsuarios.empresaId, empresaId), eq(perfisUsuarios.usuarioId, usuarioId)))
    .limit(1);
  return l?.pdv != null;
}

/** Primeiro administrador ativo da empresa (dono da lista "Tarefas das telas"). */
export async function administrador(ex: Executor, empresaId: string) {
  const [l] = await ex
    .select({ id: perfisUsuarios.usuarioId })
    .from(perfisUsuarios)
    .where(and(eq(perfisUsuarios.empresaId, empresaId), eq(perfisUsuarios.papel, "administrador"), eq(perfisUsuarios.ativo, true)))
    .orderBy(asc(perfisUsuarios.criadoEm))
    .limit(1);
  return l?.id ?? null;
}

/* ---------- Tarefa vinda de tela ---------- */

export async function porVinculo(ex: Executor, empresaId: string, vinculoRef: string) {
  const [l] = await ex
    .select()
    .from(agendaCompromissos)
    .where(and(eq(agendaCompromissos.empresaId, empresaId), eq(agendaCompromissos.vinculoRef, vinculoRef), isNull(agendaCompromissos.origemId)))
    .limit(1);
  return l ?? null;
}

/* ---------- Rotina vinda de um cadastro ---------- */

/** Modelos de rotina abertos cujo vínculo começa com o prefixo (os setores de um cargo da ficha). */
export async function modelosPorPrefixo(ex: Executor, empresaId: string, prefixo: string) {
  return ex
    .select()
    .from(agendaCompromissos)
    .where(and(
      eq(agendaCompromissos.empresaId, empresaId), sql`starts_with(${agendaCompromissos.vinculoRef}, ${prefixo})`,
      eq(agendaCompromissos.rotinaArea, true), isNull(agendaCompromissos.origemId), isNull(agendaCompromissos.excluidoEm)
    ))
    .orderBy(asc(agendaCompromissos.titulo));
}

/** Cópias abertas por modelo (quantas pessoas recebem cada rotina agora). */
export async function copiasAbertasPorModelo(ex: Executor, empresaId: string, modeloIds: string[]) {
  if (!modeloIds.length) return new Map<string, number>();
  const linhas = await ex
    .select({ modeloId: agendaCompromissos.rotinaModeloId, n: sql<number>`count(*)::int` })
    .from(agendaCompromissos)
    .where(and(
      eq(agendaCompromissos.empresaId, empresaId), inArray(agendaCompromissos.rotinaModeloId, modeloIds),
      isNull(agendaCompromissos.origemId), isNull(agendaCompromissos.excluidoEm)
    ))
    .groupBy(agendaCompromissos.rotinaModeloId);
  return new Map(linhas.map((l) => [l.modeloId ?? "", l.n]));
}

/** As cópias abertas dos modelos (uma por pessoa): a data da ocorrência em aberto e as atividades marcadas (o progresso do dia). */
export async function copiasDosModelos(ex: Executor, empresaId: string, modeloIds: string[]) {
  if (!modeloIds.length) return [];
  return ex
    .select({
      id: agendaCompromissos.id,
      modeloId: agendaCompromissos.rotinaModeloId,
      vinculoRef: agendaCompromissos.vinculoRef,
      data: agendaCompromissos.data,
      subtarefas: agendaCompromissos.subtarefas
    })
    .from(agendaCompromissos)
    .where(and(
      eq(agendaCompromissos.empresaId, empresaId), inArray(agendaCompromissos.rotinaModeloId, modeloIds),
      isNull(agendaCompromissos.origemId), isNull(agendaCompromissos.excluidoEm)
    ));
}

/** Quando cada cópia concluiu a ocorrência de um dia (o retrato que a Agenda grava ao concluir uma repetição). */
export async function conclusoesDoDia(ex: Executor, empresaId: string, copiaIds: string[], dia: string) {
  if (!copiaIds.length) return new Map<string, Date>();
  const linhas = await ex
    .select({ origemId: agendaCompromissos.origemId, concluidaEm: agendaCompromissos.concluidaEm })
    .from(agendaCompromissos)
    .where(and(
      eq(agendaCompromissos.empresaId, empresaId), inArray(agendaCompromissos.origemId, copiaIds),
      eq(agendaCompromissos.ocorrencia, dia), isNull(agendaCompromissos.excluidoEm)
    ));
  return new Map(linhas.filter((l) => l.origemId && l.concluidaEm).map((l) => [l.origemId!, l.concluidaEm!]));
}

/* ---------- Desempenho ---------- */

/** Compromissos com data no período em que cada pessoa é responsável (não excluídos). */
export async function responsabilidades(empresaId: string, de: string, ate: string, usuarioId: string | null) {
  return banco
    .select({
      usuarioId: agendaParticipantes.usuarioId,
      id: agendaCompromissos.id,
      data: agendaCompromissos.data,
      horaFim: agendaCompromissos.horaFim,
      concluida: agendaCompromissos.concluida,
      concluidaEm: agendaCompromissos.concluidaEm,
      criadoEm: agendaCompromissos.criadoEm
    })
    .from(agendaParticipantes)
    .innerJoin(
      agendaCompromissos,
      and(eq(agendaCompromissos.empresaId, agendaParticipantes.empresaId), eq(agendaCompromissos.id, agendaParticipantes.compromissoId))
    )
    .where(
      and(
        eq(agendaParticipantes.empresaId, empresaId),
        eq(agendaParticipantes.responsavel, true),
        // O modelo de uma rotina não conta no Desempenho (quem faz são as cópias, 0016).
        eq(agendaCompromissos.rotinaArea, false),
        isNull(agendaCompromissos.excluidoEm),
        sql`${agendaCompromissos.data} between ${de}::date and ${ate}::date`,
        usuarioId ? eq(agendaParticipantes.usuarioId, usuarioId) : sql`true`
      )
    );
}

/**
 * Hora fora do expediente do período: o maior registro de cada dia (regra simplificada do áudio), com a remuneração desse
 * registro (0018; em empate, a mais alta: extra 100% > extra 50% > comum > não remunerada > não definida).
 */
export async function horasForaPorDia(empresaId: string, de: string, ate: string, usuarioId: string | null) {
  const ordem = sql`array_position(array['extra-100','extra-50','comum','nao-remunerada','']::text[], ${agendaHorasFora.remuneracao})`;
  return banco
    .select({
      usuarioId: agendaHorasFora.usuarioId,
      dia: agendaHorasFora.dia,
      minutos: sql<number | null>`max(${agendaHorasFora.minutos})`,
      semExpediente: sql<boolean>`bool_or(${agendaHorasFora.minutos} is null)`,
      remuneracao: sql<string>`(array_agg(${agendaHorasFora.remuneracao} order by ${agendaHorasFora.minutos} desc nulls last, ${ordem}))[1]`
    })
    .from(agendaHorasFora)
    .where(
      and(
        eq(agendaHorasFora.empresaId, empresaId),
        sql`${agendaHorasFora.dia} between ${de}::date and ${ate}::date`,
        usuarioId ? eq(agendaHorasFora.usuarioId, usuarioId) : sql`true`
      )
    )
    .groupBy(agendaHorasFora.usuarioId, agendaHorasFora.dia);
}

/* ---------- Chat do grupo ---------- */

export async function listarMensagensGrupo(empresaId: string, grupoId: string, depois?: string) {
  const filtros = [eq(agendaGrupoMensagens.empresaId, empresaId), eq(agendaGrupoMensagens.grupoId, grupoId)];
  if (depois) filtros.push(sql`date_trunc('milliseconds', ${agendaGrupoMensagens.criadoEm}) > ${new Date(depois).toISOString()}::timestamptz`);
  const linhas = await banco
    .select({ id: agendaGrupoMensagens.id, autorId: agendaGrupoMensagens.autorId, autorNome: usuarioAutenticacao.name, texto: agendaGrupoMensagens.texto, criadoEm: agendaGrupoMensagens.criadoEm })
    .from(agendaGrupoMensagens)
    .innerJoin(usuarioAutenticacao, eq(usuarioAutenticacao.id, agendaGrupoMensagens.autorId))
    .where(and(...filtros))
    .orderBy(desc(agendaGrupoMensagens.criadoEm), desc(agendaGrupoMensagens.id))
    .limit(500);
  return linhas.reverse();
}

export async function inserirMensagemGrupo(empresaId: string, grupoId: string, autorId: string, texto: string) {
  const [l] = await banco.insert(agendaGrupoMensagens).values({ empresaId, grupoId, autorId, texto }).returning();
  return l!;
}

export async function marcarLidoGrupo(empresaId: string, grupoId: string, usuarioId: string) {
  await banco
    .insert(agendaGrupoLeituras)
    .values({ empresaId, grupoId, usuarioId, lidoAte: sql`now()` })
    .onConflictDoUpdate({ target: [agendaGrupoLeituras.empresaId, agendaGrupoLeituras.grupoId, agendaGrupoLeituras.usuarioId], set: { lidoAte: sql`now()` } });
}

export async function contarNaoLidasGrupos(empresaId: string, usuarioId: string) {
  return banco
    .select({ grupoId: agendaGrupoMensagens.grupoId, total: sql<number>`count(*)::int` })
    .from(agendaGrupoMensagens)
    .leftJoin(
      agendaGrupoLeituras,
      and(eq(agendaGrupoLeituras.empresaId, agendaGrupoMensagens.empresaId), eq(agendaGrupoLeituras.grupoId, agendaGrupoMensagens.grupoId), eq(agendaGrupoLeituras.usuarioId, usuarioId))
    )
    .where(and(eq(agendaGrupoMensagens.empresaId, empresaId), ne(agendaGrupoMensagens.autorId, usuarioId), sql`(${agendaGrupoLeituras.lidoAte} is null or ${agendaGrupoMensagens.criadoEm} > ${agendaGrupoLeituras.lidoAte})`))
    .groupBy(agendaGrupoMensagens.grupoId);
}

/** A última mensagem de cada grupo, com o nome de quem escreveu (aba Mensagens, P-58). */
export async function ultimasPorGrupo(empresaId: string) {
  return banco
    .selectDistinctOn([agendaGrupoMensagens.grupoId], { grupoId: agendaGrupoMensagens.grupoId, texto: agendaGrupoMensagens.texto, autorNome: usuarioAutenticacao.name, criadoEm: agendaGrupoMensagens.criadoEm })
    .from(agendaGrupoMensagens)
    .innerJoin(usuarioAutenticacao, eq(usuarioAutenticacao.id, agendaGrupoMensagens.autorId))
    .where(eq(agendaGrupoMensagens.empresaId, empresaId))
    .orderBy(agendaGrupoMensagens.grupoId, desc(agendaGrupoMensagens.criadoEm), desc(agendaGrupoMensagens.id));
}
