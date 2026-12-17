import { randomUUID } from "node:crypto";
import {
  AgendaProducaoRegras as A,
  ACAO_GERAL,
  FUSO_NEGOCIO,
  PERMISSAO_LANCAR_PEDIDOS_PRODUCAO,
  PERMISSAO_VER_PEDIDOS_PRODUCAO,
  type AgendaProducao,
  type ComVersao,
  type OcorrenciaAgenda,
  type PerfilSessao,
  type RegraDoResumo
} from "@cicluz/shared";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import { criarTarefaDeTela } from "../agenda/rotina.service.ts";
import { exigirPermissao, tem } from "../auth/permissoes.ts";
import { banco } from "../banco/conexao.ts";
import { conflito, ErroDominio } from "../erros.ts";
import { resumo as resumoDasRegras } from "../fichas/fichas.service.ts";
import { atualizarAgenda, inserirAgenda, inserirOcorrencia, inserirPedido, lerAgendas, proximoNumero, travarEmpresa } from "./pedidos.repository.ts";
import { trazerDoDocumento } from "./pedidos.service.ts";

// MER - Agenda de Produção (P-97, entrega 6, parte 3; 16/12/2026). A loja agenda os pedidos à produção; quando a data e a hora chegam
// (hora da loja), o servidor cria o pedido "para fazer" e a tarefa na Agenda de quem pede. Antes o site fazia isso no aparelho, ao abrir
// a tela de pedidos: agora é feito uma vez, numa transação, a cada leitura dos pedidos (o site lê ao abrir qualquer página).
// Vê quem vê a produção; agenda quem lança pedido e ordem de produção.
const exigirVer = (perfil: PerfilSessao) => exigirPermissao(perfil, PERMISSAO_VER_PEDIDOS_PRODUCAO, "Você não tem acesso à agenda de produção.");
const exigirLancar = (perfil: PerfilSessao) => exigirPermissao(perfil, PERMISSAO_LANCAR_PEDIDOS_PRODUCAO, "Você não pode agendar pedidos de produção.");
const invalida = (mensagem: string) => new ErroDominio(mensagem, 400, "AGENDA_INVALIDA");
const naoEncontrada = () => new ErroDominio("Agendamento não encontrado.", 404, "NAO_ENCONTRADO");
const mudouAntes = () => conflito("Outra pessoa mudou este agendamento antes de você. A tela voltou ao que está salvo; confira e faça de novo.", "AGENDA_MUDOU");
const TELA_PEDIDOS = { endereco: "#/saidas-mercadorias/lancamentos-producao/producao-pedidos", titulo: "MER - Pedidos de Produção" };
// Agenda (P-53): "Lançar/criar agendamento de produção" e "Salvar algo nesta tela" contam como contavam na tela antiga (o endereço no menu
// continua o mesmo; o cartão é que abre a tela nova).
const TELA_NO_MENU = "#/saidas-mercadorias/lancamentos-producao/producao-agendamento";
const contar = async (perfil: PerfilSessao) => {
  await acaoFeita(perfil, "producao:agendar", 1).catch(() => undefined);
  await acaoFeita(perfil, ACAO_GERAL, 1, new Date(), TELA_NO_MENU).catch(() => undefined);
};

/** Data e hora da loja agora (America/Sao_Paulo), em "AAAA-MM-DD" e "HH:MM". */
/**
 * A data prevista da ocorrência (AAAA-MM-DD). A cópia do documento antigo pode trazer a hora junto ("2026-12-16T18:00"): sem cortar, o
 * servidor não reconhece a data como já pedida e gera o pedido de novo.
 */
const dataPrevista = (previsto: string) => previsto.slice(0, 10);

export function agoraDaLoja(instante = new Date()): { data: string; hora: string } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: FUSO_NEGOCIO, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(instante)
      .map((x) => [x.type, x.value])
  );
  return { data: `${p["year"]}-${p["month"]}-${p["day"]}`, hora: `${p["hour"]}:${p["minute"]}` };
}

