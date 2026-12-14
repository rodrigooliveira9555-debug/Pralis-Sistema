import {
  PERMISSAO_VER_PRODUTOS,
  utensiliosPorCiclo,
  type ChavePermissao,
  type ComoSePede,
  type FichaResposta,
  type ItemDasFichas,
  type PapelProducao,
  type PerfilSessao,
  type RegraDoResumo,
  type SituacaoFicha,
  type UnidadeFicha
} from "@cicluz/shared";
import { exigirPermissao } from "../auth/permissoes.ts";
import { ErroDominio } from "../erros.ts";
import { listarBens } from "../patrimonio/patrimonio.repository.ts";
import { obterProduto } from "../produtos/produtos.repository.ts";
import { montarOpcoes } from "./como-se-pede.service.ts";
import { listarFabricados, obterRegra, processosDoProduto, regrasDaEmpresa, type LinhaRegra } from "./fichas.repository.ts";
import { extrasDaEmpresa } from "./producao-produto.service.ts";
import { estoquesDosProdutos, nomesDeLocais } from "./producao-produto.repository.ts";

// Ficha do Produto (Bloco B, plano docs/ficha-produto/estrutura-e-processos.md): o produto fabricado NASCE no cadastro de produtos (B1),
// que também grava o Como se pede (B3/B4, ver como-se-pede.service.ts). Aqui só se lê: a lista dos fabricados, a ficha de um produto e o
// resumo que a Produção usa. Ver = quem vê produtos ou a produção.
const PERMISSAO_VER_FICHAS: ChavePermissao[] = [...PERMISSAO_VER_PRODUTOS, "producao_visualizar", "producao_lancar"];
export const exigirVer = (perfil: PerfilSessao) => exigirPermissao(perfil, PERMISSAO_VER_FICHAS, "Você não tem acesso às fichas de produto.");

const numeroOuNulo = (v: string | null) => (v == null ? null : Number(v));
const horaCurta = (v: string | null) => (v ? v.slice(0, 5) : null);
const naoEncontrada = () => new ErroDominio("Produto não encontrado", 404, "NOT_FOUND");
const situacao = (v: string | null) => (v ?? "pendente") as SituacaoFicha;
const dia = (v: string | Date | null) => (v == null ? null : typeof v === "string" ? v.slice(0, 10) : v.toISOString().slice(0, 10));

export async function opcoes(perfil: PerfilSessao) {
  exigirVer(perfil);
  return montarOpcoes(perfil);
}

export async function listar(perfil: PerfilSessao): Promise<ItemDasFichas[]> {
  exigirVer(perfil);
  return (await listarFabricados(perfil.empresa.id)).map((p) => ({
    id: p.id,
    codigoInterno: p.codigoInterno,
    nome: p.nome,
    papel: p.papel as ItemDasFichas["papel"],
    situacaoFicha: p.situacaoFicha as ItemDasFichas["situacaoFicha"],
    prazoFicha: dia(p.prazoFicha),
    ativo: p.status === "ativo",
    temComoSePede: Boolean(p.temComoSePede)
  }));
}
/* ---------- Ler ---------- */
function comoSePedeDe(
  papel: PapelProducao,
  r: { regra: LinhaRegra; utensilios: { utensilioId: string; quantidade: string; unidade: string }[] },
  estoques: ComoSePede["estoquesHorario"] = [],
  processoIds: string[] = []
): ComoSePede {
  const regra = r.regra;
  return {
    papel,
    // Os processos do produto (0077); o produto de antes da lista tem só o do equipamento.
    processoIds: processoIds.length ? processoIds : regra.processoId ? [regra.processoId] : [],
    processoId: regra.processoId,
    montagem: Boolean(!regra.equipamentoId && regra.baseDoEstoque != null),
    equipamentoId: regra.equipamentoId,
    utensilios: r.utensilios.map((u) => ({ utensilioId: u.utensilioId, quantidade: Number(u.quantidade), unidade: (u.unidade === "kg" ? "kg" : "un") as UnidadeFicha })),
    capacidadeHora: numeroOuNulo(regra.capacidadeHora),
    baseDoEstoque: regra.baseDoEstoque,
    baseProdutoId: regra.baseProdutoId,
    unidade: (regra.unidade === "kg" ? "kg" : "un") as UnidadeFicha,
    minimo: numeroOuNulo(regra.minimo),
    utensilioPadraoId: regra.utensilioPadraoId,
    multiplo: regra.multiplo,
    maximo: numeroOuNulo(regra.maximo),
    modelo: (regra.modelo ?? null) as ComoSePede["modelo"],
    modoEstoque: (regra.modoEstoque ?? null) as ComoSePede["modoEstoque"],
    pedidoLoja: numeroOuNulo(regra.pedidoLoja),
    diasLoja: [...(regra.diasLoja ?? [])].sort((a, b) => a - b),
    horarioLoja: horaCurta(regra.horarioLoja),
    janelaInicio: horaCurta(regra.janelaInicio),
    janelaFim: horaCurta(regra.janelaFim),
    horarioLimite: horaCurta(regra.horarioLimite),
    estoquesHorario: estoques
  };
}

