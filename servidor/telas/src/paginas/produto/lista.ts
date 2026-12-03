import { ProdutoRegras, type GrupoParaCasar, type PaginaProdutos, type ProdutoResposta } from "@cicluz/shared";
import { chamarApi } from "../../api/cliente";

// MER - Produtos, a lista (tela nova em React; substitui dist/compras/telas-produto-lista.js): o que ela lê e as contas de cada linha.
// Ativos: o resumo do servidor (/api/produtos/resumo). Inativos: a listagem paginada do servidor. O estado da loja (saldo e números
// dos últimos 3 meses), o catálogo de fornecedores e o preço-base ficam no documento do Compras (cicluz-compras-v1), só leitura aqui.

export const LOTE = 30;
export type Estado = { saldo: number; vendas3m: number; compras3m: number; lucro3m: number };
export type GrupoDaLista = GrupoParaCasar & { ativo: boolean };
export type DadosDaLista = {
  ativos: ProdutoResposta[];
  grupos: GrupoDaLista[];
  canais: { id: string; nome: string }[];
  arvore: unknown;
  estado: Map<string, Estado>;
  comFornecedor: Set<string>;
  referencia: Map<string, number>;
  bolinhas: { vende: Set<string>; compra: Set<string>; lucro: Set<string> };
};

type Documento = { chave: string; valor: string; versao: number };
const ler = (docs: Documento[], chave: string): unknown => {
  const d = docs.find((x) => x.chave === chave);
  try {
    return d ? (JSON.parse(d.valor) as unknown) : null;
  } catch {
    return null;
  }
};
type NoBruto = { id?: unknown; name?: unknown; active?: unknown; children?: unknown };
const lista = (v: unknown): NoBruto[] => (Array.isArray(v) ? (v as NoBruto[]) : []);

export async function carregar(): Promise<DadosDaLista> {
  const chaves = ["cicluz-financial-hierarchy-v1", "cicluz-location-tree-v1", "cicluz-compras-v1"].join(",");
  const [resumo, { documentos }] = await Promise.all([
    chamarApi<{ produtos: ProdutoResposta[] }>("/produtos/resumo"),
    chamarApi<{ documentos: Documento[] }>(`/documentos?chaves=${encodeURIComponent(chaves)}`),
  ]);
  const hierarquia = ler(documentos, "cicluz-financial-hierarchy-v1") as {
    mercadorias?: unknown;
    vendas?: unknown;
  } | null;
  const compras = ler(documentos, "cicluz-compras-v1") as {
    produtos?: unknown;
    catalogo?: unknown;
    precosBase?: unknown;
  } | null;
  const grupos = lista(hierarquia?.mercadorias).map((g) => ({
    id: String(g.id),
    nome: String(g.name ?? ""),
    ativo: g.active !== false,
    subgrupos: lista(g.children).map((s) => ({ id: String(s.id), nome: String(s.name ?? "") })),
  }));
  const canais = lista(hierarquia?.vendas)
    .filter((g) => g.active !== false)
    .flatMap((g) =>
      lista(g.children)
        .filter((s) => s.active !== false)
        .map((s) => ({ id: String(s.id), nome: String(s.name ?? "") })),
    );
  const estado = new Map<string, Estado>();
  for (const e of (Array.isArray(compras?.produtos) ? compras.produtos : []) as Record<string, unknown>[]) {
    estado.set(String(e["id"]), {
      saldo: Number(e["saldo"]) || 0,
      vendas3m: Number(e["vendas3m"]) || 0,
      compras3m: Number(e["compras3m"]) || 0,
      lucro3m: Number(e["lucro3m"]) || 0,
    });
  }
  const comFornecedor = new Set(
    ((Array.isArray(compras?.catalogo) ? compras.catalogo : []) as { produtoId?: unknown; status?: unknown }[])
      .filter((v) => v.status === "aprovado")
      .map((v) => String(v.produtoId)),
  );
  const referencia = new Map(
    (
      (Array.isArray(compras?.precosBase) ? compras.precosBase : []) as {
        produtoId?: unknown;
        valor?: unknown;
        ate?: unknown;
      }[]
    )
      .filter((p) => !p.ate)
      .map((p) => [String(p.produtoId), Number(p.valor)]),
  );
  const ativos = resumo.produtos;
  const ranking = (k: keyof Estado) =>
    ProdutoRegras.topoDoRanking(ativos.map((p) => ({ id: p.id, valor: estado.get(p.id)?.[k] ?? 0 })));
  return {
    ativos,
    grupos,
    canais,
    arvore: ler(documentos, "cicluz-location-tree-v1"),
    estado,
    comFornecedor,
    referencia,
    bolinhas: { vende: ranking("vendas3m"), compra: ranking("compras3m"), lucro: ranking("lucro3m") },
  };
}

