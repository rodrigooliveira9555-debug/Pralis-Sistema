import { ContagemEstoque as CE, PERMISSAO_EDITAR_PRODUTOS, PERMISSAO_VER_PRODUTOS, type PerfilSessao, type Resultado } from "@cicluz/shared";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import { pessoasAtivas } from "../agenda/grupos.repository.ts";
import { exigirPermissao, tem } from "../auth/permissoes.ts";
import { banco } from "../banco/conexao.ts";
import { ErroDominio } from "../erros.ts";
import { documento } from "../fichas/producao-produto.repository.ts";
import { agoraDaLoja } from "../producao/agendas.service.ts";
import { CHAVE_COMPRAS, gravarNoCompras, novoIdMovimento } from "../producao/compras-documento.ts";
import { catalogoAtivado } from "../produtos/produtos.repository.ts";
import { cadastroDosProdutos } from "./estoque.repository.ts";

// MER - Contagem de Estoque e MER - Grupo Mercadorias (o estoque por produto e o extrato), migração para React, entrega 13 (21/12/2026;
// sem migration). As conferências, os agendamentos, o saldo e os movimentos continuam no documento do Compras (cicluz-compras-v1), no
// formato de sempre: o recebimento do site antigo, a Produção e o Abastecimento mexem no mesmo estoque (P-102). O servidor grava com a
// trava, a versão nova e o histórico (gravarNoCompras, a peça do Abastecimento). As regras: servidor/shared/src/compras/contagem-estoque.ts.
// - Ver: quem vê compras e estoque. Agendar, contar e decidir: quem mexe com compras (como antes: quem abria o Compras gravava).
// - A contagem é cega no servidor: enquanto se conta, a resposta não leva o saldo do sistema.
const TELA_CONTAGEM = "#/saidas-mercadorias/estoques/compras-conferencias";
const exigirVer = (perfil: PerfilSessao) => exigirPermissao(perfil, PERMISSAO_VER_PRODUTOS, "Você não pode ver o estoque.");
const exigirGravar = (perfil: PerfilSessao) => exigirPermissao(perfil, PERMISSAO_EDITAR_PRODUTOS, "Você não pode agendar, contar nem decidir a contagem de estoque.");
const podeGravar = (perfil: PerfilSessao) => PERMISSAO_EDITAR_PRODUTOS.some((c) => tem(perfil, c));
const invalido = (mensagem: string, campo?: string) => new ErroDominio(mensagem, 400, "CONTAGEM_INVALIDA", campo ? { campo } : undefined);
const naoEncontrada = () => new ErroDominio("Esta conferência não existe mais.", 404, "NAO_ENCONTRADO");

type Doc = Record<string, unknown>;
const comoDoc = (v: unknown): Doc | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Doc) : null);
export const lerDocumento = async (empresaId: string) => comoDoc(await documento(empresaId, CHAVE_COMPRAS));

/**
 * O cadastro de cada produto no formato do site (os campos de `dados` espalhados) com o estado da loja ao lado: o da tabela, quando a
 * empresa já levou o catálogo ao servidor; senão o do documento (que já traz os dois juntos).
 */
export async function cadastrosDosProdutos(empresaId: string, doc: Doc | null): Promise<{ cadastro: Doc; estado: Doc | undefined }[]> {
  const estado = CE.estadoDoDocumento(doc);
  if (await catalogoAtivado(empresaId)) {
    return (await cadastroDosProdutos(empresaId)).map((l) => ({
      cadastro: { ...((l.dados ?? {}) as Doc), id: l.id, descricao: l.descricao, status: l.status, liberadoCompra: l.liberadoCompra, codigoInterno: l.codigoInterno, codigoBarras: l.codigoBarras, grupoId: l.grupoId, subgrupoId: l.subgrupoId, custo: l.custo },
      estado: estado.get(l.id)
    }));
  }
  return [...estado.values()].filter((p) => p["descricao"]).map((p) => ({ cadastro: p, estado: p }));
}
/** Os produtos com o estado da loja (o cadastro da tabela ou o do documento). */
export async function produtosDoEstoque(empresaId: string, doc: Doc | null): Promise<CE.ProdutoDoEstoque[]> {
  return (await cadastrosDosProdutos(empresaId, doc)).map((x) => CE.produtoDoEstoque(x.cadastro, x.estado));
}

