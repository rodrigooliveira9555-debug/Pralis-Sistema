import { randomUUID } from "node:crypto";
import { ACAO_GERAL, AgendaPedidos as AP, COMPRAS_GRAVAR, type ChavePermissao, type PerfilSessao, type Resultado } from "@cicluz/shared";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import { pessoasAtivas } from "../agenda/grupos.repository.ts";
import { criarTarefaDeTela } from "../agenda/rotina.service.ts";
import { exigirPermissao, tem } from "../auth/permissoes.ts";
import { banco } from "../banco/conexao.ts";
import { ErroDominio } from "../erros.ts";
import { documento } from "../fichas/producao-produto.repository.ts";
import { agoraDaLoja } from "../producao/agendas.service.ts";
import { gravarNoCompras, novoIdMovimento } from "../producao/compras-documento.ts";
import { lerDocumento, produtosDoEstoque } from "./estoque.service.ts";

// MER - Agenda de Pedidos (Saídas · Mercadorias › Lançamentos), migração para React, entrega 14 (21/12/2026; sem migration). As agendas,
// as ocorrências e as solicitações continuam no documento do Compras (cicluz-compras-v1), no formato de sempre: a tela antiga de MER -
// Pedido de Compra lê e envia o pedido a partir delas (P-103). O servidor grava com a trava, a versão nova e o histórico
// (gravarNoCompras). As regras: servidor/shared/src/compras/agenda-pedidos.ts.
// - Ver: quem lê o documento do Compras (vê compras ou grava nele). Agendar e mudar datas: quem grava nele (solicita, cota, aprova ou
//   recebe compra), como antes.
// - O agendador roda aqui: ao abrir esta tela e ao abrir MER - Pedido de Compra (a tela antiga chama /processar). Chegou a hora, a
//   tarefa vai para a Agenda do responsável (P-46).
const VER: readonly ChavePermissao[] = ["compras_visualizar", ...COMPRAS_GRAVAR];
const TELA_AGENDA = "#/saidas-mercadorias/lancamentos/compras-agendamento";
const TELA_PEDIDO_COMPRA = { endereco: "#/saidas-mercadorias/lancamentos/compras-solicitacao", titulo: "MER - Pedido de Compra" };
const exigirVer = (perfil: PerfilSessao) => exigirPermissao(perfil, [...VER], "Você não pode ver a agenda de pedidos.");
const exigirGravar = (perfil: PerfilSessao) => exigirPermissao(perfil, [...COMPRAS_GRAVAR], "Você não pode agendar pedidos de compra.");
const podeGravar = (perfil: PerfilSessao) => COMPRAS_GRAVAR.some((c) => tem(perfil, c));
const invalido = (mensagem: string, campo?: string) => new ErroDominio(mensagem, 400, "AGENDA_INVALIDA", campo ? { campo } : undefined);
const naoEncontrada = () => new ErroDominio("Este agendamento não existe mais.", 404, "NAO_ENCONTRADO");

type Doc = Record<string, unknown>;
const ajuda = (instante = new Date()) => ({ agoraIso: instante.toISOString(), hoje: agoraDaLoja(instante).data, novoId: novoIdMovimento });

/** Aplica a mudança no documento do Compras, dentro da transação (a recusa da regra vira erro 400 e nada é gravado). */
async function gravar<T>(perfil: PerfilSessao, mudar: (doc: Doc) => Resultado<T>): Promise<T> {
  let valor: T | undefined;
  await banco.transaction((tx) =>
    gravarNoCompras(tx, perfil, (doc) => {
      const r = mudar(doc);
      if (!r.ok) throw invalido(r.erro, r.campo);
      valor = r.valor;
      return { doc: r.doc, entraram: 1 };
    })
  );
  return valor as T;
}
// Agenda (P-53): "Criar agendamento de pedido" e "Salvar algo nesta tela" contam como contavam na tela antiga (o endereço no menu é o
// mesmo; o cartão é que abre a tela nova).
const contar = async (perfil: PerfilSessao) => {
  await acaoFeita(perfil, "compras:agendar", 1).catch(() => undefined);
  await acaoFeita(perfil, ACAO_GERAL, 1, new Date(), TELA_AGENDA).catch(() => undefined);
};

