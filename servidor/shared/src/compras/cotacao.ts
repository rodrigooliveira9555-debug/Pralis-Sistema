import { z } from "zod";
import type { Resultado } from "./catalogo-preco-base.ts";
import {
  convitesDaRodada,
  fornecedoresDoDocumento,
  formasDePedir,
  motivoNaoConvidavel,
  pendenciasDeTeto,
  podeConvidar,
  referenciaDoDocumento,
  numeroBr,
  type CadastroDoPedido,
  type ConviteEnviado,
  type FormaDePedir
} from "./pedido-compra.ts";
import { textoNaForma } from "./pedidos-receber.ts";

// MER - Cotação por Fornecedor, Pedido Urgente e a página do fornecedor (migração para React, 22/12/2026). As regras de
// dist/compras/servico.js e dominio.js (avaliarItem, novaReferencia, margem), as mesmas contas e mensagens, agora no servidor. Os dados
// continuam no documento do Compras (cicluz-compras-v1 › rodadas, convites, pedidos, solicitacoes, catalogo, precosBase), no formato de
// sempre, como o Pedido de Compra e os Pedidos a Receber. Valor em reais, como o documento guarda; as contas de teto são em centavos.
// Nenhuma função muda o documento recebido: trabalham numa cópia e devolvem o novo.

type Doc = Record<string, unknown>;
type Buscar = (id: string) => CadastroDoPedido | undefined;
export type Ajuda = { agoraIso: string; agoraMs: number; hoje: string; novoId: (prefixo: string) => string; novoToken: () => string; quem: string };
export type Situacao = "aguardando" | "cotado" | "retornado" | "com_aumento" | "comprado";
export type Estado = { situacao: Situacao; motivo: string; modo?: string };
type RespostaItem = { indisponivel: boolean; motivo: string; valor: number | null; quantidade: number | null };
type Resposta = { itens: Record<string, RespostaItem>; frete?: string; entrega?: string; pagamento?: string; observacao?: string; enviadaEm?: string };
type Contraproposta = { valor: number; status: string; em: string };
type Convite = { id: string; rodadaId: string; fornecedorId: string; token: string; status: string; itens: string[]; resposta: Resposta | null; rascunho: Resposta | null; estados: Record<string, Estado>; contrapropostas: Record<string, Contraproposta> };
type ItemRodada = { produtoId: string; quantidade: number; referencia: number | null; compraEm?: string };
type Rodada = { id: string; numero: number; solicitacaoId: string; status: string; expiraEm: string; margemPct: number; teto: number | null; recebimentoInicio: string; recebimentoFim: string; itens: ItemRodada[]; motivoFechamento?: string; fechadaEm?: string };
type ItemPedido = { id: string; produtoId: string; solicitada?: number; pedida: number; recebida: number; devolvida: number; pendente: number; custo: number; modo: string; compraEm?: string };
type Pedido = { id: string; numero: number; rodadaId: string; fornecedorId: string; status: string; itens: ItemPedido[]; eventos: { em: string; status: string; quem: string; obs: string }[]; [k: string]: unknown };
type Solicitacao = { id: string; status: string; origem?: string; [k: string]: unknown };
/** As listas que a cotação lê e grava, na cópia do documento. */
type Dados = Doc & { rodadas: Rodada[]; convites: Convite[]; pedidos: Pedido[]; solicitacoes: Solicitacao[]; catalogo: Doc[]; precosBase: Doc[] };

const erro = <T>(mensagem: string): Resultado<T> => ({ ok: false, erro: mensagem });
function copiar(doc: Doc | null): Dados {
  const d = JSON.parse(JSON.stringify(doc ?? {})) as Dados;
  for (const k of ["rodadas", "convites", "pedidos", "solicitacoes", "catalogo", "precosBase"] as const) if (!Array.isArray(d[k])) (d as Doc)[k] = [];
  for (const c of d.convites) {
    c.estados ??= {};
    c.contrapropostas ??= {};
    c.itens ??= [];
  }
  return d;
}
const proximoNumero = (itens: { numero?: unknown }[]) => itens.reduce((m, x) => Math.max(m, Number(x.numero) || 0), 0) + 1;
const feito = <T>(d: Dados, valor: T): Resultado<T> => ({ ok: true, doc: d, valor });
/** "R$ 1.234,56" (com espaço comum). */
export const moeda = (v: number | null | undefined) =>
  v == null || Number.isNaN(Number(v)) ? "—" : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\s/g, " ");
const agora = (r: Rodada, ms: number) => r.status === "aberta" && Date.parse(r.expiraEm) > ms;

/* ---------- As contas (dominio.js) ---------- */
export const MOTIVOS: Record<string, string> = {
  sem_resposta: "Sem resposta",
  indisponivel: "Fornecedor não tem",
  custo_nao_calculado: "Custo não calculado",
  sem_referencia: "Sem preço-base",
  acima_da_base: "Acima da base",
  barrado_pelo_teto: "Barrado pelo teto",
  fora_da_margem: "Fora da margem",
  ja_comprado: "Já comprado de outro"
};
export const COLUNAS_MATRIZ = [
  ["enviado", "Enviado"],
  ["cotado", "Cotado"],
  ["retornado", "Retornado"],
  ["com_aumento", "Com aumento"],
  ["comprado", "Comprado"]
] as const;
export type Contagem = Record<(typeof COLUNAS_MATRIZ)[number][0], number>;

