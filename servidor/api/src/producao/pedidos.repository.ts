import { and, asc, eq, inArray, max, sql } from "drizzle-orm";
import {
  producaoAgendaOcorrencias,
  producaoAgendas,
  producaoFichasTecnicas,
  producaoOrdemEtapas,
  producaoOrdens,
  producaoPedidoItens,
  producaoPedidos,
  produtos
} from "@cicluz/db/schema";
import type { AgendaProducao, ComVersao, EtapaOrdem, ItemPedidoProducao, OcorrenciaAgenda, OrdemProducao, PedidoProducao } from "@cicluz/shared";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

// P-97, entrega 6, parte 1 (0087): o acesso ao banco dos agendamentos, pedidos e ordens da Produção. A conversão registro (o formato do
// site, dist/producao/servico.js) ↔ linha fica toda aqui. Quantidades numeric voltam como número; instantes, como ISO.
type Executor = typeof banco | TransacaoBanco;

const num = (v: string | null | undefined): number | null => (v == null ? null : Number(v));
const txt = (v: number | null | undefined): string | null => (v == null ? null : String(v));
const iso = (v: Date | null | undefined): string | null => (v ? v.toISOString() : null);
const quando = (v: string | null | undefined): Date | null => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};
const vazio = (v: string | null | undefined): string | null => (v == null || v === "" ? null : v);
/** Só as chaves com valor: o registro volta sem os campos vazios (o site trata ausente e vazio do mesmo jeito). */
const limpo = <T extends Record<string, unknown>>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined)) as T;

/* ---------- Agendas e ocorrências ---------- */
const agendaDaLinha = (l: typeof producaoAgendas.$inferSelect): ComVersao<AgendaProducao> =>
  limpo({
    id: l.id, status: l.status as AgendaProducao["status"], produtoIds: l.produtoIds, quantidades: l.quantidades, inicio: l.inicio, hora: l.hora,
    regra: l.regra, termino: l.termino, excecoes: l.excecoes, janelaDe: l.janelaDe, janelaAte: l.janelaAte,
    entrega: l.entrega as AgendaProducao["entrega"], responsavelId: l.responsavelId ?? "", unidadeId: l.unidadeId ?? "", serieAnteriorId: l.serieAnteriorId,
    criadaEm: iso(l.criadoEm), versao: l.versao
  });
const linhaDaAgenda = (a: AgendaProducao, por: string) => ({
  status: a.status, produtoIds: a.produtoIds,
  quantidades: Object.fromEntries(Object.entries(a.quantidades ?? {}).filter(([, v]) => v != null)) as Record<string, number>,
  inicio: a.inicio, hora: a.hora, regra: a.regra, termino: a.termino ?? null, excecoes: a.excecoes ?? {}, janelaDe: a.janelaDe, janelaAte: a.janelaAte,
  entrega: a.entrega, responsavelId: vazio(a.responsavelId), unidadeId: vazio(a.unidadeId), serieAnteriorId: vazio(a.serieAnteriorId), atualizadoPor: por
});
const ocorrenciaDaLinha = (l: typeof producaoAgendaOcorrencias.$inferSelect): OcorrenciaAgenda =>
  limpo({ id: l.id, agendaId: l.agendaId, previsto: l.previsto, data: l.data, hora: l.hora, pedidoId: l.pedidoId, criadaEm: iso(l.criadoEm) });

