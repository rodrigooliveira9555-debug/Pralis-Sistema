import { randomUUID } from "node:crypto";
import type { AtividadePeloChat, ConversaResposta, PerfilSessao } from "@cicluz/shared";
import { banco } from "../banco/conexao.ts";
import { ErroDominio, proibido } from "../erros.ts";
import * as chat from "./agenda.repository.ts";
import { enviarMensagem } from "./agenda.service.ts";
import * as repo from "./compromissos.repository.ts";
import { carregar, gravar, invalido, respostaDe, subtarefasDe, type Subatividade, type Subtarefa } from "./compromissos.service.ts";
import * as rr from "./rotina.repository.ts";
import { exigirExpediente } from "./rotina.regras.ts";

// Mensagens da Agenda (P-58, áudio do Rodrigo de 27/11/2026; decisões do Zé de 30/11/2026):
// - aba Mensagens: os grupos (listas) da pessoa e os chats dos compromissos e das atividades que ela vê, com a última
//   mensagem e as não lidas;
// - atividade criada pelo chat ("o pulo do gato"): quem pode — o gestor, quem edita o compromisso e, no chat de uma
//   atividade, o executor dela — cria pelo chat: no chat do compromisso, uma atividade nova; no chat de uma atividade,
//   uma SUBATIVIDADE dentro dela (decidido em 30/11/2026). Executor e prazo; o aviso fica no chat.

/** As conversas da pessoa, da mais recente para a mais antiga (grupos sem mensagem vão para o fim). */
export async function conversas(perfil: PerfilSessao): Promise<ConversaResposta[]> {
  const empresaId = perfil.empresa.id;
  if (!(await repo.estado(banco, empresaId))) return [];
  await exigirExpediente(perfil);
  const u = perfil.usuarioId;
  const itens = await repo.compromissosVisiveis(empresaId, u);
  const porId = new Map(itens.map((c) => [c.id, c]));
  const [ultimas, naoLidas, membroDe, grupos, ultimasGrupo, naoLidasGrupo] = await Promise.all([
    chat.ultimasPorChat(empresaId, itens.map((c) => c.id)), chat.contarNaoLidas(empresaId, u),
    repo.gruposDoMembro(empresaId, u), repo.gruposAtivos(empresaId), rr.ultimasPorGrupo(empresaId), rr.contarNaoLidasGrupos(empresaId, u)
  ]);
  const saida: ConversaResposta[] = [];
  const admin = perfil.papel === "administrador";
  for (const g of grupos) {
    if (!(admin || g.donoId === u || membroDe.has(g.id))) continue;
    const l = ultimasGrupo.find((x) => x.grupoId === g.id);
    saida.push({
      tipo: "grupo", grupoId: g.id, compromissoId: "", atividadeId: "", titulo: g.nome, subtitulo: "Grupo da lista",
      ultima: l ? { texto: l.texto, autorNome: l.autorNome, em: l.criadoEm.toISOString() } : null,
      naoLidas: naoLidasGrupo.find((x) => x.grupoId === g.id)?.total ?? 0
    });
  }
  for (const l of ultimas) {
    const c = porId.get(l.compromissoId);
    if (!c) continue;
    const atividade = l.atividadeId ? subtarefasDe(c).find((s) => s.id === l.atividadeId) : null;
    if (l.atividadeId && !atividade) continue; // atividade que saiu do compromisso: o chat dela não aparece mais
    saida.push({
      tipo: atividade ? "atividade" : "compromisso", grupoId: "", compromissoId: c.id, atividadeId: l.atividadeId,
      titulo: atividade ? atividade.titulo : c.titulo, subtitulo: atividade ? c.titulo : "Compromisso",
      ultima: { texto: l.texto, autorNome: l.autorNome, em: l.criadoEm.toISOString() },
      naoLidas: naoLidas.find((x) => x.compromissoId === c.id && x.atividadeId === l.atividadeId)?.total ?? 0
    });
  }
  return saida.sort((a, b) => (b.ultima?.em ?? "").localeCompare(a.ultima?.em ?? ""));
}

