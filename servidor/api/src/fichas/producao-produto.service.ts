import { randomUUID } from "node:crypto";
import {
  conferirQuantidade,
  type EstoqueHorario,
  type EstoqueHorarioDoProduto,
  type EstoqueHorarioEntrada,
  type FichaEtapa1,
  type PerfilSessao,
  type ProducaoDoProduto
} from "@cicluz/shared";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { conflito, ErroDominio } from "../erros.ts";
import { exigirEditarProdutos } from "../produtos/produtos.service.ts";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import { obterRegra } from "./fichas.repository.ts";
import {
  atualizarEstoqueHorario,
  atualizarProducao,
  documento,
  estoquesDosProdutos,
  inserirEstoqueHorario,
  inserirProducao,
  listarEstoquesHorario,
  localExiste,
  obterEstoqueHorario,
  producaoDaEmpresa,
  producaoDoProduto,
  produtosDoEstoque,
  produtosSemQuantidade,
  travarJanelas,
  trazerDoDocumento,
  trocarEstoquesDoProduto,
  type LinhaEstoqueHorario,
  type LinhaProducao
} from "./producao-produto.repository.ts";

// MER - Produção do Produto (plano React, item 2, 0028) e estoques de horário (documento da Ficha 8.3, 0029).
// Quem pode (adotado, a confirmar com o Rodrigo): ver = quem vê as fichas; gravar = quem altera produtos (como a Ficha).
const invalido = (mensagem: string, campo: string) => new ErroDominio(mensagem, 400, "PRODUCAO_INVALIDA", { campo });
const hora = (v: string | null) => (v ? v.slice(0, 5) : null);
const alterado = () => conflito("Outra pessoa alterou este cadastro enquanto você editava. Feche e abra de novo para ver a versão atual.", "CADASTRO_ALTERADO");

/* ---------- Estoques de horário (Configuração de estoque) ---------- */
const doEstoque = (l: LinhaEstoqueHorario, produtos = 0): EstoqueHorario => ({
  id: l.id, nome: l.nome, janelaInicio: hora(l.janelaInicio)!, janelaFim: hora(l.janelaFim)!, forma: l.forma as EstoqueHorario["forma"],
  regraSobra: l.regraSobra as EstoqueHorario["regraSobra"], ativo: l.ativo, versao: l.versao, produtos
});
export async function listarEstoques(perfil: PerfilSessao): Promise<EstoqueHorario[]> {
  return (await listarEstoquesHorario(perfil.empresa.id)).map((x) => doEstoque(x.estoque, Number(x.produtos)));
}
/** Duas janelas [início, fim) se cruzam? (6h–9h e 9h–11h não se cruzam.) */
const cruzam = (a: { janelaInicio: string; janelaFim: string }, b: { janelaInicio: string; janelaFim: string }) => a.janelaInicio < b.janelaFim && b.janelaInicio < a.janelaFim;
const nomeEmUso = (e: unknown) => {
  const pg = ((e as { cause?: unknown })?.cause ?? e) as { code?: string; constraint?: string };
  if (pg?.code === "23505" && pg.constraint === "estoques_horario_nome_uq") throw conflito("Já existe um estoque de horário com este nome.", "NOME_EM_USO");
  throw e;
};
export async function criarEstoque(perfil: PerfilSessao, e: EstoqueHorarioEntrada): Promise<EstoqueHorario> {
  exigirEditarProdutos(perfil);
  const id = "eh-" + randomUUID();
  await banco.transaction((tx) => inserirEstoqueHorario(tx, {
    empresaId: perfil.empresa.id, id, nome: e.nome, janelaInicio: e.janelaInicio, janelaFim: e.janelaFim, forma: e.forma, regraSobra: e.regraSobra, ativo: e.ativo,
    criadoPor: perfil.usuarioId, atualizadoPor: perfil.usuarioId
  })).catch(nomeEmUso);
  return doEstoque((await obterEstoqueHorario(perfil.empresa.id, id))!);
}
export async function editarEstoque(perfil: PerfilSessao, id: string, e: EstoqueHorarioEntrada, versao: number): Promise<EstoqueHorario> {
  exigirEditarProdutos(perfil);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    await travarJanelas(tx, empresaId);
    const atual = await obterEstoqueHorario(empresaId, id, tx);
    if (!atual) throw new ErroDominio("Estoque de horário não encontrado", 404, "NOT_FOUND");
    // EH.04: virou automático (pedido fixo diário)? Todo produto ligado precisa da quantidade fixa; senão a Ficha dele não salvaria mais.
    if (e.forma === "automatico" && atual.forma !== "automatico") {
      const faltam = await produtosSemQuantidade(tx, empresaId, id);
      if (faltam.length) throw invalido(`Para virar automático, informe antes a quantidade fixa diária na Ficha de: ${faltam.join(", ")}.`, "forma");
    }
    // Mudou a janela: os produtos deste estoque não podem ficar com janelas que se cruzam com os outros estoques deles.
    if (e.janelaInicio !== hora(atual.janelaInicio) || e.janelaFim !== hora(atual.janelaFim)) {
      const produtos = new Set(await produtosDoEstoque(tx, empresaId, id));
      const outros = (await estoquesDosProdutos(empresaId, tx)).filter((x) => produtos.has(x.ligacao.produtoId) && x.estoque.id !== id);
      const choque = outros.find((x) => cruzam(e, { janelaInicio: hora(x.estoque.janelaInicio)!, janelaFim: hora(x.estoque.janelaFim)! }));
      if (choque) throw invalido(`Com esta janela, um produto deste estoque fica com a janela cruzando a de ${choque.estoque.nome}.`, "janelaInicio");
    }
    if (!(await atualizarEstoqueHorario(tx, empresaId, id, versao, { ...e, atualizadoPor: perfil.usuarioId }))) throw alterado();
  }).catch(nomeEmUso);
  return doEstoque((await obterEstoqueHorario(empresaId, id))!);
}