/**
 * O agendador: as datas que chegaram viram ocorrência + solicitação (e, com `forcar`, a data escolhida). Depois da transação, a tarefa
 * na Agenda do responsável (se for uma conta): um erro aqui não desfaz o pedido. Sem nada para criar, nem trava nem grava.
 */
async function processar(perfil: PerfilSessao, instante: Date, forcar?: { agendaId: string; previsto: string }): Promise<number> {
  const empresaId = perfil.empresa.id;
  const doc = await lerDocumento(empresaId);
  if (!doc) return 0;
  const agora = agoraDaLoja(instante);
  const temAlgo = Boolean(forcar) || AP.processarNoDocumento(doc, agora, { agoraIso: "", novoId: () => "" }).novos.length > 0;
  if (!temAlgo) return 0;
  let novos: AP.PedidoAgendado[] = [];
  await banco.transaction((tx) =>
    gravarNoCompras(tx, perfil, (atual) => {
      const r = AP.processarNoDocumento(atual, agora, { agoraIso: instante.toISOString(), novoId: novoIdMovimento }, forcar);
      novos = r.novos;
      return { doc: r.doc, entraram: r.novos.length };
    })
  );
  if (!novos.length) return 0;
  // Chegou na hora: vira tarefa na Agenda do responsável, que leva à tela do pedido (P-46). Responsável sem conta (u-…) não recebe.
  const hierarquia = await documento(empresaId, "cicluz-financial-hierarchy-v1").catch(() => null);
  for (const n of novos) {
    if (!n.responsavelId || /^u-/.test(n.responsavelId)) continue;
    const grupo = AP.nomeDoGrupo(hierarquia, n.grupoId);
    try {
      await criarTarefaDeTela(perfil, {
        id: randomUUID(),
        vinculoRef: "compras:oc:" + n.ocorrenciaId,
        vinculoTela: TELA_PEDIDO_COMPRA.endereco,
        vinculoTitulo: TELA_PEDIDO_COMPRA.titulo,
        titulo: "Fazer o pedido de compra" + (grupo ? ": " + grupo : ""),
        notas: "Agendado em MER - Agenda de Pedidos. Abra a tela, confira as quantidades e envie o pedido: a tarefa é concluída sozinha.",
        data: n.data,
        hora: n.hora,
        responsaveis: [n.responsavelId],
        subtarefas: []
      });
    } catch (e) {
      console.warn("Agenda de Pedidos: a tarefa do pedido de " + n.data + " não entrou na Agenda", e instanceof Error ? e.message : e);
    }
  }
  return novos.length;
}

/** A tela antiga de MER - Pedido de Compra chama ao abrir: as datas que chegaram viram pedido (o mesmo agendador desta tela). */
export async function processarAgendas(perfil: PerfilSessao, instante = new Date()): Promise<{ criados: number }> {
  exigirGravar(perfil);
  return { criados: await processar(perfil, instante) };
}

