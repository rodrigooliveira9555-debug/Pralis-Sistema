import type { RegraDoResumo } from "../ficha.ts";
import { movimentarDocumento, type MovimentoDoEstoque } from "./estoque-compras.ts";
import type { OrdemProducao, PedidoProducao } from "./pedidos.ts";
import * as D from "./producao-dominio.ts";

// P-97, entrega 8 (17/12/2026): a execução da ordem no Mapa de Produção, no servidor. Iniciar, concluir e desfazer a etapa (com quem fez,
// P-97 pergunta 9) e, quando a ordem fica pronta, a baixa no estoque do Compras: o consumo dos ingredientes da ficha e a entrada do que foi
// produzido (o produto com estoque). As regras são as do site antigo (dist/producao/servico.js › marcarEtapa e lancarEstoque); agora o
// pedido, a ordem e o estoque gravam numa transação só (antes, dois passos no aparelho).

export type AcaoEtapa = "iniciar" | "concluir" | "desfazer";
export type ProdutoDoEstoque = {
  nome: string;
  unidade?: string;
  quantidadeIndividual?: number | null;
  unidadeIndividual?: string | null;
  transformacao?: { quantidade?: number; unidade?: string } | null;
};
export type Contexto = {
  agoraIso: string;
  regras: RegraDoResumo[];
  produto: (produtoId: string) => ProdutoDoEstoque | null;
};
/** O que a ordem pronta põe no estoque do Compras; `cascata`: a reposição da base entra também no nível 1 (estoque em cascata). */
export type Lancamento = { movimentos: MovimentoDoEstoque[]; pendencias: string[]; cascata: boolean };
type Erro = { erro: string };
const erro = (m: string): Erro => ({ erro: m });
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const regra = (c: Contexto, produtoId: string) => c.regras.find((r) => r.produtoId === produtoId) ?? null;

/**
 * A ordem mexe no estoque? A de pedido segue o modelo gravado no item (o da unidade, P-71 F4); a de reposição e a de massa base, o que a
 * Ficha diz (o base sempre com estoque); pedido antigo (sem o campo), a Ficha.
 */
export function ordemComEstoque(c: Contexto, o: OrdemProducao, pedido: PedidoProducao | null): boolean {
  const item = pedido && o.origem !== "massa_base" ? pedido.itens.find((i) => i.produtoId === o.produtoId) : null;
  if (item && typeof item.comEstoque === "boolean") return item.comEstoque;
  return D.comEstoqueDaRegra(regra(c, o.produtoId));
}

/** Ordem pronta: baixa os ingredientes da ficha (consumo da produção) e, se o produto trabalha com estoque, põe a produção no saldo. */
export function lancamentoDaOrdem(c: Contexto, o: OrdemProducao, pedido: PedidoProducao | null): Lancamento {
  const movimentos: MovimentoDoEstoque[] = [];
  const pendencias: string[] = [];
  for (const e of o.etapas) {
    for (const x of (e.ingredientes ?? []) as { produtoId?: string; quantidade?: number; unidade?: string }[]) {
      if (!x.produtoId) continue;
      const prod = c.produto(x.produtoId);
      const q = D.converter(Number(x.quantidade) || 0, String(x.unidade ?? ""), prod);
      if (q == null) {
        pendencias.push((prod ? prod.nome : "Ingrediente") + ": sem conversão de " + String(x.unidade ?? "") + " para " + (prod?.unidade || "?"));
        continue;
      }
      if (q > 0) movimentos.push({ produtoId: x.produtoId, quantidade: -q, tipo: "consumo_producao" });
    }
  }
  if (ordemComEstoque(c, o, pedido) && c.produto(o.produtoId)) movimentos.push({ produtoId: o.produtoId, quantidade: o.quantidade, tipo: "entrada_producao" });
  // Bloco D: a reposição da base (só existe com cascata) entra no nível 1; a massa feita para um pedido é daquele pedido.
  const cascata = o.origem === "reposicao" && regra(c, o.produtoId)?.papel === "base";
  return { movimentos, pendencias, cascata };
}