/** Um item é comprado sozinho quando o custo cabe na referência congelada, a quantidade está na margem e o total cabe no teto. */
export function avaliarItem(x: { indisponivel: boolean; custo: number | null; referencia: number | null; pedida: number; disponivel: number; margemPct: number; teto: number | null; gastoComprometido: number; jaComprado: boolean }): Estado {
  if (x.jaComprado) return { situacao: "retornado", motivo: "ja_comprado" };
  if (x.indisponivel) return { situacao: "retornado", motivo: "indisponivel" };
  if (x.custo == null || !(x.custo > 0)) return { situacao: "retornado", motivo: "custo_nao_calculado" };
  if (x.referencia == null) return { situacao: "com_aumento", motivo: "sem_referencia" };
  if (x.custo > x.referencia) return { situacao: "com_aumento", motivo: "acima_da_base" };
  const variacao = x.pedida > 0 ? Math.abs(x.disponivel - x.pedida) / x.pedida : 0;
  if (variacao > (x.margemPct || 0) / 100 + 1e-9) return { situacao: "retornado", motivo: "fora_da_margem" };
  if (x.teto != null) {
    const total = Math.round(x.custo * x.disponivel * 100) + Math.round((x.gastoComprometido || 0) * 100);
    if (total > Math.round(x.teto * 100)) return { situacao: "retornado", motivo: "barrado_pelo_teto" };
  }
  return { situacao: "comprado", motivo: "" };
}
/** Faixa aceita: pedida ± margem, arredondada em 3 casas. */
export function limitesDaMargem(pedida: number, margemPct: number | null | undefined) {
  if (margemPct == null) return { minimo: 0, maximo: pedida };
  const r = (v: number) => Math.round(v * 1000) / 1000;
  return { minimo: r(pedida * (1 - margemPct / 100)), maximo: r(pedida * (1 + margemPct / 100)) };
}
export function quantidadeDentroDaMargem(pedida: number, informada: number | null, margemPct: number | null | undefined) {
  if (informada == null || !(informada > 0)) return false;
  const { minimo, maximo } = limitesDaMargem(pedida, margemPct);
  return informada >= minimo - 0.0005 && informada <= maximo + 0.0005;
}
/** Ao fechar a cotação a referência só desce; produto sem referência ganha a menor oferta. */
export function novaReferencia(atual: number | null, ofertas: readonly (number | null)[]): number | null {
  const validas = ofertas.filter((v): v is number => v != null && v > 0);
  if (!validas.length) return atual;
  const menor = Math.min(...validas);
  return atual == null || menor < atual ? menor : atual;
}
export function estadoDaOferta(c: Pick<Convite, "estados" | "resposta" | "rascunho">, produtoId: string): Estado {
  if (c.estados[produtoId]) return c.estados[produtoId]!;
  if (c.resposta) return { situacao: "retornado", motivo: "indisponivel" };
  if (c.rascunho) return { situacao: "cotado", motivo: "" };
  return { situacao: "aguardando", motivo: "sem_resposta" };
}

/* ---------- Comprar e avaliar (servico.js) ---------- */
function compradosNaRodada(d: Dados, rodadaId: string) {
  const s = new Set<string>();
  for (const c of d.convites) if (c.rodadaId === rodadaId) for (const [p, e] of Object.entries(c.estados)) if (e.situacao === "comprado") s.add(p);
  return s;
}
const gastoNaRodada = (d: Dados, rodadaId: string) =>
  d.pedidos.filter((p) => p.rodadaId === rodadaId && p.status !== "cancelado").reduce((t, p) => t + p.itens.reduce((u, i) => u + i.custo * i.pedida, 0), 0);
