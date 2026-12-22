import { ACAO_GERAL, COMPRAS_GRAVAR, PedidosReceber as PR, type ChavePermissao, type PerfilSessao } from "@cicluz/shared";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import { pessoasAtivas } from "../agenda/grupos.repository.ts";
import { exigirPermissao, tem } from "../auth/permissoes.ts";
import { banco } from "../banco/conexao.ts";
import { ErroDominio } from "../erros.ts";
import { gravarNoCompras, novoIdMovimento } from "../producao/compras-documento.ts";
import { cadastrosDosProdutos, lerDocumento } from "./estoque.service.ts";

// MER - Pedidos a Receber (Saídas · Mercadorias › Lançamentos), migração para React, entrega 16 (21/12/2026; sem migration). Os pedidos,
// o saldo e o extrato continuam no documento do Compras (cicluz-compras-v1 › pedidos, produtos[].saldo e movimentos), no formato de
// sempre: a MER - Cotação por Fornecedor (ainda no site antigo) cria os pedidos, e a Produção e o Abastecimento mexem no mesmo saldo
// (P-105). O servidor grava com a trava, a versão nova e o histórico (gravarNoCompras). As regras: servidor/shared/src/compras/pedidos-receber.ts.
// - Ver: quem vê compras ou grava no Compras. Receber e cancelar: quem grava no Compras (solicita, cota, aprova ou recebe compra).
// - Quem conferiu (no extrato e no histórico do pedido) é a pessoa que gravou (antes, um nome fixo de exemplo).
const VER: readonly ChavePermissao[] = ["compras_visualizar", ...COMPRAS_GRAVAR];
const TELA = "#/saidas-mercadorias/lancamentos/compras-pedidos";
const exigirVer = (perfil: PerfilSessao) => exigirPermissao(perfil, [...VER], "Você não pode ver os pedidos a receber.");
const exigirGravar = (perfil: PerfilSessao) => exigirPermissao(perfil, [...COMPRAS_GRAVAR], "Você não pode receber pedidos de compra.");
const podeGravar = (perfil: PerfilSessao) => COMPRAS_GRAVAR.some((c) => tem(perfil, c));
const invalido = (mensagem: string) => new ErroDominio(mensagem, 400, "RECEBIMENTO_INVALIDO");

type Doc = Record<string, unknown>;

export async function obterPedidos(perfil: PerfilSessao): Promise<PR.PedidosReceberResposta> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  const doc = await lerDocumento(empresaId);
  const cadastros = new Map((await cadastrosDosProdutos(empresaId, doc)).map((x) => [String(x.cadastro["id"]), x.cadastro]));
  return { pedidos: PR.pedidosDoDocumento(doc, (id) => cadastros.get(id)), podeReceber: podeGravar(perfil) };
}

const nomeDe = async (perfil: PerfilSessao) => (await pessoasAtivas(perfil.empresa.id)).find((p) => p.id === perfil.usuarioId)?.nome ?? "Conta sem nome";
async function gravar<T>(perfil: PerfilSessao, mudar: (doc: Doc) => { ok: true; doc: Doc; valor: T } | { ok: false; erro: string }): Promise<T> {
  let valor: T | undefined;
  await banco.transaction((tx) =>
    gravarNoCompras(tx, perfil, (doc) => {
      const r = mudar(doc);
      if (!r.ok) throw invalido(r.erro);
      valor = r.valor;
      return { doc: r.doc, entraram: 1 };
    })
  );
  return valor as T;
}

/** Confere o recebimento: o que entrou vai para o estoque com o movimento no extrato; a devolução fecha o item. */
export async function receber(perfil: PerfilSessao, pedidoId: string, e: { entrada: Record<string, PR.EntradaDoItem>; observacao: string }) {
  exigirGravar(perfil);
  const quem = await nomeDe(perfil);
  const agoraIso = new Date().toISOString();
  const r = await gravar(perfil, (doc) => PR.receberNoDocumento(doc, pedidoId, e.entrada, e.observacao, { agoraIso, novoId: novoIdMovimento, quem }));
  // Agenda (P-53): "Receber pedido" e "Salvar algo nesta tela", como contavam na tela antiga.
  await acaoFeita(perfil, "compras:receber", 1).catch(() => undefined);
  await acaoFeita(perfil, ACAO_GERAL, 1, new Date(), TELA).catch(() => undefined);
  return r;
}

export async function cancelar(perfil: PerfilSessao, pedidoId: string) {
  exigirGravar(perfil);
  const quem = await nomeDe(perfil);
  const r = await gravar(perfil, (doc) => PR.cancelarNoDocumento(doc, pedidoId, { agoraIso: new Date().toISOString(), quem }));
  await acaoFeita(perfil, ACAO_GERAL, 1, new Date(), TELA).catch(() => undefined);
  return r;
}