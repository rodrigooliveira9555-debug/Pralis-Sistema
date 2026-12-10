import type { PerfilSessao } from "@cicluz/shared";
import type { TransacaoBanco } from "../banco/conexao.ts";
import * as repo from "./compromissos.repository.ts";
import * as gr from "./grupos.repository.ts";
import * as rr from "./rotina.repository.ts";

// Listas do sistema da Agenda: onde nascem os compromissos que outras telas criam sozinhas. Não se excluem (grupos.service.ts).
// - "Tarefas das telas" (30/11/2026): a tarefa que uma tela pede (pedido enviado, Período de Teste…).
// - "Rotina do setor" (DP 14.5, D5 de 10/12/2026): a rotina de todo dia que vem da ficha do cargo.

export type ListaDoSistema = { id: string; nome: string; cor: string; icone: string };

export const TAREFAS_DAS_TELAS: ListaDoSistema = { id: gr.LISTA_TAREFAS_TELAS, nome: "Tarefas das telas", cor: "#7c3aed", icone: "operacao" };
export const ROTINA_DO_SETOR: ListaDoSistema = { id: gr.LISTA_ROTINA_SETOR, nome: "Rotina do setor", cor: "#0f766e", icone: "operacao" };

/** Cria a lista na primeira vez (dona = administrador, membros = contas ativas); excluída antes da trava, volta com as contas ativas. */
export async function garantirListaDoSistema(tx: TransacaoBanco, perfil: PerfilSessao, lista: ListaDoSistema) {
  const empresaId = perfil.empresa.id;
  const g = await repo.grupo(tx, empresaId, lista.id);
  if (g && !g.excluidoEm) return g;
  const ativas = async () => (await rr.contas(empresaId)).filter((p) => p.ativo).map((p) => p.id);
  if (g) {
    await gr.atualizarGrupo(tx, empresaId, lista.id, { excluidoEm: null, excluidoPor: null, atualizadoPor: perfil.usuarioId });
    await gr.trocarMembros(tx, empresaId, lista.id, await ativas(), perfil.usuarioId);
    return (await repo.grupo(tx, empresaId, lista.id))!;
  }
  const dono = (await rr.administrador(tx, empresaId)) ?? perfil.usuarioId;
  const ordem = (await gr.maiorOrdemGrupo(tx, empresaId)) + 1;
  // Nome repetido (alguém já criou uma lista com esse nome): usa um nome que não colide.
  const nomes = new Set((await repo.gruposAtivos(empresaId)).map((x) => x.nome.trim().toLocaleLowerCase("pt-BR")));
  const nome = nomes.has(lista.nome.toLocaleLowerCase("pt-BR")) ? lista.nome + " (sistema)" : lista.nome;
  await gr.inserirGrupo(tx, { empresaId, id: lista.id, nome, cor: lista.cor, icone: lista.icone, ordenacao: "data", ordem, donoId: dono, criadoPor: perfil.usuarioId, atualizadoPor: perfil.usuarioId });
  await gr.trocarMembros(tx, empresaId, lista.id, await ativas(), perfil.usuarioId);
  return (await repo.grupo(tx, empresaId, lista.id))!;
}
