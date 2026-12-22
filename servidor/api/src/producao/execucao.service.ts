import { and, eq, inArray } from "drizzle-orm";
import { produtos } from "@cicluz/db/schema";
import {
  ExecucaoOrdem as X,
  FichaTecnica as FT,
  PatrimonioDominio,
  PERMISSAO_LANCAR_PEDIDOS_PRODUCAO,
  PERMISSAO_VER_PEDIDOS_PRODUCAO,
  ProducaoDominio as D,
  QuemExecuta,
  type LotePedidosProducao,
  type OrdemProducao,
  type PedidoProducao,
  type PerfilSessao
} from "@cicluz/shared";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import { concluirPorVinculo } from "../agenda/rotina.service.ts";
import { exigirPermissao, tem } from "../auth/permissoes.ts";
import { banco } from "../banco/conexao.ts";
import { ErroDominio } from "../erros.ts";
import { entrar as entrarNaCascata } from "../estoque-cascata/estoque-cascata.service.ts";
import { resumo as resumoDasRegras } from "../fichas/fichas.service.ts";
import { nomesDeLocais } from "../fichas/producao-produto.repository.ts";
import { resumo as resumoPatrimonio } from "../patrimonio/patrimonio.service.ts";
import { agoraDaLoja } from "./agendas.service.ts";
import { listarEquipe } from "./locais.repository.ts";
import { gravarNoCompras, novoIdMovimento } from "./compras-documento.ts";
import { lerTudo } from "./pedidos.repository.ts";
import { aplicarLote, obterPedidosProducao, trazerDoDocumento } from "./pedidos.service.ts";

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

/**
 * A ordem pronta que ainda não foi lançada no estoque (o aparelho marcou a última etapa e não chegou a baixar): o servidor lança agora,
 * uma vez (a mesma ordem não lança duas vezes no Compras). Era o "lancarEstoque" que o site rodava ao abrir o Mapa.
 */
async function lancarPendentes(perfil: PerfilSessao, ordens: ComVersao<OrdemProducao>[], pedidos: ComVersao<PedidoProducao>[]) {
  const pendentes = ordens.filter((o) => o.status !== "cancelada" && !o.estoqueLancado && D.situacaoOrdem(o) === "pronta");
  for (const o of pendentes) {
    const pedido = o.pedidoId ? (pedidos.find((p) => p.id === o.pedidoId) ?? null) : null;
    const ids = [o.produtoId, ...o.etapas.flatMap((x) => ((x.ingredientes ?? []) as { produtoId?: string }[]).map((i) => i.produtoId).filter((id): id is string => Boolean(id)))];
    const c = await contexto(perfil, [...new Set(ids)]);
    const lancamento = X.lancamentoDaOrdem(c, semVersao(o), pedido ? semVersao(pedido) : null);
    const registro = { ...semVersao(o), estoqueLancado: c.agoraIso, pendenciasEstoque: lancamento.pendencias, ...(lancamento.cascata ? { cascataPendente: true } : {}) };
    await aplicarLote(
      perfil.empresa.id,
      perfil.usuarioId,
      { agendas: [], ocorrencias: [], pedidos: [], ordens: [{ registro, versao: o.versao ?? null }] },
      lancamento.movimentos.length ? (tx) => gravarNoCompras(tx, perfil, (doc) => X.lancarNoCompras(doc, o, lancamento.movimentos, c.agoraIso, novoIdMovimento)) : undefined
    ).catch((e: unknown) => console.warn("Mapa: a ordem " + o.numero + " fica para lançar depois", e instanceof Error ? e.message : e));
  }
  return pendentes.length;
}