function definirReferencia(d: Dados, produtoId: string, valor: number, a: Ajuda) {
  for (const p of d.precosBase) if (p["produtoId"] === produtoId && !p["ate"]) p["ate"] = a.hoje;
  d.precosBase.push({ id: a.novoId("pb"), produtoId, valor: +valor.toFixed(4), origem: "rodada", desde: a.hoje, ate: null });
}
/** Cria ou anexa o item ao pedido "Comprado" do fornecedor nesta cotação. Quem respondeu e não ganhou passa a "já comprado de outro". */
function comprar(d: Dados, rod: Rodada, convite: Convite, produtoId: string, custo: number, quantidade: number, modo: "automatica" | "excecao", a: Ajuda) {
  let ped = d.pedidos.find((p) => p.rodadaId === rod.id && p.fornecedorId === convite.fornecedorId && p.status === "confirmado");
  if (!ped) {
    ped = { id: a.novoId("ped"), numero: proximoNumero(d.pedidos), tipo: "rodada", origem: d.solicitacoes.find((s) => s.id === rod.solicitacaoId)?.origem || "agendamento", rodadaId: rod.id, fornecedorId: convite.fornecedorId, status: "confirmado", itens: [], eventos: [], criadoEm: a.agoraIso };
    ped.eventos.push({ em: a.agoraIso, status: "confirmado", quem: modo === "automatica" ? "Compra automática" : a.quem, obs: "Cotação nº " + rod.numero + "." });
    d.pedidos.push(ped);
  }
  const doPedido = rod.itens.find((i) => i.produtoId === produtoId);
  ped.itens.push({ id: a.novoId("pi"), produtoId, solicitada: doPedido?.quantidade ?? quantidade, pedida: quantidade, recebida: 0, devolvida: 0, pendente: quantidade, custo, modo, ...(doPedido?.compraEm ? { compraEm: doPedido.compraEm } : {}) });
  convite.estados[produtoId] = { situacao: "comprado", motivo: "", modo };
  for (const c of d.convites)
    if (c.rodadaId === rod.id && c.id !== convite.id && c.itens.includes(produtoId) && c.resposta && c.estados[produtoId]?.situacao !== "comprado") c.estados[produtoId] = { situacao: "retornado", motivo: "ja_comprado" };
}
function atualizarSolicitacao(d: Dados, rod: Rodada) {
  const sol = d.solicitacoes.find((s) => s.id === rod.solicitacaoId);
  if (!sol || sol.status === "encerrada" || sol.status === "cancelada") return;
  const n = compradosNaRodada(d, rod.id).size;
  if (n === rod.itens.length) sol.status = "comprada";
  else if (n) sol.status = "parcialmente_comprada";
}
/** Reavalia os itens de um convite com resposta enviada (a compra automática). */
function avaliarConvite(d: Dados, rod: Rodada, convite: Convite, a: Ajuda) {
  if (rod.status !== "aberta" || !convite.resposta) return;
  for (const produtoId of convite.itens) {
    if (convite.estados[produtoId]?.situacao === "comprado") continue;
    const resp = convite.resposta.itens[produtoId] ?? { indisponivel: true, motivo: "", valor: null, quantidade: null };
    const item = rod.itens.find((i) => i.produtoId === produtoId);
    if (!item) continue;
    const disponivel = resp.quantidade ?? item.quantidade;
    const r = avaliarItem({
      indisponivel: resp.indisponivel, custo: resp.valor, referencia: item.referencia, pedida: item.quantidade, disponivel, margemPct: rod.margemPct, teto: rod.teto,
      gastoComprometido: gastoNaRodada(d, rod.id), jaComprado: compradosNaRodada(d, rod.id).has(produtoId)
    });
    if (r.situacao === "comprado") comprar(d, rod, convite, produtoId, resp.valor!, disponivel, "automatica", a);
    else convite.estados[produtoId] = r;
  }
  const pendente = convite.itens.some((p) => {
    const e = convite.estados[p];
    return e?.situacao === "com_aumento" || (e?.situacao === "retornado" && e.motivo !== "indisponivel" && e.motivo !== "ja_comprado");
  });
  convite.status = pendente ? "aguardando_comprador" : "encerrado";
  atualizarSolicitacao(d, rod);
}
type Alvo = { d: Dados; c: Convite; rod: Rodada };
function alvo(doc: Doc | null, qual: (c: Convite) => boolean): Alvo | null {
  const d = copiar(doc);
  const c = d.convites.find(qual);
  const rod = c && d.rodadas.find((r) => r.id === c.rodadaId);
  return c && rod ? { d, c, rod } : null;
}
const NAO_ACHOU = "Cotação não encontrada; atualize a tela.";

/* ---------- Fechar a cotação ---------- */
function fechar(d: Dados, r: Rodada, motivo: "manual" | "prazo", a: Ajuda) {
  r.status = "fechada";
  r.motivoFechamento = motivo;
  r.fechadaEm = a.agoraIso;
  const convites = d.convites.filter((c) => c.rodadaId === r.id);
  for (const item of r.itens) {
    const ofertas = convites.map((c) => c.resposta?.itens[item.produtoId]).filter((x) => x && !x.indisponivel).map((x) => x!.valor);
    const atual = referenciaDoDocumento(d, item.produtoId);
    const nova = novaReferencia(atual, ofertas);
    if (nova != null && nova !== atual) definirReferencia(d, item.produtoId, nova, a);
  }
  for (const c of convites) if (c.status !== "revogado") c.status = "encerrado";
  atualizarSolicitacao(d, r);
  // Fechada, a solicitação é "comprada" ou "parcialmente comprada", inclusive sem nada comprado (S1).
  const sol = d.solicitacoes.find((s) => s.id === r.solicitacaoId);
  if (sol && sol.status !== "encerrada" && sol.status !== "cancelada") sol.status = r.itens.length && compradosNaRodada(d, r.id).size >= r.itens.length ? "comprada" : "parcialmente_comprada";
}
/** Encerrar a cotação: a referência só desce; produto sem referência ganha a menor oferta. */
export function encerrarRodada(doc: Doc | null, rodadaId: string, a: Ajuda): Resultado<null> {
  const d = copiar(doc);
  const r = d.rodadas.find((x) => x.id === rodadaId);
  if (!r || r.status !== "aberta") return erro("A cotação já está fechada.");
  fechar(d, r, "manual", a);
  return feito(d, null);
}
/** Fechamento por prazo. Devolve null quando não há nenhuma vencida. */
export function fecharVencidas(doc: Doc | null, a: Ajuda): { doc: Doc; fechadas: number } | null {
  if (!vencidas(doc, a.agoraMs)) return null;
  const d = copiar(doc);
  const alvos = d.rodadas.filter((r) => r.status === "aberta" && Date.parse(r.expiraEm) <= a.agoraMs);
  alvos.forEach((r) => fechar(d, r, "prazo", a));
  return { doc: d, fechadas: alvos.length };
}
export const vencidas = (doc: Doc | null, agoraMs: number) =>
  Array.isArray(doc?.["rodadas"]) && (doc["rodadas"] as Rodada[]).some((r) => r?.status === "aberta" && Date.parse(r.expiraEm) <= agoraMs);
