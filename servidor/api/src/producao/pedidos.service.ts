import {
  PERMISSAO_LANCAR_PEDIDOS_PRODUCAO,
  PERMISSAO_VER_PEDIDOS_PRODUCAO,
  agendaProducaoSchema,
  ocorrenciaAgendaSchema,
  ordemProducaoSchema,
  pedidoProducaoSchema,
  type LotePedidosProducao,
  type LotePedidosResposta,
  type PedidosProducaoResposta,
  type PerfilSessao
} from "@cicluz/shared";
import { exigirPermissao, tem } from "../auth/permissoes.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { conflito, ErroDominio } from "../erros.ts";
import { documento } from "../fichas/producao-produto.repository.ts";
import { gerarPedidosAgendados } from "./agendas.service.ts";
import { gerarAutomaticos } from "./pedidos-envio.service.ts";
import { trazerFichasDoDocumento } from "./fichas-tecnicas.service.ts";
import { copiaFeita, marcarCopia } from "./locais.repository.ts";
import {
  atualizarAgenda,
  atualizarOrdem,
  atualizarPedido,
  idsExistentes,
  inserirAgenda,
  inserirOcorrencia,
  inserirOrdem,
  inserirPedido,
  lerTudo,
  numeroLivre,
  outroPedidoDoEstoque,
  travarEmpresa,
  versaoAtual
} from "./pedidos.repository.ts";

// P-97, entrega 6, parte 1 (Zé, 15/12/2026; 0087): agendamentos, pedidos e ordens da Produção no servidor. Vê quem vê a produção; grava
// quem lança pedido e ordem de produção. O site antigo manda, por lote, o que cada transação dele mudou (dist/producao/pedidos-api.js).
const PARTE_COPIA = "pedidos";
const exigirVer = (perfil: PerfilSessao) => exigirPermissao(perfil, PERMISSAO_VER_PEDIDOS_PRODUCAO, "Você não tem acesso aos pedidos de produção.");
const exigirLancar = (perfil: PerfilSessao) => exigirPermissao(perfil, PERMISSAO_LANCAR_PEDIDOS_PRODUCAO, "Você não pode lançar pedido nem ordem de produção.");
const podeLancar = (perfil: PerfilSessao) => PERMISSAO_LANCAR_PEDIDOS_PRODUCAO.some((c) => tem(perfil, c));
const mudouAntes = () =>
  conflito("Outra pessoa mudou este pedido (ou a agenda, ou a ordem) antes de você. A tela voltou ao que está salvo; confira e faça de novo.", "PEDIDO_MUDOU");

/** O erro do Postgres (o drizzle embrulha em `cause`). */
const erroPg = (e: unknown) => ((e as { code?: string })?.code ? (e as { code: string; constraint?: string }) : (e as { cause?: { code?: string; constraint?: string } })?.cause);
function traduzir(e: unknown): unknown {
  const pg = erroPg(e);
  if (pg?.code === "23505" && pg.constraint === "producao_agenda_ocorrencias_uq") return conflito("Esta data do agendamento já virou pedido em outro aparelho.", "DATA_JA_PEDIDA");
  if (pg?.code === "23505") return mudouAntes();
  if (pg?.code === "23503") return new ErroDominio("O pedido aponta para um produto, ficha ou agendamento que não existe (ou foi excluído).", 400, "PEDIDO_INVALIDO");
  return e;
}

/* ---------- Cópia única do documento antigo (cicluz-producao-v1 › agendas, ocorrencias, pedidos, ordens) ---------- */
/**
 * Traz, uma vez por empresa, o que o site guardava no documento: só o que tem formato válido e aponta para produto que existe (a ficha que
 * não existe mais fica vazia na ordem). Número repetido (dois aparelhos) ganha o próximo livre. O documento fica como estava; a marca fica
 * em producao_copias_documento, na mesma transação.
 */