/* ---------- O painel da tela MER - Mapa de Produção (React) ---------- */
const ISO = /^\d{4}-\d{2}-\d{2}$/;
type Recurso = { patrimonioId?: string; lotes?: number; nivel?: string; cargosAptos?: { cargoNome?: string }[]; cargoNome?: string; cargoKey?: string; tempo?: number; passo?: string };
const nomeNivel = (n: unknown) => (n ? ((QuemExecuta.NOMES_NIVEL_PROFISSIONAL as Record<string, string>)[String(n)] ?? "") : "");
/** Quem faz a etapa (Bloco E2): o nível mínimo e os cargos que podem fazer; sem nenhum, avisa. A ordem antiga mostra o cargo dela. */
function quemFaz(recursos: Recurso[]): string[] {
  return [
    ...new Set(
      recursos
        .map((r) =>
          Array.isArray(r.cargosAptos)
            ? r.cargosAptos.length
              ? [nomeNivel(r.nivel), r.cargosAptos.map((c) => c.cargoNome).join(", ")].filter(Boolean).join(": ")
              : "nenhum cargo do setor pode fazer" + (r.nivel ? " (" + nomeNivel(r.nivel).toLowerCase() + ")" : "")
            : [r.cargoNome ?? "", nomeNivel(r.nivel)].filter(Boolean).join(" · ")
        )
        .filter(Boolean)
    )
  ];
}

/**
 * Tudo o que o Mapa mostra no dia, já com os nomes: as etapas das ordens (com quem faz, os bens, o setor, os ingredientes e quem fez), o
 * cronograma estimado e o resumo. Lê como a tela de Pedidos (gera o que nasce sozinho) e lança no estoque a ordem pronta que ficou sem baixa.
 */
