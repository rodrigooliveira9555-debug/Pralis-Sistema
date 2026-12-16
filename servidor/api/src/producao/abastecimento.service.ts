import { and, eq, inArray } from "drizzle-orm";
import { produtos } from "@cicluz/db/schema";
import {
  Abastecimento as A,
  PERMISSAO_LANCAR_PEDIDOS_PRODUCAO,
  PERMISSAO_VER_PEDIDOS_PRODUCAO,
  ProdutoRegras,
  type PedidoProducao,
  type PerfilSessao
} from "@cicluz/shared";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import { exigirPermissao, tem } from "../auth/permissoes.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { atualizarDocumento, registrarHistorico, travarDocumentos } from "../documentos/documentos.repository.ts";
import { conflito, ErroDominio } from "../erros.ts";
import { resumo as resumoDasRegras } from "../fichas/fichas.service.ts";
import { entrada as entradaHorario } from "../fichas/estoque-horario-dia.service.ts";
import { documento } from "../fichas/producao-produto.repository.ts";
import { aplicarLote, trazerDoDocumento } from "./pedidos.service.ts";
import { lerTudo } from "./pedidos.repository.ts";

// P-97, entrega 6, parte 5 (16/12/2026; Zé aprovou o servidor gravar no documento do Compras): o Abastecimento no servidor. A saída para
// a loja, a conferência na loja e o fechamento com sobra e descarte seguem as regras de servidor/shared/src/producao/abastecimento.ts (as
// do site antigo). O pedido (tabela) e o movimento de estoque (documento do Compras, cicluz-compras-v1) gravam na MESMA transação: os dois
// ou nenhum. Antes o aparelho gravava em dois passos. Os outros aparelhos veem o Compras novo como "dados salvos em outro aparelho".
const CHAVE_COMPRAS = "cicluz-compras-v1";
const TELA = "#/saidas-mercadorias/lancamentos-producao/producao-abastecimento";
const exigirLancar = (perfil: PerfilSessao) => exigirPermissao(perfil, PERMISSAO_LANCAR_PEDIDOS_PRODUCAO, "Você não pode lançar pedido nem ordem de produção.");
const invalido = (mensagem: string) => new ErroDominio(mensagem, 400, "PEDIDO_INVALIDO");
type PedidoLido = PedidoProducao & { versao?: number };

