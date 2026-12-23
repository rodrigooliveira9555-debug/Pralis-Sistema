import { ACAO_GERAL, AgendaPedidos as AP, COMPRAS_GRAVAR, ContagemEstoque as CE, PedidoCompra as PC, type ChavePermissao, type PerfilSessao } from "@cicluz/shared";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import { concluirPorVinculo } from "../agenda/rotina.service.ts";
import { exigirPermissao, tem } from "../auth/permissoes.ts";
import { banco } from "../banco/conexao.ts";
import { ErroDominio } from "../erros.ts";
import { agoraDaLoja } from "../producao/agendas.service.ts";
import { comWhatsapp } from "../fornecedores/pessoais.ts";
import { gravarNoCompras, novoIdMovimento } from "../producao/compras-documento.ts";
import { rodarAgendador } from "./agenda-pedidos.service.ts";
import { cotacaoLinkExternoLigado } from "../env.ts";
import { novoToken, registrarLinks, semLink } from "./cotacao.service.ts";
import { cadastrosDosProdutos, lerDocumento } from "./estoque.service.ts";

// MER - Pedido de Compra (Saídas · Mercadorias › Lançamentos), migração para React, entrega 15, parte 1 (21/12/2026; sem migration). Os
// pedidos que o agendador criou (ocorrências "esperando envio") e as cotações que o envio abre continuam no documento do Compras
// (cicluz-compras-v1), no formato de sempre: a MER - Cotação por Fornecedor e a página do fornecedor (ainda no site antigo) leem e gravam
// a partir deles (P-104). O servidor grava com a trava, a versão nova e o histórico (gravarNoCompras). As regras:
// servidor/shared/src/compras/pedido-compra.ts.
// - Ver: quem vê compras ou grava no Compras. Enviar: quem grava no Compras (solicita, cota, aprova ou recebe compra), como na Agenda.
// - Abrir a tela roda o agendador (como a tela antiga fazia), para quem pode enviar. Enviar conclui a tarefa da Agenda do pedido (P-46).
const VER: readonly ChavePermissao[] = ["compras_visualizar", ...COMPRAS_GRAVAR];
const TELA = "#/saidas-mercadorias/lancamentos/compras-solicitacao";
const exigirVer = (perfil: PerfilSessao) => exigirPermissao(perfil, [...VER], "Você não pode ver os pedidos de compra.");
const exigirGravar = (perfil: PerfilSessao) => exigirPermissao(perfil, [...COMPRAS_GRAVAR], "Você não pode enviar pedidos de compra.");
const podeGravar = (perfil: PerfilSessao) => COMPRAS_GRAVAR.some((c) => tem(perfil, c));
const invalido = (mensagem: string) => new ErroDominio(mensagem, 400, "PEDIDO_INVALIDO");

type Doc = Record<string, unknown>;
const texto = (v: unknown) => (v == null ? "" : String(v));
const lista = (doc: Doc | null, chave: string): Doc[] => (Array.isArray(doc?.[chave]) ? (doc![chave] as Doc[]).filter((x) => x && typeof x === "object") : []);

/** O cadastro de cada produto (com o "Como se compra", para as formas de pedir) e o estado da loja (saldo, mínimo e máximo). */
async function produtosDoPedido(empresaId: string, doc: Doc | null): Promise<Map<string, PC.CadastroDoPedido & CE.ProdutoDoEstoque>> {
  const todos = await cadastrosDosProdutos(empresaId, doc);
  return new Map(
    todos.map((x) => {
      const e = CE.produtoDoEstoque(x.cadastro, x.estado);
      return [e.id, { ...x.cadastro, ...e }];
    })
  );
}

