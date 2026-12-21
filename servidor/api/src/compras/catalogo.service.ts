import {
  PERMISSAO_EDITAR_PRODUTOS,
  PERMISSAO_VER_PRODUTOS,
  RelatorioProducao,
  decidirVinculoNoDocumento,
  definirPrecoBaseNoDocumento,
  inicioDoPeriodo,
  precoBaseVigente,
  precosBaseDoDocumento,
  registrosDeCompra,
  resumoDoHistorico,
  versoesDoPrecoBase,
  vincularNoDocumento,
  vinculosDoDocumento,
  type CatalogoResposta,
  type DecisaoVinculo,
  type FornecedorDoCatalogo,
  type HistoricoResposta,
  type PerfilSessao,
  type PrecoBaseEntrada,
  type ProdutoDoCatalogo,
  type Resultado,
  type VersaoPrecoBase,
  type Vinculo,
  type VinculoEntrada,
} from "@cicluz/shared";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import { exigirPermissao, tem } from "../auth/permissoes.ts";
import { banco } from "../banco/conexao.ts";
import { ErroDominio } from "../erros.ts";
import { documento } from "../fichas/producao-produto.repository.ts";
import {
  CHAVE_COMPRAS,
  gravarNoCompras,
  novoIdMovimento,
} from "../producao/compras-documento.ts";
import { catalogoAtivado } from "../produtos/produtos.repository.ts";
import { produtosDoCatalogo } from "./catalogo.repository.ts";

// MER - Catálogo e Preço-Base (migração para React, entrega 12, 21/12/2026; sem migration). Os vínculos fornecedor–produto, o histórico
// de compras e o preço-base continuam no documento do Compras (cicluz-compras-v1), no formato de sempre: a cotação do site antigo
// (servico.js: abrir rodada, compra automática, fechar rodada, sugestão do fornecedor) lê e grava as mesmas listas até a entrega 15.
// O servidor grava no documento com a trava, a versão nova e o histórico (gravarNoCompras, a peça do Abastecimento; P-101).
// - Ver: quem vê produtos (compras_visualizar). Gravar: quem mantém o cadastro de produtos (como a tela antiga, que gravava pelo Compras).
const TELA_NO_MENU = "#/saidas-mercadorias/cadastros-geral/compras-cadastro";
const exigirVer = (perfil: PerfilSessao) =>
  exigirPermissao(
    perfil,
    PERMISSAO_VER_PRODUTOS,
    "Você não pode ver o catálogo de compras.",
  );
const exigirGravar = (perfil: PerfilSessao) =>
  exigirPermissao(
    perfil,
    PERMISSAO_EDITAR_PRODUTOS,
    "Você não pode mudar o catálogo nem o preço-base.",
  );
const podeGravar = (perfil: PerfilSessao) =>
  PERMISSAO_EDITAR_PRODUTOS.some((c) => tem(perfil, c));
const invalido = (mensagem: string, campo?: string) =>
  new ErroDominio(
    mensagem,
    400,
    "CATALOGO_INVALIDO",
    campo ? { campo } : undefined,
  );

type Doc = Record<string, unknown>;
const comoDoc = (v: unknown): Doc | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Doc) : null;
const texto = (v: unknown) => (v == null ? "" : String(v));