/** Encerrar a solicitação sem comprar o que sobrou: só parcialmente comprada e com a cotação já fechada. */
export function encerrarSolicitacao(doc: Doc | null, solicitacaoId: string): Resultado<null> {
  const d = copiar(doc);
  const s = d.solicitacoes.find((x) => x.id === solicitacaoId);
  if (!s) return erro("Solicitação não encontrada.");
  if (d.rodadas.some((r) => r.solicitacaoId === s.id && r.status === "aberta") || s.status !== "parcialmente_comprada") return erro("Só é possível encerrar uma solicitação parcialmente comprada, com a cotação já fechada.");
  s.status = "encerrada";
  return feito(d, null);
}

/* ---------- Decisões do comprador ---------- */
/** Aceitar uma oferta: "só desta vez" ou reajustando a referência. Comprar é irreversível. */
export function aceitarOferta(doc: Doc | null, conviteId: string, produtoId: string, o: { valor: number; quantidade: number | null; reajustar: boolean }, a: Ajuda): Resultado<null> {
  const x = alvo(doc, (c) => c.id === conviteId);
  if (!x) return erro(NAO_ACHOU);
  const { d, c, rod } = x;
  if (!agora(rod, a.agoraMs)) return erro("A cotação está fechada.");
  const resp = c.resposta?.itens[produtoId];
  const item = rod.itens.find((i) => i.produtoId === produtoId);
  if (!resp || resp.indisponivel || !item) return erro("Item indisponível neste fornecedor.");
  if (resp.valor == null || !(resp.valor > 0)) return erro("Custo não calculado.");
  if (compradosNaRodada(d, rod.id).has(produtoId)) return erro("Este produto já foi comprado de outro fornecedor.");
  // O comprador confirma o que viu: se o fornecedor aceitou uma contraproposta enquanto isso, a oferta é outra.
  if (resp.valor !== o.valor || (resp.quantidade ?? null) !== o.quantidade) return erro("A oferta mudou enquanto você decidia. Confira o valor de novo.");
  comprar(d, rod, c, produtoId, resp.valor, resp.quantidade ?? item.quantidade, "excecao", a);
  if (o.reajustar) definirReferencia(d, produtoId, resp.valor, a);
  avaliarConvite(d, rod, c, a);
  return feito(d, null);
}
export function contrapropor(doc: Doc | null, conviteId: string, produtoId: string, valor: number, a: Ajuda): Resultado<null> {
  if (!(valor >= 0.01)) return erro("Informe um valor a partir de R$ 0,01.");
  if (Math.abs(Math.round(valor * 100) - valor * 100) > 1e-6) return erro("Use no máximo 2 casas decimais.");
  const x = alvo(doc, (c) => c.id === conviteId);
  if (!x) return erro(NAO_ACHOU);
  if (!agora(x.rod, a.agoraMs)) return erro("A cotação está fechada.");
  const resp = x.c.resposta?.itens[produtoId];
  if (!resp || !x.c.itens.includes(produtoId)) return erro("Este fornecedor ainda não respondeu este produto.");
  if (compradosNaRodada(x.d, x.rod.id).has(produtoId)) return erro("Este produto já foi comprado.");
  x.c.contrapropostas[produtoId] = { valor, status: "pendente", em: a.agoraIso };
  return feito(x.d, null);
}