/* ---------- Pedidos e itens ---------- */
const itemDaLinha = (l: typeof producaoPedidoItens.$inferSelect): ItemPedidoProducao => ({
  produtoId: l.produtoId,
  quantidade: num(l.quantidade),
  ...limpo({
    doEstoque: num(l.doEstoque), produzir: num(l.produzir), comEstoque: l.comEstoque, conferencia: l.conferencia as ItemPedidoProducao["conferencia"],
    localProducaoId: l.localProducaoId, tratamento: l.tratamento as ItemPedidoProducao["tratamento"], entrouEstoque: num(l.entrouEstoque), real: num(l.real),
    recebido: num(l.recebido), sobra: num(l.sobra), descarte: num(l.descarte), entradaHorarioEm: iso(l.entradaHorarioEm)
  })
});
const linhaDoItem = (empresaId: string, pedidoId: string, i: ItemPedidoProducao, posicao: number) => ({
  empresaId, pedidoId, produtoId: i.produtoId, posicao, quantidade: txt(i.quantidade), doEstoque: txt(i.doEstoque), produzir: txt(i.produzir),
  comEstoque: i.comEstoque ?? null, conferencia: i.conferencia ?? null, localProducaoId: i.localProducaoId ?? null, tratamento: i.tratamento ?? null,
  entrouEstoque: txt(i.entrouEstoque), real: txt(i.real), recebido: txt(i.recebido), sobra: txt(i.sobra), descarte: txt(i.descarte),
  entradaHorarioEm: quando(i.entradaHorarioEm)
});
const pedidoDaLinha = (l: typeof producaoPedidos.$inferSelect, itens: ItemPedidoProducao[]): ComVersao<PedidoProducao> =>
  limpo({
    id: l.id, numero: l.numero, origem: l.origem as PedidoProducao["origem"], agendaId: l.agendaId, estoqueHorarioId: l.estoqueHorarioId,
    estoqueHorarioNome: l.estoqueHorarioNome, horarioLimite: l.horarioLimite, status: l.status as PedidoProducao["status"], dataEntrega: l.dataEntrega,
    janelaDe: l.janelaDe, janelaAte: l.janelaAte, responsavelId: l.responsavelId ?? "", unidadeId: l.unidadeId ?? "", observacao: l.observacao, itens,
    motor: l.motor, eventos: l.eventos, conferenteId: l.conferenteId, conferirSo: l.conferirSo as PedidoProducao["conferirSo"],
    conferenteLojaId: l.conferenteLojaId, ciente: l.ciente, criadoEm: iso(l.criadoEm), enviadoEm: iso(l.enviadoEm), abastecidoEm: iso(l.abastecidoEm),
    fechadoEm: iso(l.fechadoEm), versao: l.versao
  });
const linhaDoPedido = (p: PedidoProducao, por: string) => ({
  numero: p.numero, origem: p.origem, agendaId: vazio(p.agendaId), estoqueHorarioId: vazio(p.estoqueHorarioId), estoqueHorarioNome: vazio(p.estoqueHorarioNome),
  horarioLimite: vazio(p.horarioLimite), status: p.status, dataEntrega: p.dataEntrega, janelaDe: p.janelaDe, janelaAte: p.janelaAte,
  responsavelId: vazio(p.responsavelId), unidadeId: vazio(p.unidadeId), observacao: vazio(p.observacao), motor: p.motor ?? [], eventos: p.eventos ?? [],
  conferenteId: vazio(p.conferenteId), conferirSo: p.conferirSo ?? null, conferenteLojaId: vazio(p.conferenteLojaId), ciente: p.ciente ?? null,
  enviadoEm: quando(p.enviadoEm), abastecidoEm: quando(p.abastecidoEm), fechadoEm: quando(p.fechadoEm), atualizadoPor: por
});

/* ---------- Ordens e etapas ---------- */
const etapaDaLinha = (l: typeof producaoOrdemEtapas.$inferSelect): EtapaOrdem => ({
  numero: l.numero,
  // O site lê início, fim e responsável mesmo vazios (null).
  inicio: iso(l.inicio), fim: iso(l.fim), responsavelId: l.responsavelId,
  ...limpo({
    etapaId: l.etapaId, processo: l.processo, parte: l.parte ?? "", localId: l.localId ?? "", instrucao: l.instrucao ?? "", ingredientes: l.ingredientes,
    kg: num(l.kg), lotes: num(l.lotes), tempo: num(l.tempo), tempoEquipe: num(l.tempoEquipe), recursos: l.recursos
  })
});
const linhaDaEtapa = (empresaId: string, ordemId: string, e: EtapaOrdem) => ({
  empresaId, ordemId, numero: e.numero, etapaId: vazio(e.etapaId), processo: vazio(e.processo), parte: vazio(e.parte), localId: vazio(e.localId),
  instrucao: vazio(e.instrucao), kg: txt(e.kg), lotes: txt(e.lotes), tempo: txt(e.tempo), tempoEquipe: txt(e.tempoEquipe), ingredientes: e.ingredientes ?? [],
  recursos: e.recursos ?? [], inicio: quando(e.inicio), fim: quando(e.fim), responsavelId: vazio(e.responsavelId)
});
const ordemDaLinha = (l: typeof producaoOrdens.$inferSelect, etapas: EtapaOrdem[]): ComVersao<OrdemProducao> => ({
  pedidoId: l.pedidoId,
  aprovadoPor: l.aprovadoPor,
  ...limpo({
    id: l.id, numero: l.numero, origem: l.origem as OrdemProducao["origem"], produtoId: l.produtoId, fichaId: l.fichaId, quantidade: Number(l.quantidade),
    dataEntrega: l.dataEntrega, janelaDe: l.janelaDe, janelaAte: l.janelaAte, status: l.status as OrdemProducao["status"], localProducaoId: l.localProducaoId ?? "",
    unidadeId: l.unidadeId ?? "", tratamento: (l.tratamento ?? "") as OrdemProducao["tratamento"], estoqueLancado: iso(l.estoqueLancado),
    pendenciasEstoque: l.pendenciasEstoque, cascataPendente: l.cascataPendente, entradaCascataEm: iso(l.entradaCascataEm),
    entradaCascataRecusada: l.entradaCascataRecusada, criadaEm: iso(l.criadoEm), versao: l.versao
  }),
  etapas
}) as ComVersao<OrdemProducao>;
const linhaDaOrdem = (o: OrdemProducao, por: string) => ({
  numero: o.numero, pedidoId: vazio(o.pedidoId), origem: o.origem, aprovadoPor: vazio(o.aprovadoPor), produtoId: o.produtoId, fichaId: vazio(o.fichaId),
  quantidade: String(o.quantidade), dataEntrega: o.dataEntrega, janelaDe: o.janelaDe, janelaAte: o.janelaAte, status: o.status,
  localProducaoId: vazio(o.localProducaoId), unidadeId: vazio(o.unidadeId), tratamento: o.tratamento || null, estoqueLancado: quando(o.estoqueLancado),
  pendenciasEstoque: o.pendenciasEstoque ?? null, cascataPendente: o.cascataPendente ?? null, entradaCascataEm: quando(o.entradaCascataEm),
  entradaCascataRecusada: vazio(o.entradaCascataRecusada), atualizadoPor: por
});