export async function inativos(busca: string, pagina: number): Promise<PaginaProdutos> {
  const q = new URLSearchParams({
    status: "inativo",
    ordem: "recentes",
    pagina: String(pagina),
    tamanho: String(LOTE),
  });
  if (busca.trim()) q.set("busca", busca.trim());
  return chamarApi<PaginaProdutos>(`/produtos?${q.toString()}`);
}

/* ---------- Contas de cada linha ---------- */
const dobrar = (t: unknown) =>
  String(t ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("pt-BR");
export const casaBusca = (p: ProdutoResposta, termo: string) =>
  !termo || dobrar([p.descricao, p.nome, p.marca, p.codigoInterno, p.codigoBarras].join(" ")).includes(dobrar(termo));
export function ordenarRecentes(lista: readonly ProdutoResposta[]) {
  return ProdutoRegras.ordenarProdutos(
    lista.map((p) => ({ ...p, criadoEm: String(p.dados["criadoEm"] ?? p.atualizadoEm) })),
    "recentes",
  );
}
export function nomeGrupo(grupos: readonly GrupoDaLista[], grupoId: string | null, subgrupoId: string | null) {
  const g = grupos.find((x) => x.id === grupoId);
  if (!g) return grupoId ? "Grupo não encontrado" : "Sem grupo";
  const s = g.subgrupos.find((x) => x.id === subgrupoId);
  return s ? g.nome + " › " + s.nome : g.nome;
}
/** Texto que diz o que falta para comprar e onde resolver (regra do S1, doc 59). */
const EXPLICA_PENDENCIA: Record<string, string> = {
  "como se compra": "como se compra (falta embalagem ou medida de compra)",
  "mínimo e máximo": "sem mínimo e máximo",
  "fornecedor aprovado": "fornecedor aprovado (vincule em MER - Catálogo e Preço-Base)",
};
export function situacaoCompra(
  p: ProdutoResposta,
  comFornecedor: boolean,
): { texto: string; tom: "ok" | "alerta" | "neutro" } {
  if (p.status !== "ativo") return { texto: "Inativo", tom: "neutro" };
  if (!p.liberadoCompra) return { texto: "Não liberado", tom: "neutro" };
  const d = p.dados;
  const f = ProdutoRegras.pendenciasDeCompra(
    {
      liberadoCompra: p.liberadoCompra,
      embalagem: d["embalagem"],
      medidaCompra: d["medidaCompra"],
      qtdEmbalagem: d["qtdEmbalagem"],
      estoqueMin: d["estoqueMin"],
      estoqueMax: d["estoqueMax"],
    },
    comFornecedor,
  );
  return f.length
    ? { texto: "Pendente: " + f.map((x) => EXPLICA_PENDENCIA[x] ?? x).join(", "), tom: "alerta" }
    : { texto: "Liberado", tom: "ok" };
}
export const precoAtual = (p: ProdutoResposta) =>
  ProdutoRegras.calcularPrecoVendaComPromocao({
    precoVenda: p.precoVenda,
    promocoes: (p.dados["promocoes"] ?? []) as ProdutoRegras.Promocao[],
  });
/** Fora da regra (P-72 resposta 6): nada trava; o "!" pede para editar e corrigir. */
export const foraDaRegra = (p: ProdutoResposta) =>
  [
    p.nomeComNumero && "nome com número (peso e unidade vão em campo próprio)",
    p.barrasRepetido && "código de barras igual ao de outro produto",
  ].filter((x): x is string => Boolean(x));
export const vinculoFalta = (p: ProdutoResposta) =>
  [p.semGrupo && "Sem grupo", p.semLocal && "Sem local"].filter((x): x is string => Boolean(x)).join(" · ");
export const numero = (n: unknown) =>
  n == null || n === "" ? "—" : Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
export const moeda = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\s/g, " ");