export async function trazerDoDocumento(empresaId: string): Promise<void> {
  if (await copiaFeita(empresaId, PARTE_COPIA)) return;
  // As fichas técnicas vêm antes: a ordem aponta para a ficha (sem ela já na tabela, a cópia deixaria a ficha da ordem vazia).
  await trazerFichasDoDocumento(empresaId);
  const doc = (await documento(empresaId, "cicluz-producao-v1")) as Record<string, unknown> | null;
  const listaDe = (k: string) => (Array.isArray(doc?.[k]) ? (doc[k] as unknown[]) : []);
  const valido = <T>(s: { safeParse: (v: unknown) => { success: true; data: T } | { success: false } }, v: unknown): T[] => {
    const r = s.safeParse(v);
    return r.success ? [r.data] : [];
  };
  const agendas = listaDe("agendas").flatMap((x) => valido(agendaProducaoSchema, x));
  const pedidos = listaDe("pedidos").flatMap((x) => valido(pedidoProducaoSchema, x));
  const ordens = listaDe("ordens").flatMap((x) => valido(ordemProducaoSchema, x));
  const ocorrencias = listaDe("ocorrencias").flatMap((x) => valido(ocorrenciaAgendaSchema, x));
  const existem = await idsExistentes(
    empresaId,
    [...new Set([...pedidos.flatMap((p) => p.itens.map((i) => i.produtoId)), ...ordens.map((o) => o.produtoId)])],
    [...new Set(ordens.map((o) => o.fichaId).filter((x): x is string => Boolean(x)))]
  );
  const idsAgenda = new Set(agendas.map((a) => a.id));
  const pedidosOk = pedidos
    .map((p) => ({ ...p, agendaId: p.agendaId && idsAgenda.has(p.agendaId) ? p.agendaId : null, itens: p.itens.filter((i) => existem.produtos.has(i.produtoId)) }));
  const idsPedido = new Set(pedidosOk.map((p) => p.id));
  const ordensOk = ordens
    .filter((o) => existem.produtos.has(o.produtoId))
    .map((o) => ({ ...o, pedidoId: o.pedidoId && idsPedido.has(o.pedidoId) ? o.pedidoId : null, fichaId: o.fichaId && existem.fichas.has(o.fichaId) ? o.fichaId : null }));
  const vistos = new Set<string>();
  const ocorrenciasOk = ocorrencias.filter((o) => idsAgenda.has(o.agendaId) && !vistos.has(o.agendaId + "|" + o.previsto) && vistos.add(o.agendaId + "|" + o.previsto));
  await banco.transaction(async (tx) => {
    if (!(await marcarCopia(tx, empresaId, PARTE_COPIA, agendas.length + pedidosOk.length + ordensOk.length))) return;
    await travarEmpresa(tx, empresaId);
    for (const a of agendas) await inserirAgenda(tx, empresaId, a, "copia-documento");
    for (const p of pedidosOk) await inserirPedido(tx, empresaId, { ...p, numero: await numeroLivre(tx, "pedidos", empresaId, p.id, p.numero) }, "copia-documento");
    for (const o of ocorrenciasOk) await inserirOcorrencia(tx, empresaId, o);
    for (const o of ordensOk) await inserirOrdem(tx, empresaId, { ...o, numero: await numeroLivre(tx, "ordens", empresaId, o.id, o.numero) }, "copia-documento");
  });
}

export async function obterPedidosProducao(perfil: PerfilSessao): Promise<PedidosProducaoResposta> {
  exigirVer(perfil);
  await trazerDoDocumento(perfil.empresa.id);
  // P-97, entrega 6, parte 3: as datas da Agenda de Produção que chegaram viram pedido aqui (uma vez, no servidor).
  await gerarPedidosAgendados(perfil);
  // P-97, entrega 6, parte 4: o pedido do dia dos estoques de horário e a reposição automática também nascem aqui (antes, no aparelho).
  await gerarAutomaticos(perfil).catch((e: unknown) => console.warn("Pedidos de produção: a geração automática fica para a próxima leitura", e instanceof Error ? e.message : e));
  return { ...(await lerTudo(perfil.empresa.id)), podeLancar: podeLancar(perfil) };
}

