import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { cotacaoLinks, empresas } from "@cicluz/db/schema";
import { ACAO_GERAL, COMPRAS_GRAVAR, ContagemEstoque as CE, Cotacao as C, PedidoCompra as PC, type ChavePermissao, type PerfilSessao, type Resultado } from "@cicluz/shared";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import { exigirPermissao, tem } from "../auth/permissoes.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { ErroDominio } from "../erros.ts";
import { agoraDaLoja } from "../producao/agendas.service.ts";
import { comWhatsapp } from "../fornecedores/pessoais.ts";
import { gravarNoCompras, novoIdMovimento } from "../producao/compras-documento.ts";
import { cadastrosDosProdutos, lerDocumento } from "./estoque.service.ts";

// MER - Cotação por Fornecedor, Pedido Urgente e a página pública do fornecedor (migração para React, 22/12/2026; migration 0101; P-104).
// Regras: servidor/shared/src/compras/cotacao.ts. Tudo grava no documento do Compras com a trava, a versão nova e o histórico.
// - Ver: quem vê ou grava em Compras. Decidir, encerrar e pedir: quem grava em Compras (como o Pedido de Compra).
// - Quem pode gravar, ao abrir, fecha as cotações vencidas (antes era no aparelho) e registra os links que faltam.
// - Página do fornecedor: sem login; o token do link é a autorização. Vale para responder até a cotação fechar e, depois, só para ver e
//   ajustar o pedido comprado, por 30 dias. O banco guarda só o resumo do token. Não sai dado de outro fornecedor nem contato de ninguém.
const VER: readonly ChavePermissao[] = ["compras_visualizar", ...COMPRAS_GRAVAR];
const TELA = "#/saidas-mercadorias/lancamentos/compras-cotacao";
const podeGravar = (perfil: PerfilSessao) => COMPRAS_GRAVAR.some((c) => tem(perfil, c));
const exigirGravar = (perfil: PerfilSessao) => exigirPermissao(perfil, [...COMPRAS_GRAVAR], "Você não pode decidir cotações.");
const invalido = (mensagem: string) => new ErroDominio(mensagem, 400, "COTACAO_INVALIDA");
type Doc = Record<string, unknown>;
type Produto = PC.CadastroDoPedido & CE.ProdutoDoEstoque;
type Quem = { usuarioId: string; empresa: { id: string } };

export const resumoDoToken = (token: string) => createHash("sha256").update(token).digest("hex");
export const novoToken = () => "tk-" + randomBytes(18).toString("base64url");
const ajuda = (instante: Date, quem: string): C.Ajuda => ({ agoraIso: instante.toISOString(), agoraMs: instante.getTime(), hoje: agoraDaLoja(instante).data, novoId: novoIdMovimento, novoToken, quem });

async function produtosDe(empresaId: string, doc: Doc | null): Promise<Map<string, Produto>> {
  return new Map((await cadastrosDosProdutos(empresaId, doc)).map((x) => { const e = CE.produtoDoEstoque(x.cadastro, x.estado); return [e.id, { ...x.cadastro, ...e } as Produto]; }));
}
const compraveis = (produtos: Map<string, Produto>) => [...produtos.values()].filter((p) => p.ativo && p.liberadoCompra).sort((a, b) => a.descricao.localeCompare(b.descricao, "pt-BR"));

/** Guarda o resumo do link de cada convite das cotações abertas (o que já existe fica). Dentro da transação de quem gravou o documento. */
export async function registrarLinks(tx: TransacaoBanco, quem: Quem, doc: Doc) {
  const { links } = C.linksDasAbertas(doc, { novoToken });
  if (!links.length) return;
  await tx
    .insert(cotacaoLinks)
    .values(links.map((l) => ({ tokenHash: resumoDoToken(l.token), empresaId: quem.empresa.id, conviteId: l.conviteId, rodadaId: l.rodadaId, criadoPor: quem.usuarioId, expiraEm: new Date(l.expiraEm) })))
    .onConflictDoNothing();
}

/** Grava uma mudança da cotação e os links novos. mudar devolve o erro de regra ou o documento novo. */
async function gravar<T>(quem: Quem, mudar: (doc: Doc) => Resultado<T>): Promise<T> {
  let valor!: T;
  await banco.transaction(async (tx) => {
    let novo: Doc | undefined;
    await gravarNoCompras(tx, quem, (doc) => {
      const r = mudar(doc);
      if (!r.ok) throw invalido(r.erro);
      valor = r.valor;
      novo = r.doc;
      return { doc: r.doc, entraram: 1 };
    });
    await registrarLinks(tx, quem, novo!);
  });
  return valor;
}