/* ---------- Pedido urgente: um fornecedor, fora da agenda ---------- */
export const urgenteSchema = z.object({
  fornecedorId: z.string().trim().max(120),
  itens: z.array(z.object({ produtoId: z.string().trim().max(120), quantidade: z.number().min(0).max(1e9).nullable().default(null), compraEm: z.string().max(40).default("") })).max(200),
  observacao: z.string().trim().max(500).default(""),
  margemPct: z.number().int().min(0).max(100).default(10)
});
export type PedidoUrgente = z.infer<typeof urgenteSchema>;
export const MARGENS = [10, 20, 30, 40] as const;
export const PRAZO_URGENTE_HORAS = 24;
export function pedidoUrgente(doc: Doc | null, p: PedidoUrgente, produto: Buscar, responsavelId: string, a: Ajuda): Resultado<{ rodadaId: string; numero: number }> {
  const f = fornecedoresDoDocumento(doc).find((x) => x.id === p.fornecedorId);
  if (!f) return erro("Escolha o fornecedor.");
  if (!podeConvidar(f)) return erro("Fornecedor não pode receber cotação: " + motivoNaoConvidavel(f));
  const validos = p.itens.filter((i) => i.produtoId && Number(i.quantidade) > 0);
  if (!validos.length) return erro("Adicione ao menos um item com quantidade.");
  if (new Set(validos.map((i) => i.produtoId)).size !== validos.length) return erro("Há produto repetido na lista.");
  for (const i of validos) {
    const x = produto(i.produtoId) as (CadastroDoPedido & { ativo?: boolean; liberadoCompra?: boolean }) | undefined;
    if (!x || x.ativo === false || x.liberadoCompra === false) return erro("Produto não liberado para compra: " + (x?.descricao ?? "não encontrado") + ".");
  }
  const teto = pendenciasDeTeto(validos.map((i) => { const x = produto(i.produtoId)!; return { produtoId: i.produtoId, descricao: x.descricao, quantidade: Number(i.quantidade), saldo: x.saldo, estoqueMax: x.estoqueMax }; }));
  if (teto.length) return erro("Quantidade pedida passa do estoque máximo configurado. " + teto.join("; ") + ".");
  const d = copiar(doc);
  const itens = validos.map((i) => {
    const x = produto(i.produtoId)!;
    const ok = i.compraEm && i.compraEm !== x.unidade && formasDePedir(x).some((y) => y.unidade === i.compraEm);
    return { produtoId: i.produtoId, quantidade: Number(i.quantidade), ...(ok ? { compraEm: i.compraEm } : {}) };
  });
  const sol: Solicitacao = { id: a.novoId("sol"), origem: "rapida", grupoId: String(produto(itens[0]!.produtoId)!["grupoId"] ?? ""), status: "em_cotacao", itens, observacao: p.observacao, criadaEm: a.agoraIso, responsavelId };
  const rod = {
    id: a.novoId("rod"), numero: proximoNumero(d.rodadas), solicitacaoId: sol.id, status: "aberta", criadaEm: a.agoraIso, expiraEm: new Date(a.agoraMs + PRAZO_URGENTE_HORAS * 3600000).toISOString(),
    prazoHoras: PRAZO_URGENTE_HORAS, margemPct: p.margemPct, teto: null, recebimentoInicio: "", recebimentoFim: "",
    itens: itens.map((i) => ({ ...i, referencia: referenciaDoDocumento(d, i.produtoId) }))
  };
  d.solicitacoes.push(sol);
  d.rodadas.push(rod);
  d.convites.push({ id: a.novoId("cv"), rodadaId: rod.id, fornecedorId: f.id, token: a.novoToken(), status: "aberto", whatsapp: "enviado", itens: itens.map((i) => i.produtoId), resposta: null, rascunho: null, estados: {}, contrapropostas: {}, criadoEm: a.agoraIso } as Convite);
  return feito(d, { rodadaId: rod.id, numero: rod.numero });
}

/* ---------- O link do fornecedor ---------- */
/** O formato do token criado no servidor (18 bytes ao acaso). Os antigos, gerados no aparelho, não abrem a página pública. */
export const TOKEN_FORTE = /^tk-[A-Za-z0-9_-]{24}$/;
/** O link continua mostrando o pedido comprado até 30 dias depois do prazo da cotação. */
export const DIAS_DO_LINK = 30;
export type LinkDaCotacao = { token: string; conviteId: string; rodadaId: string; expiraEm: string };
/** Os links das cotações abertas; token antigo (fraco) é trocado por um forte na cópia do documento. trocou = precisa gravar. */
export function linksDasAbertas(doc: Doc | null, a: Pick<Ajuda, "novoToken">): { doc: Doc; trocou: boolean; links: LinkDaCotacao[] } {
  const d = copiar(doc);
  let trocou = false;
  const links: LinkDaCotacao[] = [];
  for (const c of d.convites) {
    const r = d.rodadas.find((x) => x.id === c.rodadaId);
    if (!r || r.status !== "aberta" || !Number.isFinite(Date.parse(r.expiraEm))) continue;
    if (!TOKEN_FORTE.test(c.token)) {
      c.token = a.novoToken();
      trocou = true;
    }
    links.push({ token: c.token, conviteId: c.id, rodadaId: r.id, expiraEm: new Date(Date.parse(r.expiraEm) + DIAS_DO_LINK * 86400000).toISOString() });
  }
  return { doc: d, trocou, links };
}

/* ---------- O que o fornecedor manda pela página dele ---------- */
const itemResposta = z.object({ indisponivel: z.boolean().default(false), motivo: z.enum(["", "sem_estoque", "nao_trabalha"]).default(""), valor: z.number().min(0).max(1e7).nullable().default(null), quantidade: z.number().min(0).max(1e9).nullable().default(null) });
export const respostaSchema = z.object({
  enviar: z.boolean(),
  itens: z.record(z.string().max(120), itemResposta).refine((x) => Object.keys(x).length <= 500, "Itens demais"),
  frete: z.string().trim().max(40).default(""),
  entrega: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).default(""),
  pagamento: z.string().trim().max(120).default(""),
  observacao: z.string().trim().max(500).default("")
});
export type RespostaDoFornecedor = z.infer<typeof respostaSchema>;
export const separacaoSchema = z.object({ quantidades: z.record(z.string().max(120), z.number().min(0).max(1e9)) });
export const vendoSchema = z.object({ produtoIds: z.array(z.string().max(120)).max(500) });
const LINK = "Link inválido.";
const ENCERRADA = "Esta cotação já foi encerrada.";
/** Qual convite: pelo token do link (o fornecedor, sem login) ou pelo id (quem compra, com login, registra por ele). */
export type ChaveDoConvite = string | { conviteId: string };
const daChave = (k: ChaveDoConvite) => (c: Convite) => (typeof k === "string" ? c.token === k : c.id === k.conviteId);