/** Novo (versão vazia) ou mudança com a versão lida. Registro novo que já existe também é "mudou antes" (outro aparelho criou). */
async function gravar<T extends { id: string }>(
  tx: TransacaoBanco,
  tabela: "agendas" | "pedidos" | "ordens",
  empresaId: string,
  x: { registro: T; versao: number | null },
  inserir: (r: T) => Promise<number>,
  atualizar: (r: T, versao: number) => Promise<number | null>
): Promise<number> {
  if (x.versao == null) {
    if ((await versaoAtual(tx, tabela, empresaId, x.registro.id)) != null) throw mudouAntes();
    return inserir(x.registro);
  }
  const v = await atualizar(x.registro, x.versao);
  if (v == null) throw mudouAntes();
  return v;
}

/**
 * Grava o lote (o que UMA transação do site mudou) inteiro ou nada. Ordem: agendas, pedidos, ocorrências, ordens (a ordem aponta para o
 * pedido). O número que já é de outro registro troca pelo próximo livre e volta na resposta.
 */
export async function gravarLotePedidos(perfil: PerfilSessao, lote: LotePedidosProducao): Promise<LotePedidosResposta> {
  exigirLancar(perfil);
  await trazerDoDocumento(perfil.empresa.id);
  return aplicarLote(perfil.empresa.id, perfil.usuarioId, lote);
}

/**
 * Grava o lote sem conferir a permissão (quem chama já conferiu, ou é o próprio servidor: a geração automática dos pedidos do estoque de
 * horário e da reposição). conferir: roda dentro da transação, com a trava da empresa, antes de gravar (recusa se o que valia mudou).
 */
export async function aplicarLote(empresaId: string, por: string, lote: LotePedidosProducao, conferir?: (tx: TransacaoBanco) => Promise<void>): Promise<LotePedidosResposta> {
  const resposta: LotePedidosResposta = { agendas: [], pedidos: [], ordens: [] };
  try {
    await banco.transaction(async (tx) => {
      await travarEmpresa(tx, empresaId);
      if (conferir) await conferir(tx);
      for (const x of lote.agendas) {
        const versao = await gravar(tx, "agendas", empresaId, x, (a) => inserirAgenda(tx, empresaId, a, por), (a, v) => atualizarAgenda(tx, empresaId, a, v, por));
        resposta.agendas.push({ id: x.registro.id, versao });
      }
      for (const x of lote.pedidos) {
        const p = { ...x.registro, numero: await numeroLivre(tx, "pedidos", empresaId, x.registro.id, x.registro.numero) };
        if (x.versao == null && (await outroPedidoDoEstoque(tx, empresaId, p))) {
          throw conflito("O pedido deste estoque de horário para hoje já foi criado em outro aparelho.", "PEDIDO_DO_DIA_EXISTE");
        }
        const versao = await gravar(tx, "pedidos", empresaId, { registro: p, versao: x.versao }, (r) => inserirPedido(tx, empresaId, r, por), (r, v) => atualizarPedido(tx, empresaId, r, v, por));
        resposta.pedidos.push({ id: p.id, versao, numero: p.numero });
      }
      for (const o of lote.ocorrencias) await inserirOcorrencia(tx, empresaId, o);
      for (const x of lote.ordens) {
        const o = { ...x.registro, numero: await numeroLivre(tx, "ordens", empresaId, x.registro.id, x.registro.numero) };
        const versao = await gravar(tx, "ordens", empresaId, { registro: o, versao: x.versao }, (r) => inserirOrdem(tx, empresaId, r, por), (r, v) => atualizarOrdem(tx, empresaId, r, v, por));
        resposta.ordens.push({ id: o.id, versao, numero: o.numero });
      }
    });
  } catch (e) {
    throw traduzir(e);
  }
  return resposta;
}
