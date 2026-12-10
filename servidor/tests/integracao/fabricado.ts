import { ProdutoRegras } from "@cicluz/shared";

// Ficha do Produto, Bloco B: o fabricado nasce e muda no cadastro de produtos (POST/PUT /api/produtos), com o Como se pede junto.
// Os testes escrevem o fabricado como antes (identidade + Como se pede num objeto só) e estas funções montam o que a tela do cadastro
// manda: descrição e nome final pela regra do cadastro, a unidade de estoque pela unidade do pedido, o grupo de fabricação pelo papel.

type Resposta = { statusCode: number; json: () => any }; // eslint-disable-line @typescript-eslint/no-explicit-any
/** Quem chama a API nos testes: aqui só GET, POST e PUT (quem aceita também DELETE serve). */
export type Chamar = (method: "GET" | "POST" | "PUT", url: string, payload?: unknown) => Promise<Resposta>;
type Ficha = Record<string, unknown> & { papel: "final" | "base" };

/** Os grupos de fabricação dos testes: FAB. PRÓPRIA PROD FINAL (g10) e PROD BASE (g11). */
const GRUPO = { final: "g10", base: "g11" } as const;
/** O que vem da resposta do produto e a tela não manda de volta. */
const SO_DA_RESPOSTA = ["id", "codigoInterno", "semGrupo", "semLocal", "origem", "papelProducao", "situacaoFicha", "nomeComNumero", "barrasRepetido", "appId", "atualizadoEm", "locaisVendaIds"];
export const comoVeio = (p: Record<string, unknown>, mudancas: Record<string, unknown> = {}) => ({
  ...Object.fromEntries(Object.entries(p).filter(([k]) => !SO_DA_RESPOSTA.includes(k))),
  ...mudancas
});

function separar(f: Ficha) {
  const { ativo = true, nome, marca = null, foto = null, pesoUnidade = null, setorResponsavelId = null, estoqueMin = null, estoqueMax = null, prazoFicha, ...comoSePede } = f;
  const utensilios = (comoSePede["utensilios"] ?? []) as { utensilioId: string; unidade?: string }[];
  const padrao = utensilios.find((u) => u.utensilioId === comoSePede["utensilioPadraoId"]);
  // A unidade do pedido: a do utensílio do mínimo (por ciclo), a escolhida (batida, contínuo) ou un (montado do estoque).
  const unidadePedido = String(padrao?.unidade ?? comoSePede["unidade"] ?? "un");
  const temComoSePede = comoSePede["processoId"] != null || comoSePede["montagem"] === true;
  const peso = pesoUnidade as { quantidade: number; medida: string } | null;
  return {
    ativo: ativo as boolean, nome: String(nome ?? "").trim().replace(/\s+/g, " ").toLocaleUpperCase("pt-BR"), marca: marca as string | null, foto: foto as string | null,
    peso, setorResponsavelId: setorResponsavelId as string | null, estoqueMin, estoqueMax, prazoFicha: prazoFicha as string | null | undefined,
    unidadePedido, comoSePede: temComoSePede ? comoSePede : null
  };
}

/** O corpo do POST /api/produtos de um fabricado novo, como a tela manda. */
export function corpoDoFabricado(f: Ficha) {
  const s = separar(f);
  const medida = s.peso?.medida ?? (s.unidadePedido === "kg" ? "KG" : "UN");
  const quantidade = s.peso?.quantidade ?? 0;
  const dados = {
    ...(s.foto ? { fotoUrl: s.foto } : {}), estoqueMin: s.estoqueMin, estoqueMax: s.estoqueMax, quantidadeIndividual: quantidade, unidadeIndividual: medida,
    // A unidade de estoque do fabricado novo é a do pedido (kg → KG; un → UN), como nascia na Ficha.
    unidade: s.comoSePede ? (s.unidadePedido === "kg" ? "KG" : "UN") : medida === "KG" || medida === "LT" ? medida : "UN",
    nomeExibicao: ProdutoRegras.montarNomeFinal(s.nome, quantidade, medida)
  };
  return {
    nome: s.nome, descricao: ProdutoRegras.montarDescricao(s.nome, quantidade, medida) || s.nome, marca: s.marca, codigoBarras: null, tipo: "transformacao",
    status: s.ativo ? "ativo" : "inativo", liberadoCompra: false, grupoId: GRUPO[f.papel], subgrupoId: null, localId: null, custo: null, margem: null, precoVenda: null,
    calculoAutomatico: false, setorResponsavelId: s.setorResponsavelId, dados, comoSePede: s.comoSePede, ...(s.prazoFicha !== undefined ? { prazoFicha: s.prazoFicha } : {})
  };
}

/** Cria pelo cadastro; devolve a resposta da criação e a ficha (GET /api/fichas/item/:id), se criou. */
export async function criarFabricado(chamar: Chamar, f: Ficha) {
  const r = await chamar("POST", "/produtos", corpoDoFabricado(f));
  const ficha = r.statusCode === 201 ? (await chamar("GET", `/fichas/item/${r.json().data.id}`)).json().data : null;
  return { r, ficha };
}

/**
 * Edita pelo cadastro: o produto como está, com a identidade e o Como se pede novos. O peso só muda se vier; o estoque mínimo e máximo só
 * no "pede ao estoque" (nos outros modelos a tela não mostra e fica o que o produto tem). `versao` = a que a tela tinha (padrão: a atual).
 */
export async function editarFabricado(chamar: Chamar, produtoId: string, f: Ficha, versao?: number) {
  const atual = (await chamar("GET", `/produtos/item/${produtoId}`)).json().data;
  const s = separar(f);
  const dados: Record<string, unknown> = { ...atual.dados };
  if (s.peso) Object.assign(dados, { quantidadeIndividual: s.peso.quantidade, unidadeIndividual: s.peso.medida });
  if (s.comoSePede?.["modelo"] === "estoque") Object.assign(dados, { estoqueMin: s.estoqueMin, estoqueMax: s.estoqueMax });
  if (s.foto) dados["fotoUrl"] = s.foto;
  const q = dados["quantidadeIndividual"];
  const u = dados["unidadeIndividual"];
  dados["nomeExibicao"] = ProdutoRegras.montarNomeFinal(s.nome, q, u);
  const grupoId = GRUPO[f.papel];
  const r = await chamar("PUT", `/produtos/item/${produtoId}`, comoVeio(atual, {
    nome: s.nome, descricao: ProdutoRegras.montarDescricao(s.nome, q, u) || s.nome, marca: s.marca, status: s.ativo ? "ativo" : "inativo", grupoId,
    subgrupoId: grupoId === atual.grupoId ? atual.subgrupoId : null, setorResponsavelId: s.setorResponsavelId, dados, comoSePede: s.comoSePede,
    ...(s.prazoFicha !== undefined ? { prazoFicha: s.prazoFicha } : {}), versao: versao ?? atual.versao
  }));
  const ficha = r.statusCode === 200 ? (await chamar("GET", `/fichas/item/${produtoId}`)).json().data : null;
  return { r, ficha };
}