/* ---------- Leitura ---------- */
export async function lerTudo(empresaId: string, executor: Executor = banco) {
  const [agendas, ocorrencias, pedidos, itens, ordens, etapas] = await Promise.all([
    executor.select().from(producaoAgendas).where(eq(producaoAgendas.empresaId, empresaId)).orderBy(asc(producaoAgendas.criadoEm), asc(producaoAgendas.id)),
    executor.select().from(producaoAgendaOcorrencias).where(eq(producaoAgendaOcorrencias.empresaId, empresaId)).orderBy(asc(producaoAgendaOcorrencias.criadoEm)),
    executor.select().from(producaoPedidos).where(eq(producaoPedidos.empresaId, empresaId)).orderBy(asc(producaoPedidos.numero)),
    executor.select().from(producaoPedidoItens).where(eq(producaoPedidoItens.empresaId, empresaId)).orderBy(asc(producaoPedidoItens.posicao)),
    executor.select().from(producaoOrdens).where(eq(producaoOrdens.empresaId, empresaId)).orderBy(asc(producaoOrdens.numero)),
    executor.select().from(producaoOrdemEtapas).where(eq(producaoOrdemEtapas.empresaId, empresaId)).orderBy(asc(producaoOrdemEtapas.numero))
  ]);
  const itensPor = new Map<string, ItemPedidoProducao[]>();
  for (const i of itens) itensPor.set(i.pedidoId, [...(itensPor.get(i.pedidoId) ?? []), itemDaLinha(i)]);
  const etapasPor = new Map<string, EtapaOrdem[]>();
  for (const e of etapas) etapasPor.set(e.ordemId, [...(etapasPor.get(e.ordemId) ?? []), etapaDaLinha(e)]);
  return {
    agendas: agendas.map(agendaDaLinha),
    ocorrencias: ocorrencias.map(ocorrenciaDaLinha),
    pedidos: pedidos.map((p) => pedidoDaLinha(p, itensPor.get(p.id) ?? [])),
    ordens: ordens.map((o) => ordemDaLinha(o, etapasPor.get(o.id) ?? []))
  };
}

/** Quantas ordens usaram a ficha técnica (excluir só a que nunca virou ordem). */
export async function ordensComFicha(empresaId: string, fichaId: string, executor: Executor = banco): Promise<number> {
  const [l] = await executor
    .select({ n: sql<number>`count(*)::int` })
    .from(producaoOrdens)
    .where(and(eq(producaoOrdens.empresaId, empresaId), eq(producaoOrdens.fichaId, fichaId)));
  return Number(l?.n ?? 0);
}

