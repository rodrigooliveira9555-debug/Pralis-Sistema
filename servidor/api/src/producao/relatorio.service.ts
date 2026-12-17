import { and, eq, inArray } from "drizzle-orm";
import { produtos } from "@cicluz/db/schema";
import { PERMISSAO_VER_PEDIDOS_PRODUCAO, RelatorioProducao as R, type OrdemProducao, type PedidoProducao, type PerfilSessao } from "@cicluz/shared";
import { exigirPermissao } from "../auth/permissoes.ts";
import { banco } from "../banco/conexao.ts";
import { ErroDominio } from "../erros.ts";
import { resumo as resumoDasRegras } from "../fichas/fichas.service.ts";
import { documento } from "../fichas/producao-produto.repository.ts";
import { resumo as resumoPatrimonio } from "../patrimonio/patrimonio.service.ts";
import { agoraDaLoja } from "./agendas.service.ts";
import { calculadoraDeCustos } from "./fichas-tecnicas.service.ts";
import { lerTudo } from "./pedidos.repository.ts";
import { trazerDoDocumento } from "./pedidos.service.ts";

// P-97, entrega 7 (17/12/2026): os relatórios da produção (MER - Produção, tela React /novo/relatorio-producao). Por produto, por dia, por
// profissional e as estimativas, com as regras de servidor/shared/src/producao/relatorio-producao.ts. Os custos (a conta da Ficha Técnica
// na quantidade de cada ordem) só aparecem para quem vê os parâmetros de custo; para os outros o relatório vem sem os valores.
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const somarDias = (dia: string, n: number) => {
  const d = new Date(dia + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export async function relatorioProducao(perfil: PerfilSessao, filtro: { de?: string | undefined; ate?: string | undefined }) {
  exigirPermissao(perfil, PERMISSAO_VER_PEDIDOS_PRODUCAO, "Você não tem acesso aos relatórios da produção.");
  const empresaId = perfil.empresa.id;
  const hoje = agoraDaLoja(new Date()).data;
  const ate = filtro.ate && ISO.test(filtro.ate) ? filtro.ate : hoje;
  const de = filtro.de && ISO.test(filtro.de) ? filtro.de : somarDias(ate, -29);
  if (de > ate) throw new ErroDominio("O início do período não pode ser depois do fim.", 400, "PERIODO_INVALIDO");
  if (somarDias(de, 366) < ate) throw new ErroDominio("O período vai até um ano.", 400, "PERIODO_INVALIDO");
  await trazerDoDocumento(empresaId);
  const [dados, regras, compras, patrimonio] = await Promise.all([lerTudo(empresaId), resumoDasRegras(perfil), documento(empresaId, "cicluz-compras-v1"), resumoPatrimonio(perfil)]);
  // O nome de cada processo (a etapa da ordem guarda o id do processo do catálogo).
  const processos = Object.fromEntries(patrimonio.tiposProcesso.map((p) => [p.id, p.nome]));
  // Custo: a conta da ficha, para quem vê os parâmetros de custo (quem não vê recebe o relatório sem os valores).
  let custoDe: R.CustoDaOrdem = () => null;
  let comCusto = false;
  try {
    const calcular = await calculadoraDeCustos(perfil);
    custoDe = (o: OrdemProducao) => (o.fichaId ? calcular(o.fichaId, o.quantidade) : null);
    comCusto = true;
  } catch (e) {
    if (!(e instanceof ErroDominio && e.status === 403)) throw e;
  }
  const pedidos = dados.pedidos as PedidoProducao[];
  const ordens = dados.ordens as OrdemProducao[];
  const vendas = new Map(
    ((compras as { produtos?: { id?: unknown; vendas3m?: unknown }[] } | null)?.produtos ?? []).filter((p) => p && p.id != null).map((p) => [String(p.id), Number(p.vendas3m) || 0])
  );
  const porProduto = R.porProduto(pedidos, ordens, de, ate, [...new Set(regras.map((r) => r.produtoId))], (id) => vendas.get(id) ?? 0);
  const porDia = R.porDia(ordens, de, ate, custoDe);
  const porProfissional = R.porProfissional(ordens, de, ate, custoDe);
  const estimativas = R.estimativas(ordens, hoje, custoDe);
  // Os nomes de todos os produtos que aparecem (os da produção e os ingredientes das estimativas).
  const ids = [
    ...new Set([
      ...porProduto.map((l) => l.produtoId),
      ...porDia.flatMap((l) => l.produtos.map((p) => p.produtoId)),
      ...porProfissional.flatMap((l) => l.etapas.map((e) => e.produtoId)),
      ...estimativas.flatMap((l) => l.ingredientes.map((i) => i.produtoId))
    ])
  ];
  const linhas = ids.length
    ? await banco
        .select({ id: produtos.id, nome: produtos.nome, descricao: produtos.descricao, dados: produtos.dados })
        .from(produtos)
        .where(and(eq(produtos.empresaId, empresaId), inArray(produtos.id, ids)))
    : [];
  const nomes = Object.fromEntries(linhas.map((l) => [l.id, { nome: l.descricao || l.nome, unidade: String(((l.dados ?? {}) as { unidade?: string }).unidade ?? "").toLowerCase() || "un" }]));
  return { de, ate, hoje, comCusto, nomes, processos, porProduto, porDia, porProfissional, estimativas };
}
export type RelatorioProducaoResposta = Awaited<ReturnType<typeof relatorioProducao>>;