export async function obterPedidos(perfil: PerfilSessao, instante = new Date()): Promise<PC.PedidoCompraResposta> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  // O agendador: as datas que chegaram viram pedido (antes rodava no aparelho, ao abrir esta tela).
  if (podeGravar(perfil)) await rodarAgendador(perfil, instante);
  const doc = await lerDocumento(empresaId);
  const produtos = await produtosDoPedido(empresaId, doc);
  const marcas = AP.bolinhasDosProdutos([...produtos.values()]);
  const fornecedores = PC.fornecedoresDoDocumento(doc);
  const agendas = AP.agendasDoDocumento(doc);
  const feitas = AP.ocorrenciasDoDocumento(doc);
  const pendentes = lista(doc, "ocorrencias")
    .filter((o) => o["situacao"] === "aguardando_conferencia")
    .sort((a, b) => (texto(a["data"]) + texto(a["hora"])).localeCompare(texto(b["data"]) + texto(b["hora"])));
  const paraEnviar: PC.PedidoParaEnviar[] = [];
  for (const o of pendentes) {
    const a = agendas.find((x) => x.id === o["agendaId"]);
    if (!a) continue;
    paraEnviar.push({
      ocorrenciaId: texto(o["id"]),
      agendaId: a.id,
      grupoId: a.grupoId,
      subgrupoId: a.subgrupoId,
      data: texto(o["data"]),
      hora: texto(o["hora"]),
      responsavelId: a.responsavelId,
      prazoHoras: a.prazoHoras,
      margemPct: a.margemPct,
      recebimentoInicio: a.recebimentoInicio,
      recebimentoFim: a.recebimentoFim,
      totalProdutos: a.produtoIds.length,
      // Só os liberados para compra e ativos (como a tela antiga).
      produtos: a.produtoIds
        .map((id) => produtos.get(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p && p.liberadoCompra && p.ativo))
        .map((p) => {
          const doCatalogo = PC.fornecedoresDoProduto(doc, fornecedores, p.id);
          return {
            id: p.id,
            descricao: p.descricao,
            unidade: p.unidade,
            saldo: p.saldo,
            estoqueMax: p.estoqueMax,
            bolinhas: marcas.get(p.id) ?? [],
            formas: PC.formasDePedir(p),
            formaPadrao: PC.formaPadraoDePedir(p),
            vaiPara: doCatalogo.filter(PC.podeConvidar).map((f) => f.nome),
            indisponiveis: doCatalogo.filter((f) => !PC.podeConvidar(f)).map((f) => ({ nome: f.nome, motivo: PC.motivoNaoConvidavel(f) }))
          };
        })
    });
  }
  const agora = agoraDaLoja(instante);
  const comPendente = new Set(paraEnviar.map((p) => p.agendaId));
  return {
    paraEnviar,
    agendados: agendas
      .filter((a) => a.status === "ativa" && !comPendente.has(a.id))
      .map((a) => {
        const prox = AP.proximasDatas(a, feitas, agora, 1)[0];
        return {
          id: a.id,
          grupoId: a.grupoId,
          subgrupoId: a.subgrupoId,
          produtos: a.produtoIds.length,
          resumo: AP.resumoDaRepeticao(a),
          responsavelId: a.responsavelId,
          proxima: prox ? { data: prox.data, hora: prox.hora } : null
        };
      }),
    fornecedores: fornecedores
      .slice()
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
      .map((f) => ({ id: f.id, nome: f.nome, motivo: PC.motivoNaoConvidavel(f) })),
    podeEnviar: podeGravar(perfil)
  };
}

/** Envia o pedido aos fornecedores: abre a cotação e um convite (link) por fornecedor. Depois, conclui a tarefa da Agenda. */
export async function enviarPedido(perfil: PerfilSessao, ocorrenciaId: string, itens: readonly PC.ItemDoEnvio[], instante = new Date()): Promise<PC.EnvioResposta> {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  const produtos = await produtosDoPedido(empresaId, await lerDocumento(empresaId));
  let enviado: { rodadaId: string; numero: number } | undefined;
  let docNovo: Doc | undefined;
  await banco.transaction(async (tx) => {
    await gravarNoCompras(tx, perfil, (doc) => {
      const r = PC.enviarNoDocumento(doc, ocorrenciaId, itens, (id) => produtos.get(id), {
        agoraIso: instante.toISOString(),
        agoraMs: instante.getTime(),
        novoId: novoIdMovimento,
        // O link do fornecedor: imprevisível (antes era um id comum, gerado no aparelho).
        novoToken
      });
      if (!r.ok) throw invalido(r.erro);
      enviado = r.valor;
      docNovo = r.doc;
      return { doc: r.doc, entraram: 1 };
    });
    // O link de cada fornecedor abre a página pública dele (0101).
    await registrarLinks(tx, perfil, docNovo!);
  });
  const { rodadaId, numero } = enviado!;
  // O pedido foi feito: a tarefa da Agenda é concluída (P-46). Sem a tarefa (ou sem poder vê-la), segue.
  await concluirPorVinculo(perfil, "compras:oc:" + ocorrenciaId).catch(() => undefined);
  // Agenda (P-53): "Lançar/criar pedido de compra" e "Salvar algo nesta tela", como contavam na tela antiga.
  await acaoFeita(perfil, "compras:enviar-pedido", 1).catch(() => undefined);
  await acaoFeita(perfil, ACAO_GERAL, 1, new Date(), TELA).catch(() => undefined);
  const rodada = lista(docNovo!, "rodadas").find((r) => r["id"] === rodadaId);
  const convites = semLink(await comWhatsapp(empresaId, docNovo!, PC.convitesDaRodada(docNovo!, rodadaId)));
  return { rodadaId, numero, expiraEm: texto(rodada?.["expiraEm"]), convites, linkExterno: cotacaoLinkExternoLigado() };
}