const dataCurta = (iso: string) => iso.slice(8, 10) + "/" + iso.slice(5, 7);
const somarDias = (iso: string, n: number) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/** Atividade criada pelo chat: entra no fim das atividades do compromisso e o aviso vai para o chat de onde veio. */
export async function criarAtividadePeloChat(perfil: PerfilSessao, id: string, e: AtividadePeloChat) {
  const empresaId = perfil.empresa.id;
  const r = await gravar(perfil, async (tx) => {
    const { c, pessoas, acesso } = await carregar(tx, perfil, id, "ver");
    const subs = subtarefasDe(c);
    const origem = e.origem ? subs.find((s) => s.id === e.origem) : null;
    if (e.origem && !origem) throw new ErroDominio("Atividade não encontrada.", 404, "AGENDA_SUBTAREFA_NAO_ENCONTRADA");
    const executorDaOrigem = Boolean(origem && (origem.executorId || c.gestorId) === perfil.usuarioId);
    if (!(acesso.gestor || acesso.editar || executorDaOrigem)) {
      throw proibido("Pelo chat, cria atividade o gestor, quem edita o compromisso ou o executor da atividade.", "AGENDA_SEM_ACESSO");
    }
    if (!new Set([c.gestorId, ...pessoas.map((p) => p.id)]).has(e.executorId)) throw invalido("O executor precisa estar nas Pessoas do compromisso.");
    const prazoDias = e.prazoDias ?? (e.prazoHora ? 0 : null);
    if (origem) {
      // No chat de uma atividade: subatividade dentro dela.
      const sa: Subatividade = { id: "sa-" + randomUUID(), titulo: e.titulo.trim(), concluida: false, concluidaEm: "", executorId: e.executorId, prazoDias, prazoHora: e.prazoHora, concluidaPor: "", provaArquivoId: "" };
      const novas = subs.map((s) => (s.id === origem.id ? { ...s, subatividades: [...(s.subatividades ?? []), sa] } : s));
      const linha = await repo.atualizarCompromisso(tx, empresaId, id, { subtarefas: novas, atualizadoPor: perfil.usuarioId });
      return { linha, nova: { id: sa.id, titulo: sa.titulo, executorId: e.executorId, prazoDias, prazoHora: e.prazoHora }, dentroDe: origem.titulo };
    }
    const nova: Subtarefa = {
      id: "sub-" + randomUUID(), titulo: e.titulo.trim(), concluida: false, concluidaEm: "", executorId: e.executorId, supervisorIds: [],
      prazoDias, prazoHora: e.prazoHora, concluidaPor: "", provaArquivoId: "", acoes: [], subatividades: []
    };
    const linha = await repo.atualizarCompromisso(tx, empresaId, id, { subtarefas: [...subs, nova], atualizadoPor: perfil.usuarioId });
    return { linha, nova: { id: nova.id, titulo: nova.titulo, executorId: e.executorId, prazoDias, prazoHora: e.prazoHora }, dentroDe: "" };
  });
  const nome = (await chat.nomeDe(r.nova.executorId)) || "o executor";
  const prazo = r.nova.prazoDias !== null && r.nova.prazoDias !== undefined
    ? (r.linha.data ? " · até " + dataCurta(somarDias(r.linha.data, r.nova.prazoDias)) : " · " + r.nova.prazoDias + " dia(s) depois da data") + (r.nova.prazoHora ? " " + r.nova.prazoHora : "")
    : "";
  const aviso = r.dentroDe ? `Nova subatividade: "${r.nova.titulo}" para ${nome}${prazo}` : `Nova atividade: "${r.nova.titulo}" para ${nome}${prazo}`;
  const mensagem = await enviarMensagem(perfil, id, aviso, undefined, e.origem);
  return { compromisso: await respostaDe(banco, perfil, r.linha), atividadeId: r.dentroDe ? e.origem : r.nova.id, subatividadeId: r.dentroDe ? r.nova.id : "", mensagem };
}