/* ---------- Estoque por produto e extrato ---------- */
// O estoque não leva o custo nem os números de venda, compra e lucro dos 3 meses (ficam no cadastro, para quem edita produtos).
function semNumerosDaLoja(p: CE.ProdutoDoEstoque): Omit<CE.ProdutoDoEstoque, "custoUnitario" | "vendas3m" | "compras3m" | "lucro3m"> {
  const copia: Partial<CE.ProdutoDoEstoque> = { ...p };
  delete copia.custoUnitario;
  delete copia.vendas3m;
  delete copia.compras3m;
  delete copia.lucro3m;
  return copia as Omit<CE.ProdutoDoEstoque, "custoUnitario" | "vendas3m" | "compras3m" | "lucro3m">;
}
export async function obterEstoque(perfil: PerfilSessao): Promise<CE.EstoqueResposta> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  const todos = await produtosDoEstoque(empresaId, await lerDocumento(empresaId));
  return {
    produtos: todos
      .filter((p) => p.ativo)
      .sort((a, b) => a.descricao.localeCompare(b.descricao, "pt-BR"))
      .map((p) => ({ ...semNumerosDaLoja(p), situacao: CE.situacaoEstoque(p.saldo, p.estoqueMin, p.estoqueMax) }))
  };
}
export async function extrato(perfil: PerfilSessao, f: CE.ExtratoFiltro): Promise<{ movimentos: CE.MovimentoDoExtrato[]; produtos: { id: string; descricao: string }[]; pessoas: { id: string; nome: string }[] }> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  const doc = await lerDocumento(empresaId);
  const [produtos, pessoas] = await Promise.all([produtosDoEstoque(empresaId, doc), pessoasAtivas(empresaId)]);
  return {
    movimentos: CE.extratoDoDocumento(doc, f, CE.dataLonga),
    produtos: produtos.map((p) => ({ id: p.id, descricao: p.descricao })).sort((a, b) => a.descricao.localeCompare(b.descricao, "pt-BR")),
    pessoas
  };
}

/* ---------- Contagem de estoque ---------- */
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
const contar = (perfil: PerfilSessao, acao: string) => acaoFeita(perfil, acao, 1, new Date(), TELA_CONTAGEM).catch(() => undefined);

/** O agendador: cria as contagens vencidas (e, com `forcar`, a da data escolhida), congelando o saldo daquele momento. */
async function processar(perfil: PerfilSessao, instante: Date, forcar?: { agendaId: string; previsto: string }): Promise<number> {
  const empresaId = perfil.empresa.id;
  const doc = await lerDocumento(empresaId);
  if (!doc) return 0;
  const agora = agoraDaLoja(instante);
  // Sem nada para criar, nem trava nem grava (abrir a tela não vira versão nova do documento).
  const temVencida = CE.agendasDoDocumento(doc).some((a) => a.status === "ativa") && (Boolean(forcar) || CE.processarNoDocumento(doc, [], agora, { novoId: () => "" }).criadas > 0);
  if (!temVencida) return 0;
  let criadas = 0;
  await banco.transaction(async (tx) => {
    const produtos = await produtosDoEstoque(empresaId, doc);
    await gravarNoCompras(tx, perfil, (atual) => {
      // O saldo congelado é o do documento travado (o de agora), não o lido antes.
      const estado = CE.estadoDoDocumento(atual);
      const comSaldo = produtos.map((p) => ({ ...p, saldo: Number(estado.get(p.id)?.["saldo"]) || 0 }));
      const r = CE.processarNoDocumento(atual, comSaldo, agora, { novoId: novoIdMovimento }, forcar);
      criadas = r.criadas;
      return { doc: r.doc, entraram: r.criadas };
    });
  });
  return criadas;
}

export async function obterConferencias(perfil: PerfilSessao, instante = new Date()): Promise<CE.ConferenciasResposta> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  if (podeGravar(perfil)) await processar(perfil, instante);
  const doc = await lerDocumento(empresaId);
  const produtos = await produtosDoEstoque(empresaId, doc);
  const porId = new Map(produtos.map((p) => [p.id, p]));
  const custo = (id: string) => porId.get(id)?.custoUnitario ?? 0;
  const agendas = CE.agendasDoDocumento(doc);
  const conferencias = CE.conferenciasDoDocumento(doc);
  const agora = agoraDaLoja(instante);
  const usados = new Set(conferencias.flatMap((c) => c.itens.map((i) => i.produtoId)));
  return {
    agendas: agendas.filter((a) => a.status === "ativa").map((a) => ({ ...a, proximas: CE.proximasConferencias(a, conferencias, agora), resumo: CE.resumoDaRepeticao(a) })),
    conferencias: conferencias.map((c) => CE.conferenciaParaTela(c, agendas.find((a) => a.id === c.agendaId), custo)),
    produtos: produtos.filter((p) => p.ativo || usados.has(p.id)).map((p) => ({ id: p.id, descricao: p.descricao, unidade: p.unidade })),
    locaisDeVenda: [...new Set(produtos.flatMap((p) => p.locaisVenda))].sort((a, b) => a.localeCompare(b, "pt-BR")),
    podeEditar: podeGravar(perfil)
  };
}