/** Planilha (CSV) dos preços por canal dos produtos ativos. */
export function csvPrecos(ativos: readonly ProdutoResposta[], canais: readonly { id: string; nome: string }[]) {
  return ProdutoRegras.csvPrecosPorCanal(
    ativos.map((p) => ({
      codigoInterno: p.codigoInterno,
      codigoBarras: p.codigoBarras,
      descricao: p.descricao,
      nomeCatalogo: p.nome,
      custo: p.custo,
      qtdEmbalagem: p.dados["qtdEmbalagem"],
      precoVenda: p.precoVenda,
      precosCanal: (p.dados["precosCanal"] ?? null) as Record<string, unknown> | null,
    })),
    canais,
  );
}

/** O produto como a API recebe para editar (inativar em lote): o mesmo que veio, com a mudança. */
export function paraEditar(p: ProdutoResposta, mudanca: Record<string, unknown>) {
  return {
    nome: p.nome,
    descricao: p.descricao,
    marca: p.marca,
    codigoBarras: p.codigoBarras,
    tipo: p.tipo,
    status: p.status,
    liberadoCompra: p.liberadoCompra,
    grupoId: p.grupoId,
    subgrupoId: p.subgrupoId,
    localId: p.localId,
    custo: p.custo,
    margem: p.margem,
    precoVenda: p.precoVenda,
    calculoAutomatico: p.calculoAutomatico,
    dados: p.dados,
    setorResponsavelId: p.setorResponsavelId,
    cargoResponsavelId: p.cargoResponsavelId,
    versao: p.versao,
    ...mudanca,
  };
}

/* ---------- Importação do app: produto montado (formato do site) → contrato da API ---------- */
const FORA_DE_DADOS = [
  "id",
  "codigoInterno",
  "codigoBarras",
  "nomeCatalogo",
  "descricao",
  "marca",
  "tipo",
  "status",
  "liberadoCompra",
  "grupoId",
  "subgrupoId",
  "localId",
  "custo",
  "margem",
  "precoVenda",
  "auto",
  "versao",
  "appId",
  "appLojaId",
  "semGrupo",
  "semLocal",
  "saldo",
  "vendas3m",
  "compras3m",
  "lucro3m",
  "arquivado",
  "origemApp",
  "origem",
  "papelProducao",
  "situacaoFicha",
  "setorResponsavelId",
  "cargoResponsavelId",
  "nomeComNumero",
  "barrasRepetido",
  "locaisVendaIds",
];
/** Dinheiro com no máximo 2 casas: só tira o ruído de ponto flutuante; valor com mais casas é recusado (nunca arredonda calado). */
function dinheiro(v: unknown, rotulo: string) {
  if (v == null || v === "") return null;
  const n = Number(v);
  const c = Math.round(n * 100) / 100;
  if (!Number.isFinite(n) || Math.abs(c - n) > 1e-9) throw new Error(rotulo + " com mais de 2 casas: " + String(v));
  return c;
}
export function doAppParaApi(p: Record<string, unknown>) {
  const dados = Object.fromEntries(Object.entries(p).filter(([k, v]) => !FORA_DE_DADOS.includes(k) && v !== undefined));
  const origem = (p["origemApp"] ?? {}) as { grupo?: string; locais?: string };
  if (p["origemApp"]) dados["origemApp"] = p["origemApp"];
  const nome = String(p["nomeCatalogo"] || p["descricao"] || "").trim();
  return {
    nome,
    descricao: String(p["descricao"] || nome).trim(),
    marca: p["marca"] || null,
    codigoBarras: p["codigoBarras"] || null,
    tipo: p["tipo"] === "transformacao" ? "transformacao" : "revenda",
    status: p["status"] === "inativo" ? "inativo" : "ativo",
    grupoId: p["grupoId"] || null,
    subgrupoId: p["subgrupoId"] || null,
    localId: p["localId"] || null,
    custo: dinheiro(p["custo"], "Custo"),
    margem: p["margem"] == null || p["margem"] === "" ? null : Math.round(Number(p["margem"]) * 1e6) / 1e6,
    precoVenda: dinheiro(p["precoVenda"], "Preço de venda"),
    calculoAutomatico: Boolean(p["auto"]),
    dados,
    codigoInterno: String(p["codigoInterno"]),
    appId: p["appId"],
    appLojaId: p["appLojaId"] || null,
    origemGrupo: origem.grupo || "",
    origemLocais: origem.locais ? String(origem.locais).split(" | ").filter(Boolean) : [],
  };
}
