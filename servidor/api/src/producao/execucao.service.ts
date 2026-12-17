import { and, eq, inArray } from "drizzle-orm";
import { produtos } from "@cicluz/db/schema";
import {
  ExecucaoOrdem as X,
  PERMISSAO_LANCAR_PEDIDOS_PRODUCAO,
  type LotePedidosProducao,
  type OrdemProducao,
  type PedidoProducao,
  type PerfilSessao
} from "@cicluz/shared";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import { concluirPorVinculo } from "../agenda/rotina.service.ts";
import { exigirPermissao } from "../auth/permissoes.ts";
import { banco } from "../banco/conexao.ts";
import { ErroDominio } from "../erros.ts";
import { entrar as entrarNaCascata } from "../estoque-cascata/estoque-cascata.service.ts";
import { resumo as resumoDasRegras } from "../fichas/fichas.service.ts";
import { gravarNoCompras, novoIdMovimento } from "./compras-documento.ts";
import { lerTudo } from "./pedidos.repository.ts";
import { aplicarLote, trazerDoDocumento } from "./pedidos.service.ts";

// P-97, entrega 8 (17/12/2026): a execução das ordens no servidor (o Mapa de Produção). Iniciar, concluir e desfazer a etapa, com quem fez;
// a ordem que fica pronta baixa os ingredientes e dá entrada do produzido no estoque do Compras NA MESMA transação da ordem e do pedido
// (antes, o aparelho gravava em dois passos). Regras: servidor/shared/src/producao/execucao-ordem.ts (as do site antigo).
const TELA_MAPA = "#/saidas-mercadorias/lancamentos-producao/producao-mapa";
const exigirLancar = (perfil: PerfilSessao) => exigirPermissao(perfil, PERMISSAO_LANCAR_PEDIDOS_PRODUCAO, "Você não pode lançar pedido nem ordem de produção.");
type ComVersao<T> = T & { versao?: number };

/** O que as regras precisam: as regras da Ficha e os produtos (unidade e conteúdo, para converter a quantidade da ficha). */
async function contexto(perfil: PerfilSessao, ids: string[]): Promise<X.Contexto> {
  const empresaId = perfil.empresa.id;
  const [regras, linhas] = await Promise.all([
    resumoDasRegras(perfil),
    ids.length
      ? banco
          .select({ id: produtos.id, nome: produtos.nome, descricao: produtos.descricao, dados: produtos.dados })
          .from(produtos)
          .where(and(eq(produtos.empresaId, empresaId), inArray(produtos.id, ids)))
      : Promise.resolve([])
  ]);
  const porId = new Map(linhas.map((l) => [l.id, l]));
  return {
    agoraIso: new Date().toISOString(),
    regras,
    produto: (id) => {
      const l = porId.get(id);
      if (!l) return null;
      const d = (l.dados ?? {}) as Record<string, unknown>;
      return {
        nome: l.descricao || l.nome,
        unidade: typeof d["unidade"] === "string" ? d["unidade"] : "",
        quantidadeIndividual: d["quantidadeIndividual"] == null ? null : Number(d["quantidadeIndividual"]),
        unidadeIndividual: typeof d["unidadeIndividual"] === "string" ? d["unidadeIndividual"] : null,
        transformacao: (d["transformacao"] as X.ProdutoDoEstoque["transformacao"]) ?? null
      };
    }
  };
}
const semVersao = <T extends object>(x: T): T => Object.fromEntries(Object.entries(x).filter(([k]) => k !== "versao")) as T;