export async function mapaDoDia(perfil: PerfilSessao, diaPedido?: string) {
  exigirPermissao(perfil, PERMISSAO_VER_PEDIDOS_PRODUCAO, "Você não tem acesso ao Mapa de Produção.");
  const empresaId = perfil.empresa.id;
  const podeLancar = PERMISSAO_LANCAR_PEDIDOS_PRODUCAO.some((k) => tem(perfil, k));
  await obterPedidosProducao(perfil);
  if (podeLancar) {
    const antes = await lerTudo(empresaId);
    await lancarPendentes(perfil, antes.ordens as ComVersao<OrdemProducao>[], antes.pedidos as ComVersao<PedidoProducao>[]);
    await entradasDaCascata(perfil).catch(() => undefined);
  }
  const agora = agoraDaLoja(new Date());
  const dia = diaPedido && ISO.test(diaPedido) ? diaPedido : agora.data;
  const [dados, patrimonio, locais, equipeLinhas] = await Promise.all([lerTudo(empresaId), resumoPatrimonio(perfil), nomesDeLocais(empresaId), listarEquipe(empresaId)]);
  const ordens = (dados.ordens as OrdemProducao[]).filter((o) => o.dataEntrega === dia && o.status !== "cancelada");
  const ids = [...new Set(ordens.flatMap((o) => [o.produtoId, ...o.etapas.flatMap((e) => ((e.ingredientes ?? []) as { produtoId?: string }[]).map((i) => i.produtoId ?? ""))]).filter(Boolean))];
  const c = await contexto(perfil, ids);
  const nome = (id: string) => c.produto(id)?.nome ?? "Produto não encontrado";
  const unidade = (id: string) => (c.produto(id)?.unidade || "un").toLowerCase();
  const bens = new Map(patrimonio.bens.map((b) => [b.id, b.nome]));
  const nomeBem = (id: string) => bens.get(id) ?? "Bem não encontrado";
  const processos = patrimonio.tiposProcesso;
  const nomeProcesso = (id: string) => PatrimonioDominio.nomeDoProcesso(id, processos);
  const tarefas = ordens.flatMap((o) =>
    o.etapas.map((e, k) => {
      const recursos = (e.recursos ?? []) as Recurso[];
      const ultima = k === o.etapas.length - 1;
      return {
        ordemId: o.id,
        ordemNumero: o.numero,
        origem: o.origem,
        aprovadoPor: o.aprovadoPor ?? null,
        produto: nome(o.produtoId),
        quantidadeTexto: D.arred(o.quantidade).toLocaleString("pt-BR") + " " + unidade(o.produtoId),
        janela: o.janelaDe + "–" + o.janelaAte,
        janelaDe: o.janelaDe,
        processo: e.processo ?? "",
        processoNome: e.processo ? nomeProcesso(e.processo) : "",
        parte: e.parte ? D.nomeDe(D.PARTES, e.parte) : "",
        setor: e.localId ? (locais.get(e.localId) ?? "") : "",
        cargo: quemFaz(recursos).join(" + "),
        quemFaz: quemFaz(recursos),
        numero: e.numero,
        instrucao: e.instrucao ?? "",
        // Demanda de 21/12, entrega 5: o passo a passo de cada sub-etapa, com o tempo deste pedido (o "pedido de 2: 10 minutos" do Rodrigo).
        passos: recursos
          .filter((r) => r.passo)
          .map((r) => r.passo! + (Number(r.tempo) > 0 ? ` Neste pedido (${D.arred(o.quantidade).toLocaleString("pt-BR")} ${unidade(o.produtoId)}): ${FT.duracaoPorExtenso(Number(r.tempo))}.` : "")),
        tempo: e.tempo ?? 0,
        tempoEquipe: e.tempoEquipe ?? 0,
        bens: [...new Set(recursos.filter((r) => r.patrimonioId).map((r) => nomeBem(r.patrimonioId!) + ((r.lotes ?? 0) > 1 ? " — " + r.lotes + " processos" : "")))],
        ingredientes: ((e.ingredientes ?? []) as { produtoId?: string; quantidade?: number; unidade?: string }[])
          .filter((i) => i.produtoId)
          .map((i) => ({ nome: nome(i.produtoId!), quantidade: Number(i.quantidade) || 0, unidade: String(i.unidade ?? "").toLowerCase() })),
        inicio: e.inicio ?? null,
        fim: e.fim ?? null,
        responsavelId: e.responsavelId ?? null,
        anteriorFeita: k === 0 || Boolean(o.etapas[k - 1]?.fim),
        pendencias: ultima ? (o.pendenciasEstoque ?? []) : []
      };
    })
  );
  // Cronograma estimado (P-71 F6): etapas em sequência e um equipamento por vez; hoje começa agora, outro dia às 05:00.
  const inicioMin = dia === agora.data ? Number(agora.hora.slice(0, 2)) * 60 + Number(agora.hora.slice(3, 5)) : 300;
  const equipe = Object.fromEntries(equipeLinhas.map((x) => [x.cargoNome, x.pessoas]));
  const abertas = ordens.filter((o) => D.situacaoOrdem(o) !== "pronta");
  const cron = D.cronograma(abertas as unknown as Parameters<typeof D.cronograma>[0], { inicioMin, equipe });
  const cronograma = cron.linhas.map(
    (l) =>
      D.horaDosMinutos(l.inicioMin) +
      "–" +
      D.horaDosMinutos(l.fimMin) +
      " · ordem nº " +
      l.numero +
      " · " +
      nome(l.produtoId ?? "") +
      " · " +
      l.etapa +
      "ª etapa, " +
      nomeProcesso(l.processo ?? "") +
      (l.equipamentos.length ? " · " + l.equipamentos.map(nomeBem).join(", ") : "") +
      (l.cargos.length ? " · " + l.cargos.join(" ou ") : "")
  );
  const falta = tarefas.filter((x) => !x.fim);
  return {
    podeLancar,
    hoje: agora.data,
    dia,
    eu: perfil.usuarioId,
    processos,
    tarefas,
    resumo: { ordens: ordens.length, porFazer: falta.length, equipeRestanteMin: D.arred(falta.reduce((s, x) => s + x.tempoEquipe, 0), 1) },
    cronograma: { linhas: cronograma, fimMin: cron.fimMin, comecaAgora: dia === agora.data }
  };
}
export type MapaDoDia = Awaited<ReturnType<typeof mapaDoDia>>;