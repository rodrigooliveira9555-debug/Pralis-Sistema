import type { RegraDoResumo } from "../ficha.ts";
import type { ItemPedidoProducao, PedidoProducao } from "./pedidos.ts";
import * as D from "./producao-dominio.ts";

// P-97, entrega 6, parte 5 (16/12/2026): o Abastecimento (a saída da produção para a loja, a conferência na loja e o fechamento com sobra
// e descarte), numa fonte só. As regras são as do site antigo (dist/producao/servico.js › abastecer, conferirNaLoja, fecharFolha), agora
// rodando no servidor, que grava o pedido e o movimento de estoque do Compras juntos (tudo ou nada).

export type Conferencia = "nenhuma" | "1" | "2";
export type Contexto = {
  agoraIso: string;
  regras: RegraDoResumo[];
  /** A curva A: os 20% que mais vendem nos últimos 3 meses (a bolinha "Mais vende" do Compras), até o S2 ter as vendas. */
  curvaA: ReadonlySet<string>;
  nome: (produtoId: string) => string;
};
/** O que o estoque do Compras ganha (+) ou perde (−) por produto, com o tipo do movimento. */
export type Movimento = { produtoId: string; quantidade: number; tipo: "saida_abastecimento" | "sobra_retorno" };
type Erro = { erro: string };
type Resultado = { pedido: PedidoProducao; movimentos: Movimento[] };
const erro = (m: string): Erro => ({ erro: m });

const regra = (c: Contexto, produtoId: string) => c.regras.find((r) => r.produtoId === produtoId) ?? null;

/** A conferência do pedido: a mais forte dos itens (a gravada no item, pelo modelo da unidade; pedido antigo, a do produto). */
export function conferenciaDoPedido(c: Contexto, p: PedidoProducao): Conferencia {
  return p.itens.reduce<Conferencia>((m, i) => {
    const x = (i.conferencia || regra(c, i.produtoId)?.producao?.conferencia || "nenhuma") as Conferencia;
    return x === "2" || m === "2" ? "2" : x === "1" || m === "1" ? "1" : "nenhuma";
  }, "nenhuma");
}
export const nomeDaConferencia = (x: Conferencia) => D.nomeDe(D.CONFERENCIAS, x);
/** "Conferir só a curva" (decisão do Zé, 05/11): os itens da curva A; senão, todos. */
export const itensAConferir = (c: Contexto, p: PedidoProducao): ItemPedidoProducao[] =>
  p.conferirSo === "curva" ? p.itens.filter((i) => c.curvaA.has(i.produtoId)) : p.itens;
/** O item mexe no estoque? O gravado no item (P-71 F4); pedido antigo (sem o campo), o que a Ficha diz. */
export const comEstoqueDoItem = (c: Contexto, i: ItemPedidoProducao) =>
  typeof i.comEstoque === "boolean" ? i.comEstoque : D.comEstoqueDaRegra(regra(c, i.produtoId));

const clone = (p: PedidoProducao): PedidoProducao => JSON.parse(JSON.stringify(p)) as PedidoProducao;
const comEvento = (p: PedidoProducao, ev: Record<string, unknown>) => {
  p.eventos = [...(p.eventos ?? []), ev];
};

/** Saída da produção: quanto foi de fato (real). Com conferência, alguém confere (todos ou só a curva A). */
export function abastecer(
  c: Contexto,
  p0: PedidoProducao,
  reais: Record<string, number | null | undefined>,
  conferenteId: string | null | undefined,
  conferirSo: "todos" | "curva" = "todos"
): Resultado | Erro {
  if (p0.status !== "pronto") return erro("O pedido ainda não está pronto.");
  const conf = conferenciaDoPedido(c, p0);
  if (conf !== "nenhuma" && !conferenteId) return erro("Este pedido tem conferência: escolha quem conferiu.");
  for (const i of p0.itens) {
    const v = reais[i.produtoId];
    if (!(typeof v === "number" && v >= 0)) return erro("Informe quanto foi de " + c.nome(i.produtoId) + " (pode ser 0).");
  }
  const p = clone(p0);
  p.itens.forEach((i) => {
    i.real = reais[i.produtoId] as number;
  });
  p.conferenteId = conferenteId || null;
  p.conferirSo = conf !== "nenhuma" && conferirSo === "curva" ? "curva" : "todos";
  p.abastecidoEm = c.agoraIso;
  // 2 etapas: a loja confere a chegada; se nada estiver na curva A, não há o que conferir.
  const naLoja = conf === "2" && itensAConferir(c, p).length > 0;
  if (conf === "2" && !naLoja) p.itens.forEach((i) => (i.recebido = i.real));
  p.status = naLoja ? "conferencia_loja" : "abastecido";
  comEvento(p, { tipo: "abastecido", em: c.agoraIso, por: conferenteId || null });
  // Produto com estoque: o que foi para a loja sai do saldo do Compras.
  const movimentos = p.itens
    .filter((i) => comEstoqueDoItem(c, i) && (i.real ?? 0) > 0)
    .map((i): Movimento => ({ produtoId: i.produtoId, quantidade: -(i.real as number), tipo: "saida_abastecimento" }));
  return { pedido: p, movimentos };
}

