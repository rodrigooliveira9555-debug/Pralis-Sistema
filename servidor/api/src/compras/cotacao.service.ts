import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { cotacaoLinks, empresas } from "@cicluz/db/schema";
import { ACAO_GERAL, COMPRAS_GRAVAR, ContagemEstoque as CE, Cotacao as C, PedidoCompra as PC, type ChavePermissao, type PerfilSessao, type Resultado } from "@cicluz/shared";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import { exigirPermissao, tem } from "../auth/permissoes.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { cotacaoLinkExternoLigado } from "../env.ts";
import { ErroDominio } from "../erros.ts";
import { agoraDaLoja } from "../producao/agendas.service.ts";
import { comWhatsapp } from "../fornecedores/pessoais.ts";
import { gravarNoCompras, novoIdMovimento } from "../producao/compras-documento.ts";
import { cadastrosDosProdutos, lerDocumento } from "./estoque.service.ts";

// MER - Cotação por Fornecedor, Pedido Urgente e a página pública do fornecedor (migração para React, 22/12/2026; migration 0101; P-104).
// Regras: servidor/shared/src/compras/cotacao.ts. Tudo grava no documento do Compras com a trava, a versão nova e o histórico.
// - Ver: quem vê ou grava em Compras. Decidir, encerrar e pedir: quem grava em Compras (como o Pedido de Compra).
// - Quem pode gravar, ao abrir, fecha as cotações vencidas (antes era no aparelho) e registra os links que faltam.
// - Registrar a resposta do fornecedor: quem grava em Compras, com login (o que ele disse por telefone, por exemplo).
// - Página do fornecedor: só com COTACAO_LINK_EXTERNO=ligado (env.ts); desligada, nenhum link é registrado nem sai para a tela.
//   Sem login; o token do link é a autorização. Vale para responder até a cotação fechar e, depois, só para ver e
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
  if (!cotacaoLinkExternoLigado()) return;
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

/** Os links das abertas; com o acesso externo desligado, nenhum (ao ligar, a próxima abertura da tela registra os que faltam). */
const linksDe = (doc: Doc) => (cotacaoLinkExternoLigado() ? C.linksDasAbertas(doc, { novoToken }) : { doc, trocou: false, links: [] });
/** Com o acesso externo desligado, o link não sai do servidor: a tela não tem o que mostrar. */
export const semLink = <T extends { token: string }>(convites: T[]): T[] => (cotacaoLinkExternoLigado() ? convites : convites.map((c) => ({ ...c, token: "" })));

