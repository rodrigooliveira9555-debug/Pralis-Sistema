import type { CompromissoResposta, PerfilSessao } from "@cicluz/shared";
import { ErroDominio } from "../erros.ts";
import { telasIcone } from "./acoes-tela.service.ts";
import * as servico from "./compromissos.service.ts";

// P-97, entrega 8.3 (17/12/2026): o aviso "Hoje nesta tela" e o ícone de agendar nas telas novas (React). O site antigo lê a Agenda inteira
// e filtra no aparelho (servidor/telas-site/src/base/agenda/rotina.ts › tarefasDaTela); a tela nova pede só o que é dela, com o MESMO filtro: as tarefas abertas
// ligadas à tela, de hoje ou atrasadas, que a pessoa pode concluir ou em que tem atividade aberta.

const hojeNaLoja = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

export type TarefaDaTela = {
  id: string;
  titulo: string;
  data: string;
  atrasada: boolean;
  podeConcluir: boolean;
  /** As ações que contam nas atividades abertas desta pessoa (a tarefa conclui sozinha quando todas chegam). */
  acoes: { acao: string; grupo: string; feitas: number; quantidade: number }[];
};
export type AgendaDaTela = {
  foraDoExpediente: string;
  noServidor: boolean;
  hoje: string;
  tarefas: TarefaDaTela[];
  /** Listas em que a pessoa pode criar a tarefa (é membro ou gerencia), a primeira é a padrão (como na Agenda). */
  listas: { id: string; nome: string }[];
  iconeLigado: boolean;
};

export async function agendaDaTela(perfil: PerfilSessao, endereco: string): Promise<AgendaDaTela> {
  const hoje = hojeNaLoja();
  let dados: Awaited<ReturnType<typeof servico.agenda>>;
  try {
    dados = await servico.agenda(perfil);
  } catch (e) {
    // Fora do expediente a Agenda fecha: a tela abre normal, sem o aviso e sem o ícone.
    if (e instanceof ErroDominio && e.code === "AGENDA_FORA_EXPEDIENTE")
      return { foraDoExpediente: e.message, noServidor: false, hoje, tarefas: [], listas: [], iconeLigado: false };
    throw e;
  }
  const eu = dados.usuarioId;
  const minhas = (i: CompromissoResposta) => i.subtarefas.filter((s) => !s.concluida && (s.executorId || i.gestorId) === eu);
  const tarefas = dados.compromissos
    .filter((i) => i.acesso.ver && !i.concluida && i.vinculoTela === endereco && (!i.data || i.data <= hoje) && (i.acesso.concluir || minhas(i).length > 0))
    .map((i) => ({
      id: i.id,
      titulo: i.titulo,
      data: i.data,
      atrasada: Boolean(i.data && i.data < hoje),
      podeConcluir: Boolean(i.acesso.concluir),
      acoes: minhas(i).flatMap((s) => s.acoes.map((a) => ({ acao: a.acao, grupo: a.grupo, feitas: a.feitas, quantidade: a.quantidade })))
    }));
  const excecoes = await telasIcone(perfil);
  return {
    foraDoExpediente: "",
    noServidor: dados.estado.noServidor,
    hoje,
    tarefas,
    listas: dados.grupos.filter((g) => g.membro || g.podeGerir).map((g) => ({ id: g.id, nome: g.nome })),
    iconeLigado: endereco in excecoes ? Boolean(excecoes[endereco]) : true
  };
}