/** Fecha as vencidas e troca link antigo por um que abre a página pública. Só grava quando há o que fazer. */
async function acertar(quem: Quem, doc: Doc | null, a: C.Ajuda) {
  if (!doc) return;
  const { trocou, links } = C.linksDasAbertas(doc, { novoToken });
  const guardados = links.length ? new Set((await banco.select({ h: cotacaoLinks.tokenHash }).from(cotacaoLinks).where(eq(cotacaoLinks.empresaId, quem.empresa.id))).map((x) => x.h)) : new Set<string>();
  if (!trocou && !C.vencidas(doc, a.agoraMs) && links.every((l) => guardados.has(resumoDoToken(l.token)))) return;
  await banco.transaction(async (tx) => {
    let final: Doc = doc;
    await gravarNoCompras(tx, quem, (atual) => {
      const fechado = C.fecharVencidas(atual, a);
      const com = C.linksDasAbertas(fechado?.doc ?? atual, { novoToken });
      final = com.doc;
      return { doc: com.doc, entraram: fechado || com.trocou ? 1 : 0 };
    });
    await registrarLinks(tx, quem, final);
  });
}

export async function obterCotacao(perfil: PerfilSessao, instante = new Date()): Promise<C.CotacaoResposta> {
  exigirPermissao(perfil, [...VER], "Você não pode ver as cotações.");
  const empresaId = perfil.empresa.id;
  const decide = podeGravar(perfil);
  let doc = await lerDocumento(empresaId);
  if (decide) {
    await acertar(perfil, doc, ajuda(instante, perfil.nome));
    doc = await lerDocumento(empresaId);
  }
  const produtos = await produtosDe(empresaId, doc);
  const dados = C.cotacaoDoDocumento(doc, (id) => produtos.get(id));
  if (decide) {
    // O número do fornecedor (cifrado no servidor) só vai para quem pode mandar o link a ele.
    const todos = await comWhatsapp(empresaId, doc, dados.rodadas.flatMap((r) => r.convites));
    const porId = new Map(todos.map((c) => [c.id, c.whatsapp]));
    dados.rodadas.forEach((r) => r.convites.forEach((c) => { c.whatsapp = porId.get(c.id) ?? ""; }));
  } else {
    // O link responde em nome do fornecedor: só quem pode comprar recebe.
    dados.ofertas.forEach((o) => { o.token = ""; });
    dados.rodadas.forEach((r) => r.convites.forEach((c) => { c.token = ""; }));
  }
  return {
    ...dados,
    fornecedores: PC.fornecedoresDoDocumento(doc).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")).map((f) => ({ id: f.id, nome: f.nome, motivo: PC.motivoNaoConvidavel(f) })),
    compraveis: compraveis(produtos).map((p) => ({ id: p.id, descricao: p.descricao, unidade: p.unidade, saldo: p.saldo, estoqueMin: p.estoqueMin, estoqueMax: p.estoqueMax, formas: PC.formasDePedir(p), formaPadrao: PC.formaPadraoDePedir(p) })),
    podeDecidir: decide
  };
}