export type AgendasResposta = {
  agendas: (ComVersao<AgendaProducao> & { proximas: A.Ocorrencia[]; resumo: string })[];
  regras: RegraDoResumo[];
  podeAgendar: boolean;
};

/** A agenda com as próximas datas (as que ainda não viraram pedido e não passaram) e o resumo da repetição. */
export async function obterAgendas(perfil: PerfilSessao, instante = new Date()): Promise<AgendasResposta> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  await gerarPedidosAgendados(perfil, instante);
  const [{ agendas, ocorrencias }, regras] = await Promise.all([lerAgendas(empresaId), resumoDasRegras(perfil)]);
  const agora = agoraDaLoja(instante);
  return {
    agendas: agendas
      .filter((a) => a.status === "ativa")
      .map((a) => {
        const feitas = new Set(ocorrencias.filter((o) => o.agendaId === a.id).map((o) => dataPrevista(o.previsto)));
        const proximas = A.ocorrencias(a, { limite: 6 + feitas.size + 2, desde: a.inicio > agora.data ? a.inicio : agora.data })
          .filter((o) => !feitas.has(o.previsto) && o.data + o.hora > agora.data + agora.hora)
          .slice(0, 6);
        return { ...a, proximas, resumo: A.resumoRegra(a.regra as A.RegraRepeticao, a.inicio) };
      }),
    regras,
    podeAgendar: PERMISSAO_LANCAR_PEDIDOS_PRODUCAO.some((c) => tem(perfil, c))
  };
}

/** Confere o agendamento com as regras de pedido de cada produto (Como se pede, Etapa 1, produto base, quantidades). */
async function conferir(perfil: PerfilSessao, a: A.AgendaEntrada, nova: boolean, instante: Date) {
  const regras = await resumoDasRegras(perfil);
  const porId = new Map(regras.map((r) => [r.produtoId, r]));
  const faltando = a.produtoIds.find((id) => !porId.has(id));
  if (faltando) throw invalida("Um dos produtos não tem o Como se pede (ou não existe mais). Confira em MER - Produtos.");
  const msg = A.validarAgenda(a, { nome: (id) => porId.get(id)?.nome ?? "Produto", regra: (id) => porId.get(id), hoje: agoraDaLoja(instante).data, nova });
  if (msg) throw invalida(msg);
}
const registro = (id: string, a: A.AgendaEntrada, extra: Partial<AgendaProducao> = {}): AgendaProducao => ({
  id,
  status: "ativa",
  produtoIds: a.produtoIds,
  quantidades: Object.fromEntries(Object.entries(a.quantidades).filter(([k]) => a.produtoIds.includes(k))),
  inicio: a.inicio,
  hora: a.hora,
  regra: a.regra,
  termino: a.termino,
  excecoes: {},
  janelaDe: a.janelaDe,
  janelaAte: a.janelaAte,
  entrega: a.entrega,
  responsavelId: a.responsavelId,
  unidadeId: a.unidadeId,
  ...extra
});

export async function criarAgenda(perfil: PerfilSessao, a: A.AgendaEntrada, instante = new Date()): Promise<{ id: string }> {
  exigirLancar(perfil);
  await trazerDoDocumento(perfil.empresa.id);
  await conferir(perfil, a, true, instante);
  const id = "agp-" + randomUUID();
  await banco.transaction(async (tx) => {
    await travarEmpresa(tx, perfil.empresa.id);
    await inserirAgenda(tx, perfil.empresa.id, registro(id, a), perfil.usuarioId);
  });
  await contar(perfil);
  return { id };
}

/**
 * Editar. Sem "a partir de" (ou a partir do início), muda a série inteira. Com uma data depois do início, a série antiga termina na
 * véspera e uma nova continua dela (os pedidos já feitos ficam na antiga, como antes).
 */
