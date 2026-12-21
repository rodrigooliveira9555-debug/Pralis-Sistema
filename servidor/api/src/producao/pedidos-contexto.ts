import { and, eq, inArray } from "drizzle-orm";
import { produtos } from "@cicluz/db/schema";
import { FichaTecnica as FT, PatrimonioDominio, regrasComPadrao, type PedidoPlanejamento, type PerfilSessao } from "@cicluz/shared";
import { banco } from "../banco/conexao.ts";
import { resumo as resumoDasRegras } from "../fichas/fichas.service.ts";
import { documento } from "../fichas/producao-produto.repository.ts";
import { listar as listarCascata } from "../estoque-cascata/estoque-cascata.service.ts";
import { resumo as resumoPatrimonio } from "../patrimonio/patrimonio.service.ts";
import { agoraDaLoja } from "./agendas.service.ts";
import { obterFichasTecnicas } from "./fichas-tecnicas.service.ts";
import { listarLocais, listarRegras } from "./locais.repository.ts";
import { lerTudo } from "./pedidos.repository.ts";

// P-97, entrega 6, parte 4: o que o planejamento do pedido precisa saber (servidor/shared/src/producao/pedido-planejamento.ts), montado
// das tabelas e do documento do Compras. É o mesmo que o site antigo juntava no aparelho (S.regra, S.config, S.fichaPadrao, S.produto…).
type Contexto = PedidoPlanejamento.Contexto;

/** As unidades da empresa (Configurações › Empresa), do documento do Compras, como o site e as telas novas (componentes/unidades.ts). */
function empresasDoCompras(compras: unknown): Contexto["empresas"] {
  const c = compras as { empresas?: unknown; empresa?: { nomeFantasia?: string; razaoSocial?: string } } | null;
  if (Array.isArray(c?.empresas))
    return (c.empresas as { id?: unknown; nomeFantasia?: string; razaoSocial?: string; vinculo?: string }[])
      .filter((e) => e.id != null && e.id !== "")
      .map((e) => ({ id: String(e.id), nome: e.nomeFantasia || e.razaoSocial || "Empresa", vinculo: e.vinculo ?? "" }));
  return c?.empresa ? [{ id: "emp-matriz", nome: c.empresa.nomeFantasia || c.empresa.razaoSocial || "Matriz", vinculo: "matriz" }] : [];
}
/** O saldo de cada produto: o estado da loja guardado no documento do Compras (produtos[].saldo, pelo id). */
function saldosDoCompras(compras: unknown): Map<string, number> {
  const lista = (compras as { produtos?: unknown } | null)?.produtos;
  return new Map((Array.isArray(lista) ? (lista as { id?: unknown; saldo?: unknown }[]) : []).filter((p) => p.id != null).map((p) => [String(p.id), Number(p.saldo) || 0]));
}