/** Conferência em 2 etapas: outra pessoa confere na loja o que chegou. */
export function conferirNaLoja(c: Contexto, p0: PedidoProducao, recebidos: Record<string, number | null | undefined>, conferenteId: string | null | undefined): Resultado | Erro {
  if (p0.status !== "conferencia_loja") return erro("Este pedido não espera conferência na loja.");
  if (!conferenteId) return erro("Escolha quem conferiu na loja.");
  if (conferenteId === p0.conferenteId) return erro("A conferência na loja deve ser feita por outra pessoa, não por quem conferiu a saída.");
  const conferir = new Set(itensAConferir(c, p0).map((i) => i.produtoId));
  for (const i of p0.itens) {
    const v = recebidos[i.produtoId];
    if (conferir.has(i.produtoId) && !(typeof v === "number" && v >= 0)) return erro("Informe quanto chegou de " + c.nome(i.produtoId) + ".");
  }
  const p = clone(p0);
  // Fora da curva (quando a conferência é só da curva A): chegou o que saiu.
  p.itens.forEach((i) => {
    i.recebido = conferir.has(i.produtoId) ? (recebidos[i.produtoId] as number) : (i.real ?? null);
  });
  p.conferenteLojaId = conferenteId;
  p.status = "abastecido";
  comEvento(p, { tipo: "conferido_loja", em: c.agoraIso, por: conferenteId });
  return { pedido: p, movimentos: [] };
}

const num = (v: unknown): number | null => (v === "" || v == null || Number.isNaN(Number(v)) ? null : Number(v));
/** Fechamento da janela: sobra e descarte. A sobra de produto com estoque volta para o saldo; o descarte só fica registrado (Zé, 05/11). */
export function fecharFolha(c: Contexto, p0: PedidoProducao, valores: Record<string, { sobra?: number | null; descarte?: number | null } | undefined>): Resultado | Erro {
  if (p0.status !== "abastecido") return erro("Só dá para fechar pedido abastecido.");
  if (p0.fechadoEm) return erro("Este pedido já foi fechado.");
  const itens = p0.itens.map((i) => ({ nome: c.nome(i.produtoId), real: i.recebido ?? i.real ?? null, sobra: num(valores[i.produtoId]?.sobra), descarte: num(valores[i.produtoId]?.descarte) }));
  const msg = D.validarFechamento(itens);
  if (msg) return erro(msg);
  const p = clone(p0);
  p.itens.forEach((i, k) => {
    i.sobra = itens[k]!.sobra ?? 0;
    i.descarte = itens[k]!.descarte ?? 0;
  });
  p.fechadoEm = c.agoraIso;
  const movimentos = p.itens
    .filter((i) => (i.sobra ?? 0) > 0 && comEstoqueDoItem(c, i))
    .map((i): Movimento => ({ produtoId: i.produtoId, quantidade: i.sobra as number, tipo: "sobra_retorno" }));
  return { pedido: p, movimentos };
}

/* ---------- O estoque no documento do Compras (cicluz-compras-v1 › produtos[].saldo e movimentos[]) ---------- */
type ProdutoDoc = { id?: unknown; saldo?: unknown } & Record<string, unknown>;
type MovimentoDoc = { tipo?: unknown; producaoPedidoId?: unknown; produtoId?: unknown } & Record<string, unknown>;
/**
 * Põe os movimentos no documento do Compras, como o site fazia (o mesmo formato de movimento): o saldo muda e o movimento fica registrado.
 * O mesmo pedido, produto e tipo não entra duas vezes. Produto que ainda não tem estado no documento ganha a linha (só o estado da loja,
 * como o site grava no modo servidor). Devolve o documento novo e quantos movimentos entraram.
 */
export function movimentarCompras(
  doc: Record<string, unknown>,
  movimentos: Movimento[],
  origem: { pedidoId: string; numero: number; agoraIso: string; novoId: (prefixo: string) => string }
): { doc: Record<string, unknown>; entraram: number } {
  const produtos = (Array.isArray(doc["produtos"]) ? [...(doc["produtos"] as ProdutoDoc[])] : []) as ProdutoDoc[];
  const lista = (Array.isArray(doc["movimentos"]) ? [...(doc["movimentos"] as MovimentoDoc[])] : []) as MovimentoDoc[];
  let entraram = 0;
  for (const m of movimentos) {
    if (lista.some((x) => x.tipo === m.tipo && x.producaoPedidoId === origem.pedidoId && x.produtoId === m.produtoId)) continue;
    let k = produtos.findIndex((x) => String(x.id) === m.produtoId);
    if (k < 0) {
      produtos.push({ id: m.produtoId, saldo: 0, vendas3m: 0, compras3m: 0, lucro3m: 0 });
      k = produtos.length - 1;
    }
    const antes = Number(produtos[k]!.saldo) || 0;
    const depois = D.arred(antes + m.quantidade, 4);
    produtos[k] = { ...produtos[k]!, saldo: depois };
    lista.push({
      id: origem.novoId("mov"),
      em: origem.agoraIso,
      produtoId: m.produtoId,
      tipo: m.tipo,
      entrada: D.arred(m.quantidade, 4),
      saldoAnterior: antes,
      saldoPosterior: depois,
      conferente: "Produção",
      producaoPedidoId: origem.pedidoId,
      producaoPedidoNumero: origem.numero
    });
    entraram++;
  }
  return { doc: entraram ? { ...doc, produtos, movimentos: lista } : doc, entraram };
}