export async function editarAgenda(perfil: PerfilSessao, id: string, e: A.AgendaEntrada & { versao: number; aPartirDe?: string | undefined }, instante = new Date()): Promise<{ id: string }> {
  exigirLancar(perfil);
  const empresaId = perfil.empresa.id;
  const atual = (await lerAgendas(empresaId)).agendas.find((x) => x.id === id);
  if (!atual) throw naoEncontrada();
  const corte = e.aPartirDe || agoraDaLoja(instante).data;
  const novaSerie = corte > atual.inicio;
  await conferir(perfil, novaSerie ? { ...e, inicio: corte } : e, false, instante);
  let resultado = id;
  await banco.transaction(async (tx) => {
    await travarEmpresa(tx, empresaId);
    if (!novaSerie) {
      if ((await atualizarAgenda(tx, empresaId, registro(id, e, { excecoes: atual.excecoes ?? {}, serieAnteriorId: atual.serieAnteriorId ?? null }), e.versao, perfil.usuarioId)) == null) throw mudouAntes();
      return;
    }
    const fim = { ...atual, termino: { tipo: "data", data: A.somarDias(corte, -1) } };
    if ((await atualizarAgenda(tx, empresaId, fim, e.versao, perfil.usuarioId)) == null) throw mudouAntes();
    resultado = "agp-" + randomUUID();
    await inserirAgenda(tx, empresaId, registro(resultado, { ...e, inicio: corte }, { serieAnteriorId: id }), perfil.usuarioId);
  });
  await contar(perfil);
  return { id: resultado };
}

/** "Excluir todas as futuras": a série para (fica guardada, com os pedidos que já gerou). */
export async function encerrarAgenda(perfil: PerfilSessao, id: string, versao: number): Promise<void> {
  exigirLancar(perfil);
  const empresaId = perfil.empresa.id;
  const atual = (await lerAgendas(empresaId)).agendas.find((x) => x.id === id);
  if (!atual) throw naoEncontrada();
  await banco.transaction(async (tx) => {
    await travarEmpresa(tx, empresaId);
    if ((await atualizarAgenda(tx, empresaId, { ...atual, status: "encerrada" }, versao, perfil.usuarioId)) == null) throw mudouAntes();
  });
}

/** "Excluir só esta data": a data fica cancelada na série (a que já virou pedido não pode). */
export async function cancelarData(perfil: PerfilSessao, id: string, previsto: string, versao: number): Promise<void> {
  exigirLancar(perfil);
  const empresaId = perfil.empresa.id;
  const { agendas, ocorrencias } = await lerAgendas(empresaId);
  const atual = agendas.find((x) => x.id === id);
  if (!atual) throw naoEncontrada();
  if (ocorrencias.some((o) => o.agendaId === id && dataPrevista(o.previsto) === previsto)) throw conflito("Esta data já virou pedido.", "DATA_JA_PEDIDA");
  await banco.transaction(async (tx) => {
    await travarEmpresa(tx, empresaId);
    const excecoes = { ...(atual.excecoes ?? {}), [previsto]: { cancelada: true } };
    if ((await atualizarAgenda(tx, empresaId, { ...atual, excecoes }, versao, perfil.usuarioId)) == null) throw mudouAntes();
  });
}

type Novo = { pedidoId: string; numero: number; data: string; hora: string; responsavelId: string };

/**
 * Cria os pedidos das datas que chegaram e ainda não viraram pedido (um por data: a ocorrência é única). forcar: uma data só, antes da
 * hora ("Gerar o pedido agora", para testar). Depois da transação, a tarefa na Agenda de quem pede (se for uma conta): um erro aqui não
 * desfaz o pedido.
 */
