import { eq } from "drizzle-orm";
import { agendaTelasIcone } from "@cicluz/db/schema";
import { ACAO_GERAL, enderecoAtualDaTela, type PerfilSessao } from "@cicluz/shared";
import { banco } from "../banco/conexao.ts";
import { proibido } from "../erros.ts";
import * as repo from "./compromissos.repository.ts";
import { atividadeCompleta, marcarSubtarefa, naoTransferida, ocorrenciaDe, respostaDe, subtarefasDe } from "./compromissos.service.ts";
import { horaLocal } from "./rotina.regras.ts";

// Ações programadas por tela (0012, P-53, áudio do Rodrigo de 25/11/2026; Zé: "se a pessoa apenas entrar na tela e
// excluir os produtos, o sistema tem que entender que a tarefa foi feita").
// - A tarefa (compromisso ligado a uma tela) guarda a ação que conta e a quantidade.
// - A tela avisa cada ação feita; o servidor soma na repetição pendente (a data do compromisso) e, ao chegar na
//   quantidade, conclui a tarefa (a repetição avança, como no "concluir" normal).
// - Conta para quem pode concluir a tarefa (responsável ou gestor); ação feita antes do dia da tarefa não conta.
// - A ação geral "Salvar algo nesta tela" (tela:salvar, Zé 26/11/2026) existe em toda tela: só conta para a tarefa
//   ligada à tela em que aconteceu.
// - Em quais telas o ícone roxo aparece: o administrador decide (só as exceções ficam gravadas).

/** Uma ação contada numa atividade: o compromisso, a atividade, a ação, quantas feitas de quantas e se a atividade concluiu. */
export type ResultadoAcao = { id: string; atividadeId: string; acaoId: string; feitas: number; quantidade: number; concluiu: boolean };

/** A ação pede um grupo ("g" ou "g|s") e o que foi feito é desse grupo (ou de um subgrupo dele)? Sem grupo na ação, qualquer um. */
const doGrupo = (pedido: string, feito?: string) => !pedido || (Boolean(feito) && (feito === pedido || feito!.startsWith(pedido + "|")));

/**
 * Ações por atividade (0014, P-58; Rodrigo 27/11/2026: "conta pra quem for responsável por aquela atividade"):
 * a ação feita na tela soma em cada atividade aberta de que esta pessoa é o EXECUTOR e que espera essa ação (e o grupo,
 * quando a ação pede um). Quando todas as ações da atividade chegam na quantidade, a atividade conclui; a última atividade
 * conclui o compromisso (a repetição avança). Ação feita antes do dia da tarefa não conta.
 */
export async function acaoFeita(perfil: PerfilSessao, acao: string, n: number, momento = new Date(), tela?: string, grupo?: string): Promise<ResultadoAcao[]> {
  const empresaId = perfil.empresa.id;
  if (!(await repo.estado(banco, empresaId))) return [];
  const hoje = horaLocal(momento).data;
  const saida: ResultadoAcao[] = [];
  for (const c of await repo.abertosComAcao(banco, empresaId, acao)) {
    if (c.data && c.data > hoje) continue;
    if (acao === ACAO_GERAL && enderecoAtualDaTela(c.vinculoTela ?? "") !== enderecoAtualDaTela(tela ?? "")) continue;
    if (!(await respostaDe(banco, perfil, c)).acesso.ver) continue;
    const ocorrencia = ocorrenciaDe(c);
    for (const s of subtarefasDe(c)) {
      if (s.concluida || (s.executorId || c.gestorId) !== perfil.usuarioId) continue;
      const casam = (s.acoes ?? []).filter((a) => a.acao === acao && doGrupo(a.grupo, grupo));
      if (!casam.length) continue;
      // Sobe a versão da Agenda junto: os outros aparelhos veem o progresso na próxima atualização.
      const somadas = await banco.transaction(async (tx) => {
        await repo.subirVersao(tx, empresaId);
        const r: Array<{ acaoId: string; feitas: number; quantidade: number }> = [];
        for (const a of casam) r.push({ acaoId: a.id, feitas: await repo.somarProgresso(tx, empresaId, c.id, ocorrencia, s.id, a.id, n), quantidade: a.quantidade });
        return r;
      });
      const progresso = (await repo.progressoDe(banco, empresaId, [c.id])).filter((p) => p.ocorrencia === ocorrencia && p.atividadeId === s.id);
      // Completa: as ações na quantidade e as subatividades todas feitas (P-58).
      const completa = atividadeCompleta(s, progresso);
      let concluiu = false;
      if (completa) {
        await marcarSubtarefa(perfil, c.id, s.id, true, undefined, { semExpediente: true, completa: true });
        concluiu = true;
      }
      somadas.forEach((x) => saida.push({ id: c.id, atividadeId: s.id, acaoId: x.acaoId, feitas: x.feitas, quantidade: x.quantidade, concluiu }));
    }
  }
  return saida;
}

/* ---------- Telas em que o ícone de agendar aparece ---------- */

/**
 * As exceções gravadas (tela → mostrar). Sem linha, vale o padrão que a tela conhece. Tela que mudou de lugar no menu: a escolha
 * gravada no endereço antigo vale no novo, até alguém escolher de novo.
 */
export async function telasIcone(perfil: PerfilSessao) {
  const linhas = await banco.select().from(agendaTelasIcone).where(eq(agendaTelasIcone.empresaId, perfil.empresa.id));
  const mudadas = linhas.filter((l) => enderecoAtualDaTela(l.tela) !== l.tela);
  const saida: Record<string, boolean> = {};
  for (const l of mudadas) saida[enderecoAtualDaTela(l.tela)] = l.mostrar;
  for (const l of linhas) if (!mudadas.includes(l)) saida[l.tela] = l.mostrar;
  return saida;
}

export async function definirTelaIcone(perfil: PerfilSessao, tela: string, mostrar: boolean) {
  if (perfil.papel !== "administrador") throw proibido("Só o administrador escolhe as telas do ícone de agendar.", "ADMIN_ONLY");
  if (!(await repo.estado(banco, perfil.empresa.id))) throw naoTransferida();
  await banco
    .insert(agendaTelasIcone)
    .values({ empresaId: perfil.empresa.id, tela, mostrar, atualizadoPor: perfil.usuarioId })
    .onConflictDoUpdate({ target: [agendaTelasIcone.empresaId, agendaTelasIcone.tela], set: { mostrar, atualizadoEm: new Date(), atualizadoPor: perfil.usuarioId } });
  return { tela, mostrar };
}
