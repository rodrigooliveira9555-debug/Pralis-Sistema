import * as D from "./producao-dominio.ts";

// O estoque da loja no documento do Compras (cicluz-compras-v1 › produtos[].saldo e movimentos[]), mexido pelo servidor (P-97, entrega 6
// parte 5 e entrega 8): o mesmo formato de movimento que o site gravava. Fonte única para o Abastecimento (saída e sobra) e para a ordem
// pronta (consumo dos ingredientes e entrada do produzido).

export type MovimentoDoEstoque = { produtoId: string; quantidade: number; tipo: string };
export type MovimentoDoc = { tipo?: unknown; produtoId?: unknown } & Record<string, unknown>;
type ProdutoDoc = { id?: unknown; saldo?: unknown } & Record<string, unknown>;

/**
 * Põe os movimentos no documento: o saldo muda e o movimento fica registrado, com a marca da origem (o pedido ou a ordem). O movimento que
 * `jaFeito` diz que já entrou não entra de novo. Produto que ainda não tem estado no documento ganha a linha (só o estado da loja, como o
 * site grava no modo servidor). Devolve o documento novo (o de entrada não muda) e quantos movimentos entraram.
 */
export function movimentarDocumento(
  doc: Record<string, unknown>,
  movimentos: MovimentoDoEstoque[],
  o: { marca: Record<string, unknown>; jaFeito: (feitos: MovimentoDoc[], m: MovimentoDoEstoque) => boolean; agoraIso: string; novoId: (prefixo: string) => string }
): { doc: Record<string, unknown>; entraram: number } {
  const produtos = (Array.isArray(doc["produtos"]) ? [...(doc["produtos"] as ProdutoDoc[])] : []) as ProdutoDoc[];
  const feitos = (Array.isArray(doc["movimentos"]) ? (doc["movimentos"] as MovimentoDoc[]) : []) as MovimentoDoc[];
  const lista = [...feitos];
  let entraram = 0;
  for (const m of movimentos) {
    if (o.jaFeito(feitos, m)) continue;
    let k = produtos.findIndex((x) => String(x.id) === m.produtoId);
    if (k < 0) {
      produtos.push({ id: m.produtoId, saldo: 0, vendas3m: 0, compras3m: 0, lucro3m: 0 });
      k = produtos.length - 1;
    }
    const antes = Number(produtos[k]!.saldo) || 0;
    const depois = D.arred(antes + m.quantidade, 4);
    produtos[k] = { ...produtos[k]!, saldo: depois };
    lista.push({
      id: o.novoId("mov"),
      em: o.agoraIso,
      produtoId: m.produtoId,
      tipo: m.tipo,
      entrada: D.arred(m.quantidade, 4),
      saldoAnterior: antes,
      saldoPosterior: depois,
      conferente: "Produção",
      ...o.marca
    });
    entraram++;
  }
  return { doc: entraram ? { ...doc, produtos, movimentos: lista } : doc, entraram };
}