export async function gerarPedidosAgendados(perfil: PerfilSessao, instante = new Date(), forcar?: { agendaId: string; previsto: string }): Promise<number> {
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  const agora = agoraDaLoja(instante);
  // Leitura rápida antes da trava: sem nada vencido, não abre transação (a leitura dos pedidos é frequente).
  const antes = await lerAgendas(empresaId);
  const temAlgo = (dados: typeof antes) =>
    dados.agendas.some((a) => {
      if (a.status !== "ativa") return false;
      const feitas = new Set(dados.ocorrencias.filter((o) => o.agendaId === a.id).map((o) => dataPrevista(o.previsto)));
      return Boolean(forcar && forcar.agendaId === a.id) || A.datasVencidas(a, feitas, agora).length > 0;
    });
  if (!temAlgo(antes)) return 0;
  const novos: Novo[] = [];
  await banco.transaction(async (tx) => {
    await travarEmpresa(tx, empresaId);
    const { agendas, ocorrencias } = await lerAgendas(empresaId, tx);
    for (const a of agendas.filter((x) => x.status === "ativa")) {
      const feitas = new Set(ocorrencias.filter((o) => o.agendaId === a.id).map((o) => dataPrevista(o.previsto)));
      const datas = A.datasVencidas(a, feitas, agora);
      if (forcar && forcar.agendaId === a.id && !feitas.has(forcar.previsto) && !datas.some((o) => o.previsto === forcar.previsto)) {
        const o = A.ocorrencias(a, { limite: 400 }).find((x) => x.previsto === forcar.previsto);
        if (o) datas.push(o);
      }
      for (const o of datas) {
        const pedidoId = "pp-" + randomUUID();
        const numero = await proximoNumero(tx, "pedidos", empresaId);
        await inserirPedido(
          tx,
          empresaId,
          {
            id: pedidoId,
            numero,
            origem: "agendamento",
            agendaId: a.id,
            status: "rascunho",
            dataEntrega: A.entregaDoPedido(a, o.data),
            janelaDe: a.janelaDe,
            janelaAte: a.janelaAte,
            responsavelId: a.responsavelId ?? "",
            unidadeId: a.unidadeId ?? "",
            itens: a.produtoIds.map((produtoId: string) => ({ produtoId, quantidade: a.quantidades?.[produtoId] ?? null })),
            eventos: []
          },
          "agenda"
        );
        const ocorrencia: OcorrenciaAgenda = { id: "ocp-" + randomUUID(), agendaId: a.id, previsto: o.previsto, data: o.data, hora: o.hora, pedidoId };
        await inserirOcorrencia(tx, empresaId, ocorrencia);
        feitas.add(o.previsto);
        if (a.responsavelId) novos.push({ pedidoId, numero, data: o.data, hora: o.hora, responsavelId: a.responsavelId });
      }
    }
  });
  // Chegou na hora: vira tarefa na Agenda do responsável, que leva à tela dos pedidos (P-46).
  for (const n of novos) {
    try {
      await criarTarefaDeTela(perfil, {
        id: randomUUID(),
        vinculoRef: "producao:pp:" + n.pedidoId,
        vinculoTela: TELA_PEDIDOS.endereco,
        vinculoTitulo: TELA_PEDIDOS.titulo,
        titulo: "Fazer o pedido de produção nº " + n.numero,
        notas: "Agendado em Agenda de Produção. Abra a tela, confira as quantidades e envie à produção: a tarefa é concluída sozinha.",
        data: n.data,
        hora: n.hora,
        responsaveis: [n.responsavelId],
        subtarefas: []
      });
    } catch (e) {
      console.warn("Agenda de Produção: a tarefa do pedido " + n.numero + " não entrou na Agenda", e instanceof Error ? e.message : e);
    }
  }
  return novos.length;
}

/** "Gerar o pedido agora" (simulação, para testar): a data escolhida vira pedido antes da hora. */
export async function gerarAgora(perfil: PerfilSessao, agendaId: string, previsto: string, instante = new Date()): Promise<{ criados: number }> {
  exigirLancar(perfil);
  const { agendas } = await lerAgendas(perfil.empresa.id);
  if (!agendas.some((a) => a.id === agendaId && a.status === "ativa")) throw naoEncontrada();
  return { criados: await gerarPedidosAgendados(perfil, instante, { agendaId, previsto }) };
}