/** Agenda (P-53): o ato conta para a tarefa ligada à tela, como contava na tela antiga. */
async function contar(perfil: PerfilSessao, acao: string) {
  await acaoFeita(perfil, acao, 1).catch(() => undefined);
  await acaoFeita(perfil, ACAO_GERAL, 1, new Date(), TELA).catch(() => undefined);
}
export async function aceitar(perfil: PerfilSessao, conviteId: string, e: { produtoId: string; valor: number; quantidade: number | null; reajustar: boolean }, instante = new Date()) {
  exigirGravar(perfil);
  const a = ajuda(instante, perfil.nome);
  await gravar(perfil, (doc) => C.aceitarOferta(doc, conviteId, e.produtoId, e, a));
  await contar(perfil, "compras:aceitar-oferta");
  return obterCotacao(perfil, instante);
}
export async function contrapropor(perfil: PerfilSessao, conviteId: string, produtoId: string, valor: number, instante = new Date()) {
  exigirGravar(perfil);
  const a = ajuda(instante, perfil.nome);
  await gravar(perfil, (doc) => C.contrapropor(doc, conviteId, produtoId, valor, a));
  return obterCotacao(perfil, instante);
}
export async function encerrar(perfil: PerfilSessao, rodadaId: string, instante = new Date()) {
  exigirGravar(perfil);
  const a = ajuda(instante, perfil.nome);
  await gravar(perfil, (doc) => C.encerrarRodada(doc, rodadaId, a));
  await contar(perfil, "compras:encerrar-cotacao");
  return obterCotacao(perfil, instante);
}
export async function encerrarSolicitacao(perfil: PerfilSessao, solicitacaoId: string, instante = new Date()) {
  exigirGravar(perfil);
  await gravar(perfil, (doc) => C.encerrarSolicitacao(doc, solicitacaoId));
  return obterCotacao(perfil, instante);
}
export async function pedirUrgente(perfil: PerfilSessao, p: C.PedidoUrgente, instante = new Date()) {
  exigirGravar(perfil);
  const a = ajuda(instante, perfil.nome);
  const produtos = await produtosDe(perfil.empresa.id, await lerDocumento(perfil.empresa.id));
  const r = await gravar(perfil, (doc) => C.pedidoUrgente(doc, p, (id) => produtos.get(id), perfil.colaboradorId ?? "", a));
  await contar(perfil, "compras:pedido-urgente");
  return { ...r, cotacao: await obterCotacao(perfil, instante) };
}

/* ---------- A página do fornecedor (sem login) ---------- */
type Link = Quem & { empresa: { id: string; nome: string } };
async function linkValido(token: string, instante: Date): Promise<Link> {
  const [l] = await banco
    .select({ empresaId: cotacaoLinks.empresaId, criadoPor: cotacaoLinks.criadoPor, nome: empresas.nome, ativa: empresas.ativo })
    .from(cotacaoLinks)
    .innerJoin(empresas, eq(empresas.id, cotacaoLinks.empresaId))
    .where(and(eq(cotacaoLinks.tokenHash, resumoDoToken(token)), gt(cotacaoLinks.expiraEm, instante)));
  if (!l || !l.ativa) throw new ErroDominio("Este link de cotação não existe ou venceu. Peça um novo link ao comprador.", 404, "COTACAO_LINK_INVALIDO");
  return { usuarioId: l.criadoPor, empresa: { id: l.empresaId, nome: l.nome } };
}
export async function abrirPagina(token: string, instante = new Date()): Promise<C.PaginaDoFornecedor> {
  const link = await linkValido(token, instante);
  const doc = await lerDocumento(link.empresa.id);
  const produtos = await produtosDe(link.empresa.id, doc);
  const p = C.paginaDoFornecedor(doc, token, (id) => produtos.get(id), compraveis(produtos), link.empresa.nome, instante.getTime());
  if (!p) throw new ErroDominio("Este link de cotação não existe ou venceu. Peça um novo link ao comprador.", 404, "COTACAO_LINK_INVALIDO");
  return p;
}
async function daPagina<T>(token: string, instante: Date, mudar: (doc: Doc, produtos: Map<string, Produto>, a: C.Ajuda) => Resultado<T>) {
  const link = await linkValido(token, instante);
  const antes = await lerDocumento(link.empresa.id);
  const [produtos, pagina] = [await produtosDe(link.empresa.id, antes), await abrirPagina(token, instante)];
  const a = ajuda(instante, pagina.fornecedor || "Fornecedor");
  const valor = await gravar(link, (doc) => mudar(doc, produtos, a));
  return { valor, pagina: await abrirPagina(token, instante) };
}
export const responder = (token: string, r: C.RespostaDoFornecedor, instante = new Date()) => daPagina(token, instante, (doc, p, a) => C.responder(doc, token, r, (id) => p.get(id), a));
export const aceitarContraproposta = (token: string, produtoId: string, valor: number, instante = new Date()) => daPagina(token, instante, (doc, _p, a) => C.aceitarContraproposta(doc, token, produtoId, valor, a));
export const separar = (token: string, quantidades: Record<string, number>, instante = new Date()) => daPagina(token, instante, (doc, p, a) => C.registrarSeparacao(doc, token, quantidades, (id) => p.get(id), a));
export const vender = (token: string, ids: string[], instante = new Date()) => daPagina(token, instante, (doc, p, a) => C.marcarProdutosQueVende(doc, token, ids, new Set(compraveis(p).map((x) => x.id)), a));
