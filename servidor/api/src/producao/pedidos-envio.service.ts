import { randomUUID } from "node:crypto";
import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { producaoOrdens } from "@cicluz/db/schema";
import {
  PERMISSAO_LANCAR_PEDIDOS_PRODUCAO,
  PedidoPlanejamento as PP,
  type LotePedidosProducao,
  type OrdemProducao,
  type PedidoProducao,
  type PerfilSessao
} from "@cicluz/shared";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import { cancelarPorVinculo, concluirPorVinculo, criarTarefaDeTela } from "../agenda/rotina.service.ts";
import { exigirPermissao } from "../auth/permissoes.ts";
import type { TransacaoBanco } from "../banco/conexao.ts";
import { conflito, ErroDominio } from "../erros.ts";
import { montarContexto } from "./pedidos-contexto.ts";
import { aplicarLote, trazerDoDocumento } from "./pedidos.service.ts";

// P-97, entrega 6, parte 4 (16/12/2026): o envio do pedido, o pedido extra, o cancelamento e a reposição, no servidor. As contas são as do
// planejamento (servidor/shared/src/producao/pedido-planejamento.ts, iguais às do site antigo); aqui se monta o contexto, grava num lote
// (tudo ou nada) e cuida das tarefas da Agenda (P-46): o pedido enviado conclui "Fazer o pedido" e cria "Lançar a produção" para quem
// lança produção; cancelado, a de lançar sai.
const exigirLancar = (perfil: PerfilSessao) => exigirPermissao(perfil, PERMISSAO_LANCAR_PEDIDOS_PRODUCAO, "Você não pode lançar pedido nem ordem de produção.");
const invalido = (mensagem: string) => new ErroDominio(mensagem, 400, "PEDIDO_INVALIDO");
const TELA_MAPA = { endereco: "#/saidas-mercadorias/lancamentos-producao/producao-mapa", titulo: "MER - Mapa de Produção" };
const TELA_PEDIDOS = "#/saidas-mercadorias/lancamentos-producao/producao-pedidos";

const semVersao = <T extends object>(x: T): T => Object.fromEntries(Object.entries(x).filter(([k]) => k !== "versao")) as T;
/** O resultado do planejamento vira um lote: o que já existia vai com a versão lida (outro aparelho mudou antes: nada grava). */
function loteDe(c: PP.Contexto, r: PP.Resultado): LotePedidosProducao {
  const versaoDe = (lista: { id: string; versao?: number }[], id: string) => lista.find((x) => x.id === id)?.versao ?? null;
  return {
    agendas: [],
    ocorrencias: [],
    pedidos: r.pedidos.map((p) => ({ registro: semVersao(p), versao: versaoDe(c.pedidos as (PedidoProducao & { versao?: number })[], p.id) })),
    ordens: r.ordens.map((o) => ({ registro: semVersao(o), versao: versaoDe(c.ordens as (OrdemProducao & { versao?: number })[], o.id) }))
  };
}
const contar = async (perfil: PerfilSessao, acao: string) => {
  await acaoFeita(perfil, acao, 1, new Date(), TELA_PEDIDOS).catch(() => undefined);
};
/** "Lançar a produção" para quem tem a permissão (o pedido enviado que ainda não ficou pronto). */
async function tarefaDeLancar(perfil: PerfilSessao, p: { id: string; numero: number; dataEntrega: string; janelaDe: string; status: string }) {
  if (p.status !== "enviado") return;
  await criarTarefaDeTela(perfil, {
    id: randomUUID(),
    vinculoRef: "producao:lancar:" + p.id,
    vinculoTela: TELA_MAPA.endereco,
    vinculoTitulo: TELA_MAPA.titulo,
    titulo: "Lançar a produção do pedido nº " + p.numero,
    notas: "Abra o Mapa de Produção e lance o que foi produzido em cima do pedido: a tarefa é concluída sozinha quando o pedido fica pronto.",
    data: p.dataEntrega,
    hora: p.janelaDe,
    paraQuemTem: "producao_lancar",
    subtarefas: []
  }).catch((e: unknown) => console.warn("Pedidos de produção: a tarefa de lançar o pedido " + p.numero + " não entrou na Agenda", e instanceof Error ? e.message : e));
}
const numeroGravado = (r: Awaited<ReturnType<typeof aplicarLote>>, p: PedidoProducao) => r.pedidos.find((x) => x.id === p.id)?.numero ?? p.numero;

export async function previaDoMotor(perfil: PerfilSessao, e: { itens: { produtoId: string; quantidade: number | null }[]; unidadeId: string; pedidoId?: string | undefined }) {
  exigirPermissao(perfil, [...PERMISSAO_LANCAR_PEDIDOS_PRODUCAO, "producao_visualizar"], "Você não tem acesso aos pedidos de produção.");
  const c = await montarContexto(perfil);
  return PP.previaDoMotor(c, e.itens, { unidadeId: e.unidadeId, ...(e.pedidoId ? { pedidoId: e.pedidoId } : {}) });
}