/**
 * Iniciar, concluir ou desfazer a etapa. Quem fez: quem iniciou (ou quem concluiu, se ninguém iniciou). Desfazer não vale com a ordem já
 * lançada no estoque nem com o pedido fora da produção. Quando todas as ordens do pedido ficam prontas, o pedido fica pronto para abastecer.
 * A ordem que fica pronta agora volta com o lançamento (o que o estoque do Compras recebe).
 */
export function marcarEtapa(
  c: Contexto,
  o0: OrdemProducao,
  pedido0: PedidoProducao | null,
  ordensDoPedido: OrdemProducao[],
  numero: number,
  acao: AcaoEtapa,
  responsavelId: string | null
): Erro | { ordem: OrdemProducao; pedido: PedidoProducao | null; pedidoMudou: boolean; lancamento: Lancamento | null } {
  if (o0.status === "cancelada") return erro("Esta ordem foi cancelada.");
  const o = clone(o0);
  const e = o.etapas.find((x) => x.numero === numero);
  if (!e) return erro("Etapa não encontrada.");
  if (acao === "iniciar") {
    if (e.inicio) return erro("Esta etapa já foi marcada.");
    e.inicio = c.agoraIso;
    e.responsavelId = responsavelId || null;
  } else if (acao === "concluir") {
    if (e.fim) return erro("Esta etapa já foi marcada.");
    if (!e.inicio) e.inicio = c.agoraIso;
    e.fim = c.agoraIso;
    if (responsavelId && !e.responsavelId) e.responsavelId = responsavelId;
  } else {
    if (o.estoqueLancado) return erro("Esta ordem já foi concluída e lançada no estoque: não dá para desfazer.");
    if (pedido0 && pedido0.status !== "enviado") return erro("O pedido já saiu da produção: não dá para desfazer.");
    e.inicio = null;
    e.fim = null;
    e.responsavelId = null;
  }
  // A ordem ficou pronta agora: o lançamento no estoque e a marca na ordem.
  let lancamento: Lancamento | null = null;
  if (!o.estoqueLancado && D.situacaoOrdem(o) === "pronta") {
    lancamento = lancamentoDaOrdem(c, o, pedido0);
    o.estoqueLancado = c.agoraIso;
    o.pendenciasEstoque = lancamento.pendencias;
    if (lancamento.cascata) o.cascataPendente = true;
  }
  // O pedido: pronto quando todas as ordens ativas dele estão prontas; o item guarda o que entrou no estoque.
  let pedido = pedido0 ? clone(pedido0) : null;
  let pedidoMudou = false;
  if (pedido && lancamento && o.origem !== "massa_base") {
    const item = pedido.itens.find((i) => i.produtoId === o.produtoId);
    if (item && ordemComEstoque(c, o, pedido0)) {
      item.entrouEstoque = D.arred((item.entrouEstoque ?? 0) + o.quantidade);
      pedidoMudou = true;
    }
  }
  if (pedido && pedido.status === "enviado") {
    const ativas = ordensDoPedido.map((x) => (x.id === o.id ? o : x)).filter((x) => x.status !== "cancelada");
    if (ativas.length && ativas.every((x) => D.situacaoOrdem(x) === "pronta")) {
      pedido.status = "pronto";
      pedido.eventos = [...(pedido.eventos ?? []), { tipo: "pronto", em: c.agoraIso }];
      pedidoMudou = true;
    }
  }
  if (!pedidoMudou) pedido = pedido0;
  return { ordem: o, pedido, pedidoMudou, lancamento };
}

/** Os movimentos da ordem no documento do Compras: a ordem que já tem movimento não lança de novo. */
export function lancarNoCompras(doc: Record<string, unknown>, o: { id: string; numero: number }, movimentos: MovimentoDoEstoque[], agoraIso: string, novoId: (prefixo: string) => string) {
  return movimentarDocumento(doc, movimentos, {
    marca: { ordemProducaoId: o.id, ordemNumero: o.numero },
    jaFeito: (feitos) => feitos.some((x) => x["ordemProducaoId"] === o.id),
    agoraIso,
    novoId
  });
}