/* ---------- Gravação (sempre dentro da transação do lote, com a trava da empresa) ---------- */
/** Um lote por vez em cada empresa: o número do pedido e da ordem e a regra "um pedido por estoque e dia" não correm juntos. */
export const travarEmpresa = (tx: TransacaoBanco, empresaId: string) => tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"producao-pedidos:" + empresaId}))`);

export async function versaoAtual(tx: TransacaoBanco, tabela: "agendas" | "pedidos" | "ordens", empresaId: string, id: string): Promise<number | null> {
  const t = tabela === "agendas" ? producaoAgendas : tabela === "pedidos" ? producaoPedidos : producaoOrdens;
  const [l] = await tx.select({ versao: t.versao }).from(t).where(and(eq(t.empresaId, empresaId), eq(t.id, id))).limit(1);
  return l ? l.versao : null;
}

export async function inserirAgenda(tx: TransacaoBanco, empresaId: string, a: AgendaProducao, por: string) {
  await tx.insert(producaoAgendas).values({ empresaId, id: a.id, ...linhaDaAgenda(a, por), ...(quando(a.criadaEm) ? { criadoEm: quando(a.criadaEm)! } : {}) });
  return 1;
}
export async function atualizarAgenda(tx: TransacaoBanco, empresaId: string, a: AgendaProducao, versao: number, por: string): Promise<number | null> {
  const [l] = await tx
    .update(producaoAgendas)
    .set({ ...linhaDaAgenda(a, por), versao: sql`${producaoAgendas.versao} + 1`, atualizadoEm: new Date() })
    .where(and(eq(producaoAgendas.empresaId, empresaId), eq(producaoAgendas.id, a.id), eq(producaoAgendas.versao, versao)))
    .returning({ versao: producaoAgendas.versao });
  return l ? l.versao : null;
}

/** Ocorrência nova; a mesma (id) chegando de novo não muda nada. A mesma data da agenda em outro id: o índice único recusa. */
export async function inserirOcorrencia(tx: TransacaoBanco, empresaId: string, o: OcorrenciaAgenda) {
  await tx
    .insert(producaoAgendaOcorrencias)
    .values({ empresaId, id: o.id, agendaId: o.agendaId, previsto: o.previsto, data: o.data, hora: o.hora, pedidoId: vazio(o.pedidoId), ...(quando(o.criadaEm) ? { criadoEm: quando(o.criadaEm)! } : {}) })
    .onConflictDoNothing({ target: [producaoAgendaOcorrencias.empresaId, producaoAgendaOcorrencias.id] });
}

export async function numeroLivre(tx: TransacaoBanco, tabela: "pedidos" | "ordens", empresaId: string, id: string, numero: number): Promise<number> {
  const t = tabela === "pedidos" ? producaoPedidos : producaoOrdens;
  const [usado] = await tx.select({ id: t.id }).from(t).where(and(eq(t.empresaId, empresaId), eq(t.numero, numero))).limit(1);
  if (!usado || usado.id === id) return numero;
  const [m] = await tx.select({ n: max(t.numero) }).from(t).where(eq(t.empresaId, empresaId));
  return Number(m?.n ?? 0) + 1;
}

/** O próximo número livre (o maior + 1) do pedido ou da ordem. */
export async function proximoNumero(tx: TransacaoBanco, tabela: "pedidos" | "ordens", empresaId: string): Promise<number> {
  const t = tabela === "pedidos" ? producaoPedidos : producaoOrdens;
  const [m] = await tx.select({ n: max(t.numero) }).from(t).where(eq(t.empresaId, empresaId));
  return Number(m?.n ?? 0) + 1;
}

/** As agendas e as datas que já viraram pedido (para gerar os pedidos agendados e mostrar a Agenda de Produção). */
export async function lerAgendas(empresaId: string, executor: Executor = banco) {
  const [agendas, ocorrencias] = await Promise.all([
    executor.select().from(producaoAgendas).where(eq(producaoAgendas.empresaId, empresaId)).orderBy(asc(producaoAgendas.criadoEm), asc(producaoAgendas.id)),
    executor.select().from(producaoAgendaOcorrencias).where(eq(producaoAgendaOcorrencias.empresaId, empresaId)).orderBy(asc(producaoAgendaOcorrencias.criadoEm))
  ]);
  return { agendas: agendas.map(agendaDaLinha), ocorrencias: ocorrencias.map(ocorrenciaDaLinha) };
}

/** Já existe outro pedido do mesmo estoque de horário no mesmo dia? (um por estoque e dia, P-76) */
export async function outroPedidoDoEstoque(tx: TransacaoBanco, empresaId: string, p: PedidoProducao): Promise<boolean> {
  if (p.origem !== "estoque_horario" || !p.estoqueHorarioId) return false;
  const linhas = await tx
    .select({ id: producaoPedidos.id })
    .from(producaoPedidos)
    .where(and(eq(producaoPedidos.empresaId, empresaId), eq(producaoPedidos.origem, "estoque_horario"), eq(producaoPedidos.estoqueHorarioId, p.estoqueHorarioId), eq(producaoPedidos.dataEntrega, p.dataEntrega)));
  return linhas.some((l) => l.id !== p.id);
}

async function trocarItens(tx: TransacaoBanco, empresaId: string, p: PedidoProducao) {
  await tx.delete(producaoPedidoItens).where(and(eq(producaoPedidoItens.empresaId, empresaId), eq(producaoPedidoItens.pedidoId, p.id)));
  if (p.itens.length) await tx.insert(producaoPedidoItens).values(p.itens.map((i, n) => linhaDoItem(empresaId, p.id, i, n + 1)));
}
export async function inserirPedido(tx: TransacaoBanco, empresaId: string, p: PedidoProducao, por: string) {
  await tx.insert(producaoPedidos).values({ empresaId, id: p.id, ...linhaDoPedido(p, por), ...(quando(p.criadoEm) ? { criadoEm: quando(p.criadoEm)! } : {}) });
  await trocarItens(tx, empresaId, p);
  return 1;
}
export async function atualizarPedido(tx: TransacaoBanco, empresaId: string, p: PedidoProducao, versao: number, por: string): Promise<number | null> {
  const [l] = await tx
    .update(producaoPedidos)
    .set({ ...linhaDoPedido(p, por), versao: sql`${producaoPedidos.versao} + 1`, atualizadoEm: new Date() })
    .where(and(eq(producaoPedidos.empresaId, empresaId), eq(producaoPedidos.id, p.id), eq(producaoPedidos.versao, versao)))
    .returning({ versao: producaoPedidos.versao });
  if (!l) return null;
  await trocarItens(tx, empresaId, p);
  return l.versao;
}

async function trocarEtapas(tx: TransacaoBanco, empresaId: string, o: OrdemProducao) {
  await tx.delete(producaoOrdemEtapas).where(and(eq(producaoOrdemEtapas.empresaId, empresaId), eq(producaoOrdemEtapas.ordemId, o.id)));
  if (o.etapas.length) await tx.insert(producaoOrdemEtapas).values(o.etapas.map((e) => linhaDaEtapa(empresaId, o.id, e)));
}
export async function inserirOrdem(tx: TransacaoBanco, empresaId: string, o: OrdemProducao, por: string) {
  await tx.insert(producaoOrdens).values({ empresaId, id: o.id, ...linhaDaOrdem(o, por), ...(quando(o.criadaEm) ? { criadoEm: quando(o.criadaEm)! } : {}) });
  await trocarEtapas(tx, empresaId, o);
  return 1;
}
export async function atualizarOrdem(tx: TransacaoBanco, empresaId: string, o: OrdemProducao, versao: number, por: string): Promise<number | null> {
  const [l] = await tx
    .update(producaoOrdens)
    .set({ ...linhaDaOrdem(o, por), versao: sql`${producaoOrdens.versao} + 1`, atualizadoEm: new Date() })
    .where(and(eq(producaoOrdens.empresaId, empresaId), eq(producaoOrdens.id, o.id), eq(producaoOrdens.versao, versao)))
    .returning({ versao: producaoOrdens.versao });
  if (!l) return null;
  await trocarEtapas(tx, empresaId, o);
  return l.versao;
}

/** Os produtos e as fichas que existem (a cópia do documento só traz o que aponta para algo que existe). */
export async function idsExistentes(empresaId: string, produtoIds: string[], fichaIds: string[], executor: Executor = banco) {
  const [ps, fs] = await Promise.all([
    produtoIds.length ? executor.select({ id: produtos.id }).from(produtos).where(and(eq(produtos.empresaId, empresaId), inArray(produtos.id, produtoIds))) : [],
    fichaIds.length ? executor.select({ id: producaoFichasTecnicas.id }).from(producaoFichasTecnicas).where(and(eq(producaoFichasTecnicas.empresaId, empresaId), inArray(producaoFichasTecnicas.id, fichaIds))) : []
  ]);
  return { produtos: new Set(ps.map((x) => x.id)), fichas: new Set(fs.map((x) => x.id)) };
}