/** A loja envia o pedido "para fazer": as quantidades viram ordens de produção. */
export async function enviarPedido(perfil: PerfilSessao, pedidoId: string, e: { itens: { produtoId: string; quantidade: number | null }[]; responsavelId: string; unidadeId?: string | undefined }) {
  exigirLancar(perfil);
  await trazerDoDocumento(perfil.empresa.id);
  const c = await montarContexto(perfil);
  const r = PP.enviarPedido(c, pedidoId, e.itens, e.responsavelId || perfil.usuarioId, e.unidadeId);
  if ("erro" in r) throw invalido(r.erro);
  const gravado = await aplicarLote(perfil.empresa.id, perfil.usuarioId, loteDe(c, r));
  const p = r.pedidos[0]!;
  await concluirPorVinculo(perfil, "producao:pp:" + p.id).catch(() => undefined);
  await tarefaDeLancar(perfil, { ...p, numero: numeroGravado(gravado, p) });
  await contar(perfil, "producao:enviar-pedido");
  return { pedido: { id: p.id, numero: numeroGravado(gravado, p), status: p.status }, ordens: gravado.ordens };
}

/** Pedido extra (pelo celular, durante o dia): já vai enviado. */
export async function pedidoExtra(perfil: PerfilSessao, e: Parameters<typeof PP.pedidoExtra>[1]) {
  exigirLancar(perfil);
  await trazerDoDocumento(perfil.empresa.id);
  const c = await montarContexto(perfil);
  const r = PP.pedidoExtra(c, e);
  if ("erro" in r) throw invalido(r.erro);
  const gravado = await aplicarLote(perfil.empresa.id, perfil.usuarioId, loteDe(c, r));
  const p = r.pedidos[0]!;
  await tarefaDeLancar(perfil, { ...p, numero: numeroGravado(gravado, p) });
  await contar(perfil, "producao:pedido-extra");
  return { pedido: { id: p.id, numero: numeroGravado(gravado, p), status: p.status }, ordens: gravado.ordens };
}

export async function cancelarPedido(perfil: PerfilSessao, pedidoId: string) {
  exigirLancar(perfil);
  const c = await montarContexto(perfil);
  const r = PP.cancelarPedido(c, pedidoId);
  if ("erro" in r) throw invalido(r.erro);
  await aplicarLote(perfil.empresa.id, perfil.usuarioId, loteDe(c, r));
  await cancelarPorVinculo(perfil, "producao:lancar:" + pedidoId).catch(() => undefined);
  return { cancelado: true };
}

/** Semiautomático: o responsável dá o aval e a ordem de reposição sai. */
export async function aprovarReposicao(perfil: PerfilSessao, e: Parameters<typeof PP.aprovarReposicao>[1]) {
  exigirLancar(perfil);
  const c = await montarContexto(perfil);
  const r = PP.aprovarReposicao(c, e);
  if ("erro" in r) throw invalido(r.erro);
  const gravado = await aplicarLote(perfil.empresa.id, perfil.usuarioId, loteDe(c, { pedidos: [], ordens: [r] }));
  await contar(perfil, "producao:aprovar-reposicao");
  return { ordem: gravado.ordens[0] };
}

/** A reposição que está em andamento agora (dentro da transação): se outro aparelho já repôs depois que o contexto foi lido, não repete. */
async function emReposicaoAgora(tx: TransacaoBanco, empresaId: string, produtoId: string): Promise<number> {
  const [l] = await tx
    .select({ q: sql<string>`coalesce(sum(${producaoOrdens.quantidade}), 0)` })
    .from(producaoOrdens)
    .where(
      and(
        eq(producaoOrdens.empresaId, empresaId),
        eq(producaoOrdens.origem, "reposicao"),
        eq(producaoOrdens.produtoId, produtoId),
        ne(producaoOrdens.status, "cancelada"),
        isNull(producaoOrdens.estoqueLancado)
      )
    );
  return Number(l?.q ?? 0);
}

const ultimaGeracao = new Map<string, number>();
/**
 * O que nasce sozinho, no servidor, a cada leitura dos pedidos (no máximo a cada 30 s por empresa): o pedido do dia de cada estoque de
 * horário e a ordem da reposição automática (abaixo do mínimo). Antes o site fazia isso ao abrir os Pedidos e o Mapa. Um erro aqui não
 * derruba a leitura.
 */
export async function gerarAutomaticos(perfil: PerfilSessao, instante = new Date(), { forcar = false } = {}): Promise<{ pedidos: number; ordens: number }> {
  const empresaId = perfil.empresa.id;
  const ultima = ultimaGeracao.get(empresaId) ?? 0;
  if (!forcar && instante.getTime() - ultima < 30_000) return { pedidos: 0, ordens: 0 };
  ultimaGeracao.set(empresaId, instante.getTime());
  const c = await montarContexto(perfil, instante);
  const horario = PP.pedidosDoEstoqueHorario(c);
  const depoisDoHorario = { ...c, pedidos: [...c.pedidos, ...horario.pedidos], ordens: [...c.ordens, ...horario.ordens] };
  const repos = PP.reposicaoAutomatica(depoisDoHorario, instante);
  const tudo: PP.Resultado = { pedidos: horario.pedidos, ordens: [...horario.ordens, ...repos] };
  if (!tudo.pedidos.length && !tudo.ordens.length) return { pedidos: 0, ordens: 0 };
  const antes = new Map(repos.map((o) => [o.produtoId, PP.emReposicao(c, o.produtoId)]));
  const gravado = await aplicarLote(empresaId, "automatico", loteDe(c, tudo), async (tx) => {
    for (const [produtoId, valia] of antes) if ((await emReposicaoAgora(tx, empresaId, produtoId)) > valia) throw conflito("A reposição já saiu em outro aparelho.", "REPOSICAO_JA_FEITA");
  });
  for (const p of horario.pedidos) await tarefaDeLancar(perfil, { ...p, numero: numeroGravado(gravado, p) });
  return { pedidos: tudo.pedidos.length, ordens: tudo.ordens.length };
}