/** Salva a resposta. enviar = false é rascunho ("Cotado" na matriz); enviada, passa pela compra automática. */
export function responder(doc: Doc | null, chave: ChaveDoConvite, r: RespostaDoFornecedor, produto: Buscar, a: Ajuda): Resultado<null> {
  const x = alvo(doc, daChave(chave));
  if (!x) return erro(LINK);
  const { d, c, rod } = x;
  if (!agora(rod, a.agoraMs) || c.status === "revogado") return erro(ENCERRADA);
  if (c.resposta) return erro("A resposta já foi enviada.");
  if (r.enviar)
    for (const p of c.itens) {
      const i = r.itens[p];
      if (!i?.indisponivel && !(Number(i?.valor) > 0)) return erro("Informe o valor unitário de " + (produto(p)?.descricao ?? "produto") + " ou marque que não tem.");
    }
  const itens = Object.fromEntries(c.itens.map((p) => { const i = r.itens[p]; return [p, { indisponivel: Boolean(i?.indisponivel), motivo: i?.motivo ?? "", valor: i?.valor ?? null, quantidade: i?.quantidade ?? null }]; }));
  const limpa: Resposta = { itens, frete: r.frete, entrega: r.entrega, pagamento: r.pagamento, observacao: r.observacao };
  if (!r.enviar) c.rascunho = limpa;
  else {
    c.resposta = { ...limpa, enviadaEm: a.agoraIso };
    c.rascunho = null;
    avaliarConvite(d, rod, c, a);
  }
  return feito(d, null);
}
/** O valor proposto vira a resposta e passa pela MESMA regra da compra automática; fora dela, volta para o comprador decidir. */
export function aceitarContraproposta(doc: Doc | null, chave: ChaveDoConvite, produtoId: string, valor: number, a: Ajuda): Resultado<{ comprado: boolean }> {
  const x = alvo(doc, daChave(chave));
  if (!x) return erro(LINK);
  const { d, c, rod } = x;
  const cp = c.contrapropostas[produtoId];
  if (!cp || cp.status !== "pendente" || !c.resposta) return erro("Não há contraproposta pendente.");
  if (cp.valor !== valor) return erro("A contraproposta mudou. Confira o valor de novo.");
  if (!agora(rod, a.agoraMs) || c.status === "revogado") return erro(ENCERRADA);
  if (compradosNaRodada(d, rod.id).has(produtoId)) return erro("Este produto já foi comprado de outro fornecedor.");
  cp.status = "aceita";
  c.resposta.itens[produtoId] = { ...(c.resposta.itens[produtoId] ?? { motivo: "", quantidade: null }), indisponivel: false, valor: cp.valor };
  avaliarConvite(d, rod, c, a);
  return feito(d, { comprado: c.estados[produtoId]?.situacao === "comprado" });
}
const pedidosDoConvite = (d: Dados, c: Convite) => d.pedidos.filter((p) => p.rodadaId === c.rodadaId && p.fornecedorId === c.fornecedorId && p.status !== "cancelado");
/** O fornecedor ajusta a quantidade de cada item comprado ao que tem, dentro da margem, enquanto nada foi recebido. */
export function registrarSeparacao(doc: Doc | null, chave: ChaveDoConvite, quantidades: Record<string, number>, produto: Buscar, a: Ajuda): Resultado<{ mudou: boolean }> {
  const x = alvo(doc, daChave(chave));
  if (!x) return erro(LINK);
  const pedidos = pedidosDoConvite(x.d, x.c);
  if (!pedidos.length) return erro("Nenhum pedido seu nesta cotação.");
  if (pedidos.some((p) => p.status !== "confirmado")) return erro("Este pedido já começou a ser recebido ou foi cancelado.");
  let mudou = false;
  for (const p of pedidos) {
    const textos: string[] = [];
    for (const i of p.itens) {
      if (!Object.hasOwn(quantidades, i.id)) continue;
      const q = quantidades[i.id]!;
      const base = i.solicitada ?? i.pedida;
      const nome = produto(i.produtoId)?.descricao ?? "Produto";
      if (!quantidadeDentroDaMargem(base, q, x.rod.margemPct)) {
        const { minimo, maximo } = limitesDaMargem(base, x.rod.margemPct);
        return erro(nome + ": a quantidade precisa ficar entre " + numeroBr(minimo) + " e " + numeroBr(maximo) + ".");
      }
      if (q === i.pedida) continue;
      textos.push(nome + ": " + numeroBr(i.pedida) + " → " + numeroBr(q));
      i.pedida = q;
      i.pendente = q;
    }
    if (!textos.length) continue;
    mudou = true;
    p.eventos.push({ em: a.agoraIso, status: "confirmado", quem: a.quem, obs: "Fornecedor ajustou ao estoque dele: " + textos.join("; ") });
  }
  return feito(x.d, { mudou });
}
/** O fornecedor marca o que vende: o vínculo nasce aprovado; vínculo que já existe (até rejeitado) não é tocado. */
export function marcarProdutosQueVende(doc: Doc | null, chave: ChaveDoConvite, ids: readonly string[], compraveis: ReadonlySet<string>, a: Ajuda): Resultado<{ vinculados: number }> {
  const x = alvo(doc, daChave(chave));
  if (!x) return erro(LINK);
  if (!ids.length) return erro("Marque ao menos um produto.");
  let vinculados = 0;
  for (const produtoId of new Set(ids)) {
    if (!compraveis.has(produtoId) || x.d.catalogo.some((v) => v["fornecedorId"] === x.c.fornecedorId && v["produtoId"] === produtoId)) continue;
    x.d.catalogo.push({ id: a.novoId("v"), fornecedorId: x.c.fornecedorId, produtoId, origem: "fornecedor", status: "aprovado", precoOfertado: null, criadoEm: a.agoraIso, observacao: "Marcado pelo fornecedor na página da cotação" });
    vinculados++;
  }
  return feito(x.d, { vinculados });
}