let contador = 0;
const novoId = (prefixo: string) => `${prefixo}-${Date.now().toString(36)}-${(++contador).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** O que as regras do Abastecimento precisam: as regras da Ficha, a curva A e os nomes; mais os pedidos lidos (com a versão). */
async function montar(perfil: PerfilSessao, instante = new Date()) {
  const empresaId = perfil.empresa.id;
  const [regras, dados, compras, ativos] = await Promise.all([
    resumoDasRegras(perfil),
    lerTudo(empresaId),
    documento(empresaId, CHAVE_COMPRAS),
    banco.select({ id: produtos.id }).from(produtos).where(and(eq(produtos.empresaId, empresaId), eq(produtos.status, "ativo")))
  ]);
  // A curva A é a bolinha "Mais vende" do Compras: o topo das vendas dos últimos 3 meses entre os produtos ativos (estado da loja no documento).
  const estado = new Map(
    ((compras as { produtos?: { id?: unknown; vendas3m?: unknown }[] } | null)?.produtos ?? []).filter((p) => p && p.id != null).map((p) => [String(p.id), Number(p.vendas3m) || 0])
  );
  const curvaA = ProdutoRegras.topoDoRanking(ativos.map((p) => ({ id: p.id, valor: estado.get(p.id) ?? 0 })));
  const pedidos = dados.pedidos as PedidoLido[];
  const ids = [...new Set(pedidos.flatMap((p) => p.itens.map((i) => i.produtoId)))];
  const linhas = ids.length
    ? await banco
        .select({ id: produtos.id, nome: produtos.nome, descricao: produtos.descricao, dados: produtos.dados })
        .from(produtos)
        .where(and(eq(produtos.empresaId, empresaId), inArray(produtos.id, ids)))
    : [];
  const porId = new Map(linhas.map((l) => [l.id, l]));
  const c: A.Contexto = {
    agoraIso: instante.toISOString(),
    regras,
    curvaA,
    nome: (id) => {
      const l = porId.get(id);
      return l ? l.descricao || l.nome : "Produto não encontrado";
    }
  };
  const unidade = (id: string) => String(((porId.get(id)?.dados ?? {}) as { unidade?: string }).unidade ?? "").toLowerCase() || "un";
  return { c, pedidos, unidade };
}

/**
 * Grava o pedido e, se houver, o movimento do estoque do Compras, numa transação só (com a trava da Produção e a do documento). O mesmo
 * pedido, produto e tipo não movimenta o estoque duas vezes. Outra pessoa mudou o pedido antes: nada grava.
 */
async function gravar(perfil: PerfilSessao, lido: PedidoLido, r: { pedido: PedidoProducao; movimentos: A.Movimento[] }) {
  const empresaId = perfil.empresa.id;
  const { versao, ...registro } = { ...r.pedido, versao: lido.versao } as PedidoLido;
  await aplicarLote(
    empresaId,
    perfil.usuarioId,
    { agendas: [], ocorrencias: [], ordens: [], pedidos: [{ registro: registro as PedidoProducao, versao: versao ?? null }] },
    r.movimentos.length ? (tx) => movimentarNoCompras(tx, perfil, r.pedido, r.movimentos) : undefined
  );
}
async function movimentarNoCompras(tx: TransacaoBanco, perfil: PerfilSessao, p: PedidoProducao, movimentos: A.Movimento[]) {
  const empresaId = perfil.empresa.id;
  const [doc] = await travarDocumentos(tx, empresaId, [CHAVE_COMPRAS]);
  if (!doc) throw conflito("O estoque do Compras ainda não existe nesta empresa: abra o Compras uma vez antes de abastecer.", "COMPRAS_SEM_DOCUMENTO");
  let atual: Record<string, unknown>;
  try {
    atual = JSON.parse(doc.valor) as Record<string, unknown>;
  } catch {
    throw conflito("O documento do Compras está ilegível: o estoque não foi mexido.", "COMPRAS_ILEGIVEL");
  }
  const r = A.movimentarCompras(atual, movimentos, { pedidoId: p.id, numero: p.numero, agoraIso: new Date().toISOString(), novoId });
  if (!r.entraram) return;
  const valor = JSON.stringify(r.doc);
  const gravado = await atualizarDocumento(tx, { empresaId, chave: CHAVE_COMPRAS, valor, usuarioId: perfil.usuarioId, versaoBase: doc.versao });
  if (!gravado) throw conflito("O Compras mudou neste instante: tente de novo.", "COMPRAS_MUDOU");
  await registrarHistorico(tx, [{ empresaId, chave: CHAVE_COMPRAS, valor, versao: gravado.versao, tipo: "gravada", usuarioId: perfil.usuarioId }]);
}

function pedidoDe(pedidos: PedidoLido[], id: string) {
  const p = pedidos.find((x) => x.id === id);
  if (!p) throw new ErroDominio("Pedido não encontrado.", 404, "PEDIDO_NAO_ENCONTRADO");
  return p;
}
const contar = (perfil: PerfilSessao, acao: string) => acaoFeita(perfil, acao, 1, new Date(), TELA).catch(() => undefined);

/**
 * O pedido do estoque de horário abastecido: o real de cada produto entra no estoque da janela (o servidor não repete o mesmo pedido e
 * produto). Marca no item quando entrou; o que falhar fica para a próxima leitura do Abastecimento.
 */
async function entradasDeHorario(perfil: PerfilSessao) {
  const { pedidos } = await montar(perfil);
  for (const p of pedidos.filter((x) => x.origem === "estoque_horario" && x.estoqueHorarioId && x.abastecidoEm && x.itens.some((i) => (i.real ?? 0) > 0 && !i.entradaHorarioEm))) {
    const novo = JSON.parse(JSON.stringify(p)) as PedidoLido;
    try {
      for (const i of novo.itens.filter((x) => (x.real ?? 0) > 0 && !x.entradaHorarioEm)) {
        await entradaHorario(perfil, { data: p.dataEntrega, estoqueId: p.estoqueHorarioId as string, produtoId: i.produtoId, quantidade: i.real as number, origemId: p.id });
        i.entradaHorarioEm = new Date().toISOString();
      }
    } catch (e) {
      console.warn("Abastecimento: a entrada no estoque de horário fica para depois", e instanceof Error ? e.message : e);
    }
    if (JSON.stringify(novo.itens) !== JSON.stringify(p.itens)) await gravar(perfil, p, { pedido: novo, movimentos: [] }).catch(() => undefined);
  }
}

export async function abastecer(perfil: PerfilSessao, pedidoId: string, e: { reais: Record<string, number | null>; conferenteId: string; conferirSo: "todos" | "curva" }) {
  exigirLancar(perfil);
  await trazerDoDocumento(perfil.empresa.id);
  const { c, pedidos } = await montar(perfil);
  const p = pedidoDe(pedidos, pedidoId);
  const r = A.abastecer(c, p, e.reais, e.conferenteId, e.conferirSo);
  if ("erro" in r) throw invalido(r.erro);
  await gravar(perfil, p, r);
  await contar(perfil, "producao:abastecer");
  await entradasDeHorario(perfil);
  return { status: r.pedido.status };
}

export async function conferirNaLoja(perfil: PerfilSessao, pedidoId: string, e: { recebidos: Record<string, number | null>; conferenteId: string }) {
  exigirLancar(perfil);
  const { c, pedidos } = await montar(perfil);
  const p = pedidoDe(pedidos, pedidoId);
  const r = A.conferirNaLoja(c, p, e.recebidos, e.conferenteId);
  if ("erro" in r) throw invalido(r.erro);
  await gravar(perfil, p, r);
  await contar(perfil, "producao:conferir-loja");
  return { status: r.pedido.status };
}

export async function fecharPedido(perfil: PerfilSessao, pedidoId: string, e: { valores: Record<string, { sobra: number | null; descarte: number | null }> }) {
  exigirLancar(perfil);
  const { c, pedidos } = await montar(perfil);
  const p = pedidoDe(pedidos, pedidoId);
  const r = A.fecharFolha(c, p, e.valores);
  if ("erro" in r) throw invalido(r.erro);
  await gravar(perfil, p, r);
  return { fechado: true };
}

/* ---------- O painel da tela MER - Abastecimento (React) ---------- */
/** Os pedidos que a tela mostra, já com os nomes, a conferência e o que conferir na loja (a curva A, quando é só a curva). */
export async function painelAbastecimento(perfil: PerfilSessao) {
  exigirPermissao(perfil, PERMISSAO_VER_PEDIDOS_PRODUCAO, "Você não tem acesso aos pedidos de produção.");
  await trazerDoDocumento(perfil.empresa.id);
  if (PERMISSAO_LANCAR_PEDIDOS_PRODUCAO.some((k) => tem(perfil, k))) await entradasDeHorario(perfil).catch(() => undefined);
  const { c, pedidos, unidade } = await montar(perfil);
  const doPainel = (p: PedidoLido) => {
    const conferencia = A.conferenciaDoPedido(c, p);
    const aConferir = new Set(A.itensAConferir(c, p).map((i) => i.produtoId));
    return {
      id: p.id,
      numero: p.numero,
      status: p.status,
      dataEntrega: p.dataEntrega,
      janelaDe: p.janelaDe,
      janelaAte: p.janelaAte,
      conferencia,
      conferenciaNome: A.nomeDaConferencia(conferencia),
      conferenteId: p.conferenteId ?? null,
      conferenteLojaId: p.conferenteLojaId ?? null,
      fechadoEm: p.fechadoEm ?? null,
      itens: p.itens.map((i) => ({
        produtoId: i.produtoId,
        nome: c.nome(i.produtoId),
        unidade: unidade(i.produtoId),
        quantidade: i.quantidade ?? null,
        real: i.real ?? null,
        recebido: i.recebido ?? null,
        sobra: i.sobra ?? null,
        descarte: i.descarte ?? null,
        conferirNaLoja: aConferir.has(i.produtoId),
        comEstoque: A.comEstoqueDoItem(c, i)
      }))
    };
  };
  const ordem = (a: PedidoLido, b: PedidoLido) => (a.dataEntrega + a.janelaDe).localeCompare(b.dataEntrega + b.janelaDe);
  const de = (f: (p: PedidoLido) => boolean) => pedidos.filter(f).sort(ordem).map(doPainel);
  return {
    podeLancar: PERMISSAO_LANCAR_PEDIDOS_PRODUCAO.some((k) => tem(perfil, k)),
    prontos: de((p) => p.status === "pronto"),
    naLoja: de((p) => p.status === "conferencia_loja"),
    paraFechar: de((p) => p.status === "abastecido" && !p.fechadoEm),
    fechados: pedidos
      .filter((p) => p.fechadoEm)
      .sort((a, b) => ordem(b, a))
      .slice(0, 10)
      .map(doPainel)
  };
}
export type PainelAbastecimento = Awaited<ReturnType<typeof painelAbastecimento>>;