export async function obter(perfil: PerfilSessao, produtoId: string): Promise<FichaResposta> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  const [linha, regra, ligacoes, processoIds] = await Promise.all([obterProduto(empresaId, produtoId), obterRegra(empresaId, produtoId), estoquesDosProdutos(empresaId), processosDoProduto(empresaId, produtoId)]);
  if (!linha || linha.produto.origem !== "fabricado") throw naoEncontrada();
  const p = linha.produto;
  const papel = (p.papelProducao ?? "final") as PapelProducao;
  const estoques = ligacoes.filter((x) => x.ligacao.produtoId === produtoId).map((x) => ({ estoqueId: x.estoque.id, quantidadePadrao: x.ligacao.quantidadePadrao == null ? null : Number(x.ligacao.quantidadePadrao), horarioLimite: horaCurta(x.ligacao.horarioLimite) }));
  return {
    produto: { id: p.id, codigoInterno: p.codigoInterno, nome: p.nome, papel, situacaoFicha: situacao(p.situacaoFicha), prazoFicha: dia(p.prazoFicha), versao: p.versao },
    comoSePede: regra ? comoSePedeDe(papel, regra, estoques, processoIds) : null,
    versaoRegra: regra?.regra.versao ?? null
  };
}

/* ---------- Resumo para a Produção (passo 5): a regra de pedido de cada fabricado, pronta para o motor ---------- */
export async function resumo(perfil: PerfilSessao): Promise<RegraDoResumo[]> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  const [{ regras, utensilios }, bens, extras, nomesDosLocais] = await Promise.all([regrasDaEmpresa(empresaId), listarBens(empresaId), extrasDaEmpresa(empresaId), nomesDeLocais(empresaId)]);
  const paraFicha = bens.map((x) => ({ id: x.bem.id, dados: (x.bem.dados ?? {}) as Record<string, unknown> }));
  const regraDe = new Map(regras.map((x) => [x.produto.id, x.regra]));
  return regras.map(({ produto, regra: propria }): RegraDoResumo => {
    // Montado com a base feita na hora: mínimo, múltiplos e unidade são os da base AGORA (antes ficava a cópia do dia em que a ficha
    // do montado foi salva, e a base podia ter mudado).
    const base = !propria.equipamentoId && propria.baseDoEstoque === false && propria.baseProdutoId ? regraDe.get(propria.baseProdutoId) : undefined;
    const regra = base ? { ...propria, minimo: base.minimo, multiplo: base.multiplo, unidade: base.unidade } : propria;
    const doPadrao = utensilios.find((u) => u.produtoId === produto.id && u.utensilioId === regra.utensilioPadraoId);
    const equipamento = paraFicha.find((b) => b.id === regra.equipamentoId);
    return {
      produtoId: produto.id,
      nome: produto.nome,
      papel: (produto.papel ?? "final") as RegraDoResumo["papel"],
      situacaoFicha: situacao(produto.situacao),
      montagem: !regra.equipamentoId && regra.baseDoEstoque != null,
      baseDoEstoque: regra.baseDoEstoque,
      baseProdutoId: regra.baseProdutoId,
      equipamentoId: regra.equipamentoId,
      unidade: regra.unidade as UnidadeFicha,
      minimo: numeroOuNulo(regra.minimo),
      multiplo: regra.multiplo,
      maximo: numeroOuNulo(regra.maximo),
      utensilioPadraoId: regra.utensilioPadraoId,
      porUtensilio: doPadrao ? Number(doPadrao.quantidade) : null,
      utensiliosPorCiclo: equipamento && regra.utensilioPadraoId ? utensiliosPorCiclo(equipamento, regra.utensilioPadraoId, paraFicha) : null,
      capacidadeHora: numeroOuNulo(regra.capacidadeHora),
      modelo: regra.modelo as RegraDoResumo["modelo"],
      modoEstoque: regra.modoEstoque as RegraDoResumo["modoEstoque"],
      pedidoLoja: numeroOuNulo(regra.pedidoLoja),
      setorResponsavelId: produto.setorResponsavelId,
      setorResponsavelNome: produto.setorResponsavelId ? (nomesDosLocais.get(produto.setorResponsavelId) ?? null) : null,
      producao: extras.porProduto.get(produto.id)?.producao ?? null,
      versaoProducao: extras.porProduto.get(produto.id)?.versao ?? null,
      estoquesHorario: extras.estoquesPorProduto.get(produto.id) ?? []
    };
  });
}