export async function marcarEtapa(perfil: PerfilSessao, ordemId: string, numero: number, e: { acao: X.AcaoEtapa; responsavelId?: string | undefined }) {
  exigirLancar(perfil);
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  const dados = await lerTudo(empresaId);
  const ordens = dados.ordens as ComVersao<OrdemProducao>[];
  const pedidos = dados.pedidos as ComVersao<PedidoProducao>[];
  const o = ordens.find((x) => x.id === ordemId);
  if (!o) throw new ErroDominio("Ordem não encontrada.", 404, "ORDEM_NAO_ENCONTRADA");
  const pedido = o.pedidoId ? (pedidos.find((p) => p.id === o.pedidoId) ?? null) : null;
  const ingredientes = o.etapas.flatMap((x) => ((x.ingredientes ?? []) as { produtoId?: string }[]).map((i) => i.produtoId).filter((id): id is string => Boolean(id)));
  const c = await contexto(perfil, [...new Set([o.produtoId, ...ingredientes])]);
  const r = X.marcarEtapa(
    c,
    semVersao(o),
    pedido ? semVersao(pedido) : null,
    pedido ? ordens.filter((x) => x.pedidoId === pedido.id).map(semVersao) : [],
    numero,
    e.acao,
    e.responsavelId || perfil.usuarioId
  );
  if ("erro" in r) throw new ErroDominio(r.erro, 400, "ETAPA_INVALIDA");
  const lote: LotePedidosProducao = {
    agendas: [],
    ocorrencias: [],
    ordens: [{ registro: r.ordem, versao: o.versao ?? null }],
    pedidos: r.pedidoMudou && r.pedido && pedido ? [{ registro: r.pedido, versao: pedido.versao ?? null }] : []
  };
  const lancamento = r.lancamento;
  await aplicarLote(
    empresaId,
    perfil.usuarioId,
    lote,
    lancamento?.movimentos.length ? (tx) => gravarNoCompras(tx, perfil, (doc) => X.lancarNoCompras(doc, r.ordem, lancamento.movimentos, c.agoraIso, novoIdMovimento)) : undefined
  );
  if (e.acao === "concluir") await acaoFeita(perfil, "producao:concluir-etapa", 1, new Date(), TELA_MAPA).catch(() => undefined);
  // A produção do pedido foi toda lançada: a tarefa "Lançar a produção" da Agenda é concluída (P-46 item 1).
  if (r.pedido && r.pedido.status === "pronto" && pedido?.status !== "pronto") await concluirPorVinculo(perfil, "producao:lancar:" + r.pedido.id).catch(() => undefined);
  if (lancamento?.cascata) await entradasDaCascata(perfil).catch(() => undefined);
  return { ordem: { id: r.ordem.id, numero: r.ordem.numero, pronta: Boolean(r.ordem.estoqueLancado), pendencias: r.ordem.pendenciasEstoque ?? [] }, pedidoStatus: r.pedido?.status ?? null };
}

/**
 * Bloco D: a reposição pronta da base com cascata entra no nível 1 (a mesma ordem não entra duas vezes). O que falhar (sem conexão com o
 * banco, servidor ocupado) fica para a próxima vez; só a recusa da regra (ex.: a cascata foi tirada) é definitiva e fica na ordem.
 */
export async function entradasDaCascata(perfil: PerfilSessao) {
  const dados = await lerTudo(perfil.empresa.id);
  for (const o of (dados.ordens as ComVersao<OrdemProducao>[]).filter((x) => x.cascataPendente && !x.entradaCascataEm && x.status !== "cancelada")) {
    let recusou = "";
    try {
      await entrarNaCascata(perfil, { produtoId: o.produtoId, quantidade: o.quantidade, origemId: o.id });
    } catch (e) {
      if (!(e instanceof ErroDominio && e.code === "ESTOQUE_CASCATA_INVALIDO")) return;
      recusou = e.message || "recusada";
    }
    const registro = { ...semVersao(o), entradaCascataEm: new Date().toISOString(), ...(recusou ? { entradaCascataRecusada: recusou } : {}) };
    await aplicarLote(perfil.empresa.id, perfil.usuarioId, { agendas: [], ocorrencias: [], pedidos: [], ordens: [{ registro, versao: o.versao ?? null }] }).catch(() => undefined);
  }
}