export async function obterAgendas(perfil: PerfilSessao, instante = new Date()): Promise<AP.AgendaPedidosResposta> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  if (podeGravar(perfil)) await processar(perfil, instante);
  const doc = await lerDocumento(empresaId);
  const produtos = await produtosDoEstoque(empresaId, doc);
  const agendas = AP.agendasDoDocumento(doc).filter((a) => a.status === "ativa");
  const feitas = AP.ocorrenciasDoDocumento(doc);
  const agora = agoraDaLoja(instante);
  const nasAgendas = new Set(agendas.flatMap((a) => a.produtoIds));
  const marcas = AP.bolinhasDosProdutos(produtos);
  return {
    agendas: agendas
      .sort((a, b) => a.inicio.localeCompare(b.inicio))
      .map((a) => ({ ...a, proximas: AP.proximasDatas(a, feitas, agora), resumo: AP.resumoDaRepeticao(a) })),
    // Os que podem entrar e os que já estão num agendamento (para o nome aparecer mesmo depois de deixar de ser liberado).
    produtos: produtos
      .filter((p) => AP.podeAgendar(p) || nasAgendas.has(p.id))
      .sort((a, b) => a.descricao.localeCompare(b.descricao, "pt-BR"))
      .map((p) => ({
        id: p.id,
        descricao: p.descricao,
        codigoInterno: p.codigoInterno,
        codigoBarras: p.codigoBarras,
        unidade: p.unidade,
        grupoId: p.grupoId,
        subgrupoId: p.subgrupoId,
        areaEstoque: p.areaEstoque,
        setorEstoque: p.setorEstoque,
        locaisVenda: p.locaisVenda,
        saldo: p.saldo,
        estoqueMin: p.estoqueMin,
        estoqueMax: p.estoqueMax,
        pode: AP.podeAgendar(p),
        bolinhas: marcas.get(p.id) ?? []
      })),
    locaisDeVenda: [...new Set(produtos.filter(AP.podeAgendar).flatMap((p) => p.locaisVenda))].sort((a, b) => a.localeCompare(b, "pt-BR")),
    podeEditar: podeGravar(perfil)
  };
}

export async function salvarAgenda(perfil: PerfilSessao, e: AP.AgendaPedidoEdicao, id: string | null, instante = new Date()): Promise<{ id: string }> {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  if (id) await agendaAtiva(empresaId, id);
  // Quem executa tem que ser uma pessoa ativa da empresa (as "Pessoas com Acesso" de antes).
  if (e.responsavelId && !(await pessoasAtivas(empresaId)).some((p) => p.id === e.responsavelId)) throw invalido("Escolha o responsável por executar.", "responsavelId");
  const porId = new Map((await produtosDoEstoque(empresaId, await lerDocumento(empresaId))).map((p) => [p.id, p]));
  const r = await gravar(perfil, (doc) => AP.salvarAgendaNoDocumento(doc, e, id, (pid) => porId.get(pid), ajuda(instante)));
  await contar(perfil);
  return r;
}

async function agendaAtiva(empresaId: string, id: string) {
  const a = AP.agendasDoDocumento(await lerDocumento(empresaId)).find((x) => x.id === id && x.status === "ativa");
  if (!a) throw naoEncontrada();
  return a;
}
export async function encerrarAgenda(perfil: PerfilSessao, id: string): Promise<{ id: string }> {
  exigirGravar(perfil);
  await agendaAtiva(perfil.empresa.id, id);
  return gravar(perfil, (doc) => AP.encerrarAgendaNoDocumento(doc, id));
}
export async function cancelarData(perfil: PerfilSessao, id: string, previsto: string): Promise<{ id: string }> {
  exigirGravar(perfil);
  await agendaAtiva(perfil.empresa.id, id);
  return gravar(perfil, (doc) => AP.cancelarDataNoDocumento(doc, id, previsto));
}
export async function moverData(perfil: PerfilSessao, id: string, previsto: string, data: string, hora: string): Promise<{ id: string }> {
  exigirGravar(perfil);
  await agendaAtiva(perfil.empresa.id, id);
  return gravar(perfil, (doc) => AP.moverDataNoDocumento(doc, id, previsto, data, hora));
}
/** "Gerar o pedido agora" (simulação do agendador): a data escolhida vira pedido antes da hora. */
export async function gerarAgora(perfil: PerfilSessao, agendaId: string, previsto: string, instante = new Date()): Promise<{ criados: number }> {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  const agenda = await agendaAtiva(empresaId, agendaId);
  const feitas = AP.ocorrenciasDoDocumento(await lerDocumento(empresaId));
  if (!AP.proximasDatas(agenda, feitas, agoraDaLoja(instante), 400).some((o) => o.previsto === previsto)) throw invalido("Esta data não está entre as próximas do agendamento.");
  return { criados: await processar(perfil, instante, { agendaId, previsto }) };
}