/**
 * E1.32 na Ficha: confere os estoques escolhidos e grava a ligação (só no modelo 3; nos outros, tira). `regra` é o pedido já conferido
 * (no montado, o mínimo herdado da base), para a quantidade fixa diária respeitar o mínimo e os múltiplos de verdade (EH.04).
 */
export async function gravarEstoquesDaFicha(
  tx: TransacaoBanco,
  empresaId: string,
  produtoId: string,
  f: FichaEtapa1,
  regra: { minimo: number | null; multiplo: boolean; maximo: number | null }
) {
  await travarJanelas(tx, empresaId);
  const itens = f.papel === "final" && f.modelo === "estoque_horario" ? f.estoquesHorario : [];
  for (const i of itens) {
    const aviso = conferirQuantidade(i.quantidadePadrao, regra);
    if (aviso) throw new ErroDominio(aviso.replace("A quantidade", "A quantidade fixa diária"), 400, "FICHA_INVALIDA", { campo: "estoquesHorario" });
  }
  const atuais = new Set((await estoquesDosProdutos(empresaId, tx)).filter((x) => x.ligacao.produtoId === produtoId).map((x) => x.estoque.id));
  const escolhidos: { nome: string; janelaInicio: string; janelaFim: string }[] = [];
  for (const i of itens) {
    const e = await obterEstoqueHorario(empresaId, i.estoqueId, tx);
    if (!e || (!e.ativo && !atuais.has(e.id))) throw new ErroDominio("Um dos estoques de horário não existe mais ou está inativo.", 400, "FICHA_INVALIDA", { campo: "estoquesHorario" });
    // EH.04: no estoque automático (pedido fixo diário) a quantidade fixa é obrigatória.
    if (e.forma === "automatico" && i.quantidadePadrao == null) throw new ErroDominio(`Informe a quantidade fixa diária de ${e.nome} (pedido automático).`, 400, "FICHA_INVALIDA", { campo: "estoquesHorario" });
    const janela = { nome: e.nome, janelaInicio: hora(e.janelaInicio)!, janelaFim: hora(e.janelaFim)! };
    const choque = escolhidos.find((x) => cruzam(x, janela));
    // EH.02: as janelas do mesmo produto não se sobrepõem.
    if (choque) throw new ErroDominio(`As janelas de ${choque.nome} e ${e.nome} se cruzam: o mesmo produto não pode ter dois estoques ao mesmo tempo.`, 400, "FICHA_INVALIDA", { campo: "estoquesHorario" });
    escolhidos.push(janela);
  }
  await trocarEstoquesDoProduto(tx, empresaId, produtoId, itens);
}