async function pessoaAtiva(empresaId: string, id: string) {
  return (await pessoasAtivas(empresaId)).find((p) => p.id === id) ?? null;
}

export async function salvarAgenda(perfil: PerfilSessao, e: CE.AgendaConferenciaEntrada, id: string | null): Promise<{ id: string }> {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  if (e.responsavelId && !(await pessoaAtiva(empresaId, e.responsavelId))) throw invalido("Escolha quem conta.", "responsavelId");
  const produtos = await produtosDoEstoque(empresaId, await lerDocumento(empresaId));
  const r = await gravar(perfil, (doc) => CE.salvarAgendaNoDocumento(doc, e, id, produtos, ajuda()));
  await contar(perfil, "compras:agendar-contagem");
  return r;
}
export async function encerrarAgenda(perfil: PerfilSessao, id: string): Promise<{ id: string }> {
  exigirGravar(perfil);
  return gravar(perfil, (doc) => CE.encerrarAgendaNoDocumento(doc, id));
}
/** "Gerar a contagem agora": a contagem da data escolhida nasce já (simulação do agendador, que congela o saldo deste momento). */
export async function gerarAgora(perfil: PerfilSessao, agendaId: string, previsto: string, instante = new Date()): Promise<{ criadas: number }> {
  exigirGravar(perfil);
  const doc = await lerDocumento(perfil.empresa.id);
  const agenda = CE.agendasDoDocumento(doc).find((a) => a.id === agendaId && a.status === "ativa");
  if (!agenda) throw new ErroDominio("Este agendamento não existe mais.", 404, "NAO_ENCONTRADO");
  if (!CE.proximasConferencias(agenda, CE.conferenciasDoDocumento(doc), agoraDaLoja(instante), 400).some((o) => o.previsto === previsto))
    throw invalido("Esta data não está entre as próximas do agendamento.");
  return { criadas: await processar(perfil, instante, { agendaId, previsto }) };
}

export async function salvarContagem(perfil: PerfilSessao, id: string, e: CE.ContagemEntrada): Promise<CE.ResultadoContagem> {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  const doc = await lerDocumento(empresaId);
  if (!CE.conferenciasDoDocumento(doc).some((c) => c.id === id)) throw naoEncontrada();
  const nomes = new Map((await produtosDoEstoque(empresaId, doc)).map((p) => [p.id, p.descricao]));
  const r = await gravar(perfil, (d) => CE.salvarContagemNoDocumento(d, id, e, (pid) => nomes.get(pid) ?? "um produto", ajuda()));
  if (e.concluir) await contar(perfil, "compras:concluir-contagem");
  return r;
}

export async function aprovar(perfil: PerfilSessao, id: string, aprovadorId: string): Promise<{ ajustados: number }> {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  const doc = await lerDocumento(empresaId);
  const c = CE.conferenciasDoDocumento(doc).find((x) => x.id === id);
  if (!c) throw naoEncontrada();
  const pessoas = await pessoasAtivas(empresaId);
  if (aprovadorId && aprovadorId !== c.responsavelId && !pessoas.some((p) => p.id === aprovadorId)) throw invalido("Escolha quem aprova.", "aprovadorId");
  const produtos = await produtosDoEstoque(empresaId, doc);
  const custo = new Map(produtos.map((p) => [p.id, p.custoUnitario]));
  const conferente = pessoas.find((p) => p.id === c.responsavelId)?.nome ?? "Responsável não encontrado";
  const r = await gravar(perfil, (d) =>
    CE.aprovarNoDocumento(d, id, aprovadorId, { custoUnitario: (pid) => custo.get(pid) ?? 0, conferente, decididaPor: perfil.usuarioId, ...ajuda() })
  );
  await contar(perfil, "compras:aprovar-contagem");
  return r;
}
export async function recusar(perfil: PerfilSessao, id: string, aprovadorId: string, motivo: string): Promise<{ id: string }> {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  const c = CE.conferenciasDoDocumento(await lerDocumento(empresaId)).find((x) => x.id === id);
  if (!c) throw naoEncontrada();
  if (aprovadorId && aprovadorId !== c.responsavelId && !(await pessoaAtiva(empresaId, aprovadorId))) throw invalido("Escolha quem aprova.", "aprovadorId");
  return gravar(perfil, (d) => CE.recusarNoDocumento(d, id, aprovadorId, motivo, { agoraIso: new Date().toISOString(), decididaPor: perfil.usuarioId }));
}