/* ---------- As respostas para as telas ---------- */
export type OfertaNaTela = {
  conviteId: string; produtoId: string; rodadaId: string; fornecedor: string; estado: Estado; aberta: boolean; pedimos: string; referencia: number | null;
  resposta: { indisponivel: boolean; motivo: string; valor: number | null; quantidade: number | null; disponivel: number } | null;
  preenchendo: boolean; contraproposta: number | null;
};
export type ProdutoEmCotacao = { id: string; descricao: string; contagem: Contagem; decidir: boolean };
export type RodadaNaTela = { id: string; numero: number; status: string; expiraEm: string; solicitacaoId: string; total: number; comprados: number; podeLevarPendentes: boolean; pendentes: { produtoId: string; descricao: string; pedimos: string; quantidade: number; compraEm: string; motivo: string }[]; convites: ConviteEnviado[] };
export type ProdutoUrgente = { id: string; descricao: string; unidade: string; saldo: number; estoqueMin: number | null; estoqueMax: number | null; formas: FormaDePedir[]; formaPadrao: string };
export type CotacaoResposta = { produtos: ProdutoEmCotacao[]; ofertas: OfertaNaTela[]; rodadas: RodadaNaTela[]; fornecedores: { id: string; nome: string; motivo: string }[]; compraveis: ProdutoUrgente[]; podeDecidir: boolean; linkExterno: boolean };
const PRIORIDADE = ["custo_nao_calculado", "acima_da_base", "sem_referencia", "barrado_pelo_teto", "fora_da_margem", "indisponivel", "sem_resposta"];
/** A oferta espera o comprador (e não a do próprio fornecedor nem a já resolvida). */
export const esperaDecisao = (e: Estado) => e.situacao === "com_aumento" || (e.situacao === "retornado" && ["fora_da_margem", "barrado_pelo_teto"].includes(e.motivo));

export function cotacaoDoDocumento(doc: Doc | null, produto: Buscar): Pick<CotacaoResposta, "produtos" | "ofertas" | "rodadas"> {
  const d = copiar(doc);
  const fornecedores = new Map(fornecedoresDoDocumento(d).map((f) => [f.id, f.nome]));
  const nome = (id: string) => produto(id)?.descricao ?? "Produto não encontrado";
  const pedimos = (i: ItemRodada) => textoNaForma(produto(i.produtoId), i.quantidade, i.compraEm ?? "");
  const ofertas: OfertaNaTela[] = [];
  const contagem = new Map<string, Contagem>();
  for (const c of d.convites) {
    const rod = d.rodadas.find((r) => r.id === c.rodadaId && r.status === "aberta");
    if (!rod) continue;
    for (const produtoId of c.itens) {
      const item = rod.itens.find((i) => i.produtoId === produtoId);
      if (!item) continue;
      const estado = estadoDaOferta(c, produtoId);
      const r = c.resposta?.itens[produtoId];
      const cp = c.contrapropostas[produtoId];
      ofertas.push({
        conviteId: c.id, produtoId, rodadaId: rod.id, fornecedor: fornecedores.get(c.fornecedorId) ?? "Fornecedor não encontrado", estado, aberta: true, pedimos: pedimos(item), referencia: item.referencia,
        resposta: r ? { ...r, disponivel: r.quantidade ?? item.quantidade } : null, preenchendo: Boolean(c.rascunho && !c.resposta), contraproposta: cp?.status === "pendente" ? cp.valor : null
      });
      const n = contagem.get(produtoId) ?? { enviado: 0, cotado: 0, retornado: 0, com_aumento: 0, comprado: 0 };
      n.enviado++;
      if (estado.situacao !== "aguardando") n[estado.situacao]++;
      contagem.set(produtoId, n);
    }
  }
  const rodadas = [...d.rodadas].sort((a, b) => b.numero - a.numero).slice(0, 12).map((r): RodadaNaTela => {
    const comprados = compradosNaRodada(d, r.id);
    const convites = d.convites.filter((c) => c.rodadaId === r.id);
    const pendentes = r.itens.filter((i) => !comprados.has(i.produtoId));
    return {
      id: r.id, numero: r.numero, status: r.status, expiraEm: r.expiraEm, solicitacaoId: r.solicitacaoId, total: r.itens.length, comprados: comprados.size,
      // Com a cotação aberta o fornecedor ainda pode vender estes itens: levar os pendentes agora poderia comprar duas vezes.
      podeLevarPendentes: r.status === "fechada" && pendentes.length > 0 && d.solicitacoes.find((s) => s.id === r.solicitacaoId)?.status === "parcialmente_comprada",
      pendentes: pendentes.map((i) => {
        const es = convites.filter((c) => c.itens.includes(i.produtoId)).map((c) => estadoDaOferta(c, i.produtoId).motivo);
        return { produtoId: i.produtoId, descricao: nome(i.produtoId), pedimos: pedimos(i), quantidade: i.quantidade, compraEm: i.compraEm ?? "", motivo: PRIORIDADE.find((m) => es.includes(m)) ?? "sem_resposta" };
      }),
      convites: convitesDaRodada(d, r.id)
    };
  });
  return {
    produtos: [...contagem].map(([id, n]) => ({ id, descricao: nome(id), contagem: n, decidir: n.com_aumento > 0 && !n.comprado })).sort((a, b) => a.descricao.localeCompare(b.descricao, "pt-BR")),
    ofertas,
    rodadas
  };
}

