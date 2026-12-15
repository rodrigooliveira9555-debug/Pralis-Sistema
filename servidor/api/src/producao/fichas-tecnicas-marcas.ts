import { FichaTecnica as FT, Taco, type FichaTecnicaDados } from "@cicluz/shared";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { documento } from "../fichas/producao-produto.repository.ts";
import type { ProdutoParaFicha } from "./fichas-tecnicas.repository.ts";
import { listarIngredientes } from "./ingredientes.repository.ts";
import { itensTbcaEmUso, tabelaEmUso } from "./ingredientes.service.ts";
import { lerParametros } from "./parametros-custo.repository.ts";

// P-97, entrega 1 (Zé, 15/12/2026): a marca de cada nome comum (ingrediente) pela compra recente mais barata. As compras recebidas vêm do
// documento do Compras (cicluz-compras-v1: pedidos e movimentos de recebimento); a regra é a do shared (FichaTecnica.escolherMarca).
type Executor = typeof banco | TransacaoBanco;

export async function marcasDaEmpresa(
  empresaId: string,
  fichas: readonly Pick<FichaTecnicaDados, "estrutura">[],
  produtos: ReadonlyMap<string, ProdutoParaFicha>,
  executor: Executor = banco,
  hoje: Date = new Date()
) {
  const [ingredientes, docCompras, parametros, tabela, itensTbca] = await Promise.all([
    listarIngredientes(empresaId, executor),
    documento(empresaId, "cicluz-compras-v1", executor),
    lerParametros(empresaId),
    tabelaEmUso(empresaId),
    itensTbcaEmUso(empresaId, executor)
  ]);
  const compras = FT.comprasRecebidasDoDocumento(docCompras);
  const usados = new Set(fichas.flatMap((f) => f.estrutura.map((x) => x.ingredienteId).filter((x): x is string => Boolean(x))));
  const itensTaco = Taco.itensDe(tabela);
  const marcas: Record<string, FT.MarcaEscolhida> = {};
  for (const i of ingredientes) {
    if (!i.ativo && !usados.has(i.id)) continue;
    marcas[i.id] = FT.escolherMarca({
      ingredienteId: i.id,
      marcas: i.produtoIds,
      referencia: i.produtoPrincipalId,
      produto: (id) => produtos.get(id),
      compras,
      hoje,
      janelaDias: parametros?.janelaCompraDias ?? null
    });
  }
  // O custo que vale para a marca escolhida pela compra (a conta da ficha lê custoUnitario do produto).
  const custoDaCompra = new Map(
    Object.values(marcas)
      .filter((m) => m.produtoId && m.custoUnitario != null && (m.origem === "compra_recente" || m.origem === "compra_antiga"))
      .map((m) => [m.produtoId!, m.custoUnitario!])
  );
  const produto = (id: string): ProdutoParaFicha | undefined => {
    const p = produtos.get(id);
    const c = custoDaCompra.get(id);
    return p && c != null ? { ...p, custoUnitario: c } : p;
  };
  return {
    marcas,
    marcaDe: FT.marcaDaLinha(marcas),
    produto,
    // O nome comum é o da TACO (Taco.nomeComum); a lista vai para a tela montar a estrutura.
    ingredientes: ingredientes.map((i) => ({ id: i.id, nome: Taco.nomeComum(i, itensTaco, itensTbca), ativo: i.ativo, produtoIds: i.produtoIds, tacoCodigo: i.tacoCodigo, tbcaCodigo: i.tbcaCodigo ?? null }))
  };
}