function fornecedoresDoDocumento(doc: Doc | null): FornecedorDoCatalogo[] {
  const itens = Array.isArray(doc?.["fornecedores"])
    ? (doc!["fornecedores"] as Record<string, unknown>[])
    : [];
  return itens
    .filter((f) => f && texto(f["id"]))
    .map((f) => ({
      id: texto(f["id"]),
      nome:
        texto(f["nome"]) || texto(f["nomeFantasia"]) || "Fornecedor sem nome",
      ativo: (f["situacao"] ?? "ativo") === "ativo",
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/**
 * Os produtos: os da tabela, quando a empresa já levou o catálogo ao servidor; senão os do documento (o site antigo fazia o mesmo).
 * Cada um com o preço-base vigente.
 */
async function produtosDaEmpresa(
  empresaId: string,
  doc: Doc | null,
): Promise<ProdutoDoCatalogo[]> {
  const precos = precosBaseDoDocumento(doc);
  const comPreco = (
    p: Omit<ProdutoDoCatalogo, "precoBase">,
  ): ProdutoDoCatalogo => {
    const v = precoBaseVigente(precos, p.id);
    return {
      ...p,
      precoBase: v
        ? { valor: v.valor, origem: v.origem, desde: v.desde }
        : null,
    };
  };
  if (await catalogoAtivado(empresaId)) {
    return (await produtosDoCatalogo(empresaId)).map((l) =>
      comPreco({
        id: l.id,
        descricao: l.descricao,
        codigoInterno: l.codigoInterno,
        unidade: texto((l.dados as Doc | null)?.["unidade"]) || "UN",
        ativo: l.status === "ativo",
        liberadoCompra: l.liberadoCompra,
      }),
    );
  }
  const itens = Array.isArray(doc?.["produtos"])
    ? (doc!["produtos"] as Record<string, unknown>[])
    : [];
  return itens
    .filter((p) => p && texto(p["id"]) && texto(p["descricao"]))
    .map((p) =>
      comPreco({
        id: texto(p["id"]),
        descricao: texto(p["descricao"]),
        codigoInterno: texto(p["codigoInterno"]),
        unidade: texto(p["unidade"]) || "UN",
        ativo: (p["status"] ?? "ativo") === "ativo",
        liberadoCompra: p["liberadoCompra"] !== false,
      }),
    );
}

async function lerDocumento(empresaId: string) {
  return comoDoc(await documento(empresaId, CHAVE_COMPRAS));
}

export async function obterCatalogo(
  perfil: PerfilSessao,
): Promise<CatalogoResposta> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  const doc = await lerDocumento(empresaId);
  const vinculos = vinculosDoDocumento(doc);
  const todos = await produtosDaEmpresa(empresaId, doc);
  // Vão os ativos e os que aparecem num vínculo (o nome do inativo continua na lista de vínculos).
  const usados = new Set(vinculos.map((v) => v.produtoId));
  return {
    vinculos,
    fornecedores: fornecedoresDoDocumento(doc),
    produtos: todos.filter((p) => p.ativo || usados.has(p.id)),
    podeEditar: podeGravar(perfil),
  };
}

export async function versoesDoProduto(
  perfil: PerfilSessao,
  produtoId: string,
): Promise<{ versoes: VersaoPrecoBase[] }> {
  exigirVer(perfil);
  return {
    versoes: versoesDoPrecoBase(
      precosBaseDoDocumento(await lerDocumento(perfil.empresa.id)),
      produtoId,
    ),
  };
}

export async function historicoDeCompras(
  perfil: PerfilSessao,
  meses: number,
  instante = new Date(),
): Promise<HistoricoResposta> {
  exigirVer(perfil);
  const desde = inicioDoPeriodo(
    RelatorioProducao.diaDaLoja(instante.toISOString()),
    meses,
  );
  return {
    meses,
    desde,
    linhas: resumoDoHistorico(
      registrosDeCompra(await lerDocumento(perfil.empresa.id)),
      desde,
    ),
  };
}

/** Aplica a mudança no documento do Compras, dentro da transação (a recusa da regra vira erro 400 e nada é gravado). */
async function gravar<T>(
  perfil: PerfilSessao,
  mudar: (doc: Doc) => Resultado<T>,
): Promise<T> {
  let valor: T | undefined;
  await banco.transaction((tx) =>
    gravarNoCompras(tx, perfil, (doc) => {
      const r = mudar(doc);
      if (!r.ok) throw invalido(r.erro, r.campo);
      valor = r.valor;
      return { doc: r.doc, entraram: 1 };
    }),
  );
  return valor as T;
}
const ajuda = (instante = new Date()) => ({
  agoraIso: instante.toISOString(),
  hoje: RelatorioProducao.diaDaLoja(instante.toISOString()),
  novoId: novoIdMovimento,
});
const contar = (perfil: PerfilSessao, acao: string) =>
  acaoFeita(perfil, acao, 1, new Date(), TELA_NO_MENU).catch(() => undefined);

export async function vincular(
  perfil: PerfilSessao,
  e: VinculoEntrada,
): Promise<Vinculo> {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  const doc = await lerDocumento(empresaId);
  const fornecedor = fornecedoresDoDocumento(doc).find(
    (f) => f.id === e.fornecedorId,
  );
  const produto = (await produtosDaEmpresa(empresaId, doc)).find(
    (p) => p.id === e.produtoId,
  );
  const ativos = {
    fornecedor: Boolean(fornecedor?.ativo),
    produto: Boolean(produto?.ativo),
  };
  const criado = await gravar(perfil, (d) =>
    vincularNoDocumento(d, e, ativos, ajuda()),
  );
  await contar(perfil, "compras:vincular");
  return criado;
}

export async function decidirVinculo(
  perfil: PerfilSessao,
  id: string,
  e: DecisaoVinculo,
): Promise<Vinculo> {
  exigirGravar(perfil);
  return gravar(perfil, (d) => decidirVinculoNoDocumento(d, id, e.status));
}

export async function definirPrecoBase(
  perfil: PerfilSessao,
  produtoId: string,
  e: PrecoBaseEntrada,
): Promise<VersaoPrecoBase> {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  const produto = (
    await produtosDaEmpresa(empresaId, await lerDocumento(empresaId))
  ).find((p) => p.id === produtoId);
  if (!produto)
    throw new ErroDominio(
      "Este produto não existe mais.",
      404,
      "NAO_ENCONTRADO",
    );
  const nova = await gravar(perfil, (d) =>
    definirPrecoBaseNoDocumento(d, produtoId, e.valorCentavos, ajuda()),
  );
  await contar(perfil, "compras:preco-base");
  return nova;
}