/** A página do fornecedor: só o que é dele. Nunca leva dado de outro fornecedor, contato nem preço de ninguém. */
export type PaginaDoFornecedor = {
  empresa: string; numero: number; fornecedor: string; aberta: boolean; expiraEm: string; recebimento: string; margemPct: number; enviadaEm: string;
  itens: { produtoId: string; descricao: string; pedimos: string; quantidade: number; referencia: number | null; minimo: number; maximo: number; resposta: RespostaItem | null; situacao: string; tom: "positivo" | "atencao" | "neutro" }[];
  condicoes: { frete: string; entrega: string; pagamento: string; observacao: string };
  contrapropostas: { produtoId: string; descricao: string; valor: number }[];
  pedido: { situacao: "confirmado" | "recebido_parcial" | "recebido"; itens: { id: string; descricao: string; base: number; quantidade: number; custo: number; minimo: number; maximo: number }[] } | null;
  vende: { produtoId: string; descricao: string; jaVende: boolean; recusado: boolean }[];
};
export function paginaDoFornecedor(doc: Doc | null, chave: ChaveDoConvite, produto: Buscar, compraveis: readonly { id: string; descricao: string }[], empresa: string, agoraMs: number): PaginaDoFornecedor | null {
  const x = alvo(doc, daChave(chave));
  if (!x) return null;
  const { d, c, rod } = x;
  const base = c.resposta ?? c.rascunho;
  const nome = (id: string) => produto(id)?.descricao ?? "Produto";
  const texto = (e: Estado): [string, "positivo" | "atencao" | "neutro"] =>
    e.situacao === "comprado" ? ["Comprado: pode entregar", "positivo"] : e.situacao === "com_aumento" ? ["Aguardando o comprador", "atencao"]
      : e.motivo === "ja_comprado" ? ["Já comprado de outro fornecedor", "neutro"]
        : e.motivo && e.motivo !== "indisponivel" ? ["Não comprado: " + (MOTIVOS[e.motivo] ?? "").toLowerCase(), "neutro"] : ["Não comprado", "neutro"];
  const pedidos = pedidosDoConvite(d, c);
  return {
    empresa, numero: rod.numero, fornecedor: fornecedoresDoDocumento(d).find((f) => f.id === c.fornecedorId)?.nome ?? "", aberta: agora(rod, agoraMs) && c.status !== "revogado", expiraEm: rod.expiraEm,
    recebimento: rod.recebimentoInicio ? "das " + rod.recebimentoInicio + " às " + rod.recebimentoFim : "", margemPct: rod.margemPct, enviadaEm: c.resposta?.enviadaEm ?? "",
    itens: c.itens.flatMap((id) => {
      const i = rod.itens.find((y) => y.produtoId === id);
      if (!i) return [];
      const [situacao, tom] = c.resposta ? texto(estadoDaOferta(c, id)) : (["", "neutro"] as const);
      return [{ produtoId: id, descricao: nome(id), pedimos: textoNaForma(produto(id), i.quantidade, i.compraEm ?? ""), quantidade: i.quantidade, referencia: i.referencia, ...limitesDaMargem(i.quantidade, rod.margemPct), resposta: base?.itens[id] ?? null, situacao, tom }];
    }),
    condicoes: { frete: base?.frete ?? "", entrega: base?.entrega ?? "", pagamento: base?.pagamento ?? "", observacao: base?.observacao ?? "" },
    contrapropostas: Object.entries(c.contrapropostas).filter(([, cp]) => cp.status === "pendente").map(([id, cp]) => ({ produtoId: id, descricao: nome(id), valor: cp.valor })),
    pedido: pedidos.length
      ? {
          situacao: pedidos.every((p) => p.status === "confirmado") ? "confirmado" : pedidos.some((p) => p.status === "recebido_parcial" || p.status === "confirmado") ? "recebido_parcial" : "recebido",
          itens: pedidos.flatMap((p) => p.itens).map((i) => { const b = i.solicitada ?? i.pedida; return { id: i.id, descricao: nome(i.produtoId), base: b, quantidade: i.pedida, custo: i.custo, ...limitesDaMargem(b, rod.margemPct) }; })
        }
      : null,
    vende: compraveis.map((p) => {
      const v = d.catalogo.find((y) => y["fornecedorId"] === c.fornecedorId && y["produtoId"] === p.id);
      return { produtoId: p.id, descricao: p.descricao, jaVende: v?.["status"] === "aprovado" || v?.["status"] === "pendente", recusado: v?.["status"] === "rejeitado" };
    }).sort((a, b) => a.descricao.localeCompare(b.descricao, "pt-BR"))
  };
}