/* ---------- Leitura para a Ficha e para o resumo da Produção ---------- */
const doProduto = (l: LinhaProducao): ProducaoDoProduto => ({
  localProducaoId: l.localProducaoId, localEstoqueId: l.localEstoqueId, conferencia: l.conferencia as ProducaoDoProduto["conferencia"],
  porUnidade: (l.porUnidade ?? {}) as ProducaoDoProduto["porUnidade"]
});
export async function extrasDaEmpresa(empresaId: string) {
  // Cópia única do documento antigo, só do que ainda não está na tabela (a Produção lê daqui em diante).
  await trazerDoDocumento(empresaId);
  const [producao, estoques] = await Promise.all([producaoDaEmpresa(empresaId), estoquesDosProdutos(empresaId)]);
  const porProduto = new Map(producao.map((l) => [l.produtoId, { producao: doProduto(l), versao: l.versao }]));
  const estoquesPorProduto = new Map<string, EstoqueHorarioDoProduto[]>();
  for (const { ligacao, estoque } of estoques) {
    const lista = estoquesPorProduto.get(ligacao.produtoId) ?? [];
    lista.push({
      estoqueId: estoque.id, nome: estoque.nome, janelaInicio: hora(estoque.janelaInicio)!, janelaFim: hora(estoque.janelaFim)!,
      forma: estoque.forma as EstoqueHorarioDoProduto["forma"], regraSobra: estoque.regraSobra as EstoqueHorarioDoProduto["regraSobra"], ativo: estoque.ativo,
      quantidadePadrao: ligacao.quantidadePadrao == null ? null : Number(ligacao.quantidadePadrao), horarioLimite: hora(ligacao.horarioLimite)
    });
    estoquesPorProduto.set(ligacao.produtoId, lista);
  }
  return { porProduto, estoquesPorProduto };
}

/* ---------- Gravar a Produção do Produto ---------- */
type LocalProducaoDoc = { id?: unknown; ativo?: unknown };
type EmpresaDoc = { id?: unknown };
export async function salvarProducao(perfil: PerfilSessao, produtoId: string, p: ProducaoDoProduto, versao: number | null) {
  exigirEditarProdutos(perfil);
  const empresaId = perfil.empresa.id;
  if (!(await obterRegra(empresaId, produtoId))) throw invalido("Faça antes a Etapa 1 da Ficha do Produto (como se pede).", "produtoId");
  const atual = await producaoDoProduto(empresaId, produtoId);
  // A cozinha tem de existir em MER - Locais de Produção e estar ativa (a que já estava escolhida continua valendo).
  if (p.localProducaoId) {
    const doc = (await documento(empresaId, "cicluz-producao-v1")) as { locaisProducao?: unknown } | null;
    const lp = ((Array.isArray(doc?.locaisProducao) ? doc.locaisProducao : []) as LocalProducaoDoc[]).find((l) => l.id === p.localProducaoId);
    if (!lp) throw invalido("O local de produção escolhido não existe mais.", "localProducaoId");
    if (lp.ativo === false && atual?.localProducaoId !== p.localProducaoId) throw invalido("O local de produção escolhido está inativo.", "localProducaoId");
  }
  if (p.localEstoqueId && p.localEstoqueId !== atual?.localEstoqueId && !(await localExiste(empresaId, p.localEstoqueId))) throw invalido("O local do estoque não está na árvore de áreas e setores.", "localEstoqueId");
  // Por unidade: só empresas de Configurações › Empresa; a regra vazia (igual à Ficha e ao produto) não é guardada.
  const compras = (await documento(empresaId, "cicluz-compras-v1")) as { empresas?: unknown; empresa?: unknown } | null;
  const empresas = new Set(((Array.isArray(compras?.empresas) ? compras.empresas : compras?.empresa ? [{ id: "emp-matriz" }] : []) as EmpresaDoc[]).map((e) => String(e.id)));
  const porUnidade = Object.fromEntries(Object.entries(p.porUnidade).filter(([id, u]) => empresas.has(id) && (u.comEstoque !== null || u.conferencia)));
  const dados = { localProducaoId: p.localProducaoId, localEstoqueId: p.localEstoqueId, conferencia: p.conferencia, porUnidade, atualizadoPor: perfil.usuarioId };
  await banco.transaction(async (tx) => {
    if (versao == null) {
      if (!(await inserirProducao(tx, { empresaId, produtoId, ...dados }))) throw alterado();
    } else if (!(await atualizarProducao(tx, empresaId, produtoId, versao, dados))) throw alterado();
  });
  const salvo = await producaoDoProduto(empresaId, produtoId);
  // Ação de tela da Agenda "Editar produto da produção" (antes contada pela tela antiga).
  await acaoFeita(perfil, "producao:configurar-produto", 1).catch(() => undefined);
  return { producao: doProduto(salvo!), versao: salvo!.versao };
}