/** Fecha as vencidas e troca link antigo por um que abre a página pública. Só grava quando há o que fazer. */
async function acertar(quem: Quem, doc: Doc | null, a: C.Ajuda) {
  if (!doc) return;
  const { trocou, links } = linksDe(doc);
  const guardados = links.length ? new Set((await banco.select({ h: cotacaoLinks.tokenHash }).from(cotacaoLinks).where(eq(cotacaoLinks.empresaId, quem.empresa.id))).map((x) => x.h)) : new Set<string>();
  if (!trocou && !C.vencidas(doc, a.agoraMs) && links.every((l) => guardados.has(resumoDoToken(l.token)))) return;
  await banco.transaction(async (tx) => {
    let final: Doc = doc;
    await gravarNoCompras(tx, quem, (atual) => {
      const fechado = C.fecharVencidas(atual, a);
      const com = linksDe(fechado?.doc ?? atual);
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
    dados.rodadas.forEach((r) => { r.convites = semLink(r.convites.map((c) => ({ ...c, whatsapp: porId.get(c.id) ?? "" }))); });
  } else {
    // O link responde em nome do fornecedor: só quem pode comprar recebe.
    dados.rodadas.forEach((r) => r.convites.forEach((c) => { c.token = ""; }));
  }
  return {
    ...dados,
    fornecedores: PC.fornecedoresDoDocumento(doc).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")).map((f) => ({ id: f.id, nome: f.nome, motivo: PC.motivoNaoConvidavel(f) })),
    compraveis: compraveis(produtos).map((p) => ({ id: p.id, descricao: p.descricao, unidade: p.unidade, saldo: p.saldo, estoqueMin: p.estoqueMin, estoqueMax: p.estoqueMax, formas: PC.formasDePedir(p), formaPadrao: PC.formaPadraoDePedir(p) })),
    podeDecidir: decide,
    linkExterno: cotacaoLinkExternoLigado()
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

/* ---------- A resposta do fornecedor: pelo link dele (sem login) ou registrada por quem compra (com login) ---------- */
type Link = Quem & { empresa: { id: string; nome: string } };
/** Quem está mexendo, em qual convite, e com que nome entra no histórico do pedido. */
type Acesso = { quem: Link; chave: C.ChaveDoConvite; naoAchou: string; assina: (fornecedor: string) => string };
const LINK_INVALIDO = "Este link de cotação não existe ou venceu. Peça um novo link ao comprador.";
async function linkValido(token: string, instante: Date): Promise<Link> {
  const [l] = await banco
    .select({ empresaId: cotacaoLinks.empresaId, criadoPor: cotacaoLinks.criadoPor, nome: empresas.nome, ativa: empresas.ativo })
    .from(cotacaoLinks)
    .innerJoin(empresas, eq(empresas.id, cotacaoLinks.empresaId))
    .where(and(eq(cotacaoLinks.tokenHash, resumoDoToken(token)), gt(cotacaoLinks.expiraEm, instante)));
  if (!l || !l.ativa) throw new ErroDominio(LINK_INVALIDO, 404, "COTACAO_LINK_INVALIDO");
  return { usuarioId: l.criadoPor, empresa: { id: l.empresaId, nome: l.nome } };
}
async function pelaPagina(token: string, instante: Date): Promise<Acesso> {
  return { quem: await linkValido(token, instante), chave: token, naoAchou: LINK_INVALIDO, assina: (f) => f || "Fornecedor" };
}
function peloComprador(perfil: PerfilSessao, conviteId: string): Acesso {
  exigirPermissao(perfil, [...COMPRAS_GRAVAR], "Você não pode registrar a resposta do fornecedor.");
  return {
    quem: { usuarioId: perfil.usuarioId, empresa: { id: perfil.empresa.id, nome: perfil.empresa.nome } },
    chave: { conviteId },
    naoAchou: "Esta cotação não foi encontrada. Atualize a tela.",
    assina: (f) => `${perfil.nome} (registrou por ${f || "Fornecedor"})`
  };
}
async function ver(x: Acesso, instante: Date): Promise<C.PaginaDoFornecedor> {
  const { id, nome } = x.quem.empresa;
  const doc = await lerDocumento(id);
  const produtos = await produtosDe(id, doc);
  const p = C.paginaDoFornecedor(doc, x.chave, (y) => produtos.get(y), compraveis(produtos), nome, instante.getTime());
  if (!p) throw new ErroDominio(x.naoAchou, 404, "COTACAO_LINK_INVALIDO");
  return p;
}
async function mexer<T>(x: Acesso, instante: Date, mudar: (doc: Doc, chave: C.ChaveDoConvite, produtos: Map<string, Produto>, a: C.Ajuda) => Resultado<T>) {
  const [produtos, pagina] = [await produtosDe(x.quem.empresa.id, await lerDocumento(x.quem.empresa.id)), await ver(x, instante)];
  const a = ajuda(instante, x.assina(pagina.fornecedor));
  const valor = await gravar(x.quem, (doc) => mudar(doc, x.chave, produtos, a));
  return { valor, pagina: await ver(x, instante) };
}
const aResposta = (x: Acesso, r: C.RespostaDoFornecedor, i: Date) => mexer(x, i, (doc, k, p, a) => C.responder(doc, k, r, (id) => p.get(id), a));
const oAceite = (x: Acesso, produtoId: string, valor: number, i: Date) => mexer(x, i, (doc, k, _p, a) => C.aceitarContraproposta(doc, k, produtoId, valor, a));
const aSeparacao = (x: Acesso, quantidades: Record<string, number>, i: Date) => mexer(x, i, (doc, k, p, a) => C.registrarSeparacao(doc, k, quantidades, (id) => p.get(id), a));
const osProdutos = (x: Acesso, ids: string[], i: Date) => mexer(x, i, (doc, k, p, a) => C.marcarProdutosQueVende(doc, k, ids, new Set(compraveis(p).map((y) => y.id)), a));

// Pela página do fornecedor, sem login (só com o link externo ligado).
export const abrirPagina = async (token: string, i = new Date()) => ver(await pelaPagina(token, i), i);
export const responder = async (token: string, r: C.RespostaDoFornecedor, i = new Date()) => aResposta(await pelaPagina(token, i), r, i);
export const aceitarContraproposta = async (token: string, produtoId: string, valor: number, i = new Date()) => oAceite(await pelaPagina(token, i), produtoId, valor, i);
export const separar = async (token: string, quantidades: Record<string, number>, i = new Date()) => aSeparacao(await pelaPagina(token, i), quantidades, i);
export const vender = async (token: string, ids: string[], i = new Date()) => osProdutos(await pelaPagina(token, i), ids, i);

// Por quem compra, com login: o convite é achado pelo id, no documento da empresa da pessoa.
async function registrado<T>(perfil: PerfilSessao, r: Promise<T>): Promise<T> {
  const valor = await r;
  await acaoFeita(perfil, ACAO_GERAL, 1, new Date(), TELA).catch(() => undefined);
  return valor;
}
export const abrirResposta = async (perfil: PerfilSessao, conviteId: string, i = new Date()) => ver(peloComprador(perfil, conviteId), i);
export const registrarResposta = async (perfil: PerfilSessao, conviteId: string, r: C.RespostaDoFornecedor, i = new Date()) => registrado(perfil, aResposta(peloComprador(perfil, conviteId), r, i));
export const registrarAceite = async (perfil: PerfilSessao, conviteId: string, produtoId: string, valor: number, i = new Date()) => registrado(perfil, oAceite(peloComprador(perfil, conviteId), produtoId, valor, i));
export const registrarSeparacao = async (perfil: PerfilSessao, conviteId: string, quantidades: Record<string, number>, i = new Date()) => registrado(perfil, aSeparacao(peloComprador(perfil, conviteId), quantidades, i));
export const registrarProdutos = async (perfil: PerfilSessao, conviteId: string, ids: string[], i = new Date()) => registrado(perfil, osProdutos(peloComprador(perfil, conviteId), ids, i));