let contador = 0;
export async function montarContexto(perfil: PerfilSessao, instante = new Date()): Promise<Contexto> {
  const empresaId = perfil.empresa.id;
  const [regras, fichas, patrimonio, cascata, locais, vinculos, dados, compras] = await Promise.all([
    resumoDasRegras(perfil),
    obterFichasTecnicas(perfil),
    resumoPatrimonio(perfil),
    listarCascata(perfil),
    listarLocais(empresaId),
    listarRegras(empresaId),
    lerTudo(empresaId),
    documento(empresaId, "cicluz-compras-v1")
  ]);
  const ids = [...new Set(regras.map((r) => r.produtoId))];
  const linhas = ids.length
    ? await banco
        .select({ id: produtos.id, nome: produtos.nome, descricao: produtos.descricao, dados: produtos.dados })
        .from(produtos)
        .where(and(eq(produtos.empresaId, empresaId), inArray(produtos.id, ids)))
    : [];
  const saldos = saldosDoCompras(compras);
  const marcaDe = FT.marcaDaLinha(fichas.marcas ?? {});
  const passos = await nomesDosPassos(empresaId, fichas, patrimonio);
  const agora = agoraDaLoja(instante);
  return {
    hoje: agora.data,
    agoraIso: instante.toISOString(),
    horaDaLoja: Number(agora.hora.slice(0, 2)),
    regras,
    produtos: linhas.map((p) => {
      const d = (p.dados ?? {}) as { unidade?: string; estoqueMin?: number | string | null; estoqueMax?: number | string | null };
      return { id: p.id, nome: p.descricao || p.nome, unidade: d.unidade ?? null, saldo: saldos.get(p.id) ?? 0, estoqueMin: d.estoqueMin ?? null, estoqueMax: d.estoqueMax ?? null };
    }),
    empresas: empresasDoCompras(compras),
    locais: locais.map((l) => ({ id: l.id, nome: l.nome, empresaId: l.unidadeId, modelo: l.modelo, atende: l.atende, ativo: l.ativo })),
    regrasVinculo: regrasComPadrao(Object.fromEntries(vinculos.map((v) => [v.vinculo, v.tratamento ?? ""]))),
    fichas: fichas.fichas.map((f) => FT.fichaParaMotor(f, { cargosLigados: fichas.cargosPorProduto?.[f.produtoId] ?? [], marcaDe, passos })) as unknown as Contexto["fichas"],
    bens: patrimonio.bens.map((b) => PatrimonioDominio.bemDaApi(b)) as unknown as Contexto["bens"],
    processos: patrimonio.tiposProcesso as unknown as Contexto["processos"],
    cascatas: cascata.produtos,
    pedidos: dados.pedidos,
    ordens: dados.ordens,
    novoId: (prefixo) => `${prefixo}-${Date.now().toString(36)}-${(++contador).toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  };
}

/**
 * Demanda de 21/12, entrega 5: os nomes do passo a passo de cada sub-etapa (o motor grava o texto na ordem e o Mapa mostra a quem executa):
 * os bens do Patrimônio, os produtos (embalagem e limpeza), as linhas da estrutura (pelo nome comum; sem ele, o produto) e os processos.
 */
async function nomesDosPassos(
  empresaId: string,
  fichas: Awaited<ReturnType<typeof obterFichasTecnicas>>,
  patrimonio: Awaited<ReturnType<typeof resumoPatrimonio>>
): Promise<NonNullable<NonNullable<Parameters<typeof FT.fichaParaMotor>[1]>["passos"]>> {
  const bens = new Map(patrimonio.bens.map((b) => [b.id, b.nome]));
  const processos = new Map(patrimonio.tiposProcesso.map((p) => [p.id, p.nome]));
  const ingredientes = new Map((fichas.ingredientes ?? []).map((i) => [i.id, i.nome]));
  const linhas = new Map(fichas.fichas.flatMap((f) => f.estrutura).map((x) => [x.id, x]));
  const ids = [
    ...new Set([
      ...[...linhas.values()].map((x) => x.produtoId),
      ...fichas.fichas.flatMap((f) => f.etapas.flatMap((e) => e.subetapas.flatMap((s) => s.itens.map((i) => i.produtoId ?? "")))).filter(Boolean)
    ])
  ];
  const nomes = ids.length
    ? new Map(
        (await banco.select({ id: produtos.id, nome: produtos.nome, descricao: produtos.descricao }).from(produtos).where(and(eq(produtos.empresaId, empresaId), inArray(produtos.id, ids)))).map((p) => [
          p.id,
          p.descricao || p.nome
        ])
      )
    : new Map<string, string>();
  return {
    nomeDoProcesso: (id) => processos.get(id) ?? PatrimonioDominio.nomeDoProcesso(id, patrimonio.tiposProcesso),
    nomes: {
      bem: (id) => bens.get(id) ?? "bem",
      produto: (id) => nomes.get(id) ?? "produto",
      linha: (id) => {
        const x = linhas.get(id);
        return x ? ((x.ingredienteId ? ingredientes.get(x.ingredienteId) : null) ?? nomes.get(x.produtoId) ?? "ingrediente") : "ingrediente";
      }
    }
  };
}
