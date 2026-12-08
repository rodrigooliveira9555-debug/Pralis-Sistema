import {
  ProdutoFiscal,
  ProdutoRegras,
  aceitaPromocao,
  ehFabricado,
  ehLocalDeVenda,
  ehVendido,
  unidadeDeEstoque,
  type ParametrosProdutos,
  type ProdutoResposta,
} from "@cicluz/shared";
import { chamarApi } from "../../api/cliente";
import { lerNumero } from "../../componentes/Campos";

// Cadastro de produtos (MER - Produtos) em React: o modelo da tela. Campos, regras e etapas do formulário que vivia em
// dist/compras/telas-produto-form.js (S1 ProdutoFormulario.vue + decisões do Rodrigo e do Zé). As REGRAS são as do shared
// (ProdutoRegras, ProdutoFiscal, regras da Ficha) — as mesmas que o servidor confere ao gravar.

/* ---------- Constantes da tela ---------- */
// Dicas do S1 (produto-dicas.ts): só aparecem com "Habilitar ajuda" ligado no próprio produto.
export const DICAS = {
  codigoBarras: "Código de barras (EAN) do produto, se houver.",
  marca: "Marca/fabricante do produto.",
  nome: 'Nome do produto, sem gramatura. Ex.: "Talento Meio Amargo".',
  gramatura: "Gramatura/peso da unidade. Ex.: 25 (para 25 g).",
  medida: "Unidade da gramatura: UN, KG, G, LT ou ML.",
  embalagem: "Embalagem de compra: saco, caixa, pacote, fardo...",
  cDe: 'C/ = "com" (caixa com 12). DE = "de" (saco de 25 kg).',
  qtd: "Quantas unidades/medidas vêm na embalagem de compra.",
  medidaCompra: "Unidade da embalagem de compra (UN, KG, LT).",
  aproximado:
    'Peso variável (P-76): a frase do pedido diz "aproximadamente" e o peso real entra na conferência do recebimento. Ex.: caixa de queijo. A balança (TNP) é outra pergunta.',
  grupo: "Grupo de mercadorias. Define a regra fiscal e a margem padrão.",
  setorEstoque: "Onde o produto fica armazenado.",
  estoqueMin: "Quantidade mínima desejada no estoque.",
  estoqueMax: "Quantidade máxima desejada no estoque.",
  setor1: "Setor em que o produto é vendido. Não é o setor de estoque.",
  setor2: "Segundo setor de venda, quando o produto for vendido em mais de um.",
  precisao: "EXATOS (peso fixo) ou APROXIMADOS (varia um pouco).",
  qtdTransf: "Quantidade usada na ficha de transformação ou receita.",
  unidTransf: "Unidade da quantidade de transformação, como UN, G ou ML.",
  receituario: "Produto ou ingrediente relacionado ao receituário.",
  refReceituario: "Referência do item no receituário.",
  ncm: "Código NCM do produto.",
  cest: "Código CEST, quando aplicável.",
  categoria: "Categoria fiscal do produto.",
} as const;
export const AREAS_VENDA: readonly (readonly [string, string])[] = [
  ["caixa", "Caixa"],
  ["vitrine", "Vitrine"],
  ["copa", "Copa"],
  ["chapa", "Chapa"],
  ["mesas", "Mesas"],
  ["vasca_paes", "Vasca de pães"],
  ["vitrine_paes", "Vitrine de pães"],
  ["paes_empacotados", "Pães empacotados"],
  ["mesa_paes", "Mesa de pães"],
  ["frios", "Frios"],
  ["bebidas", "Bebidas"],
  ["laticinios", "Laticínios"],
  ["mercearia", "Mercearia"],
  ["estoque_bebidas", "Estoque de bebidas"],
  ["biscoitos", "Biscoitos"],
  ["dml_limpeza", "DML / limpeza"],
];
export const MEDIDAS_BASE = ["UN", "KG", "G", "LT", "ML"];
export const UNIDADES_TRANSF = ["UN", "G", "ML"];
// Unidades iniciais do Compras (dist/compras/dados.js), quando a empresa ainda não tem o cadastro de unidades.
const UNIDADES_INICIAIS = [
  "UN",
  "KG",
  "CX",
  "FD",
  "PC",
  "SC",
  "MI",
  "LT",
  "DZ",
  "G",
  "ML",
  "PCT",
  "BAND",
  "POTE",
  "EMB",
];
// Nomes das etapas: os do documento da Ficha do Produto (Rodrigo, 02/12/2026, seções 1 e 9: básico, produção, loja, promoção e
// fiscal), que substituem os de 17/11/2026 (geral, produção/transformação, específico…). Só os nomes; o conteúdo da seção 9 espera a P-74.
export const ETAPAS = [
  "Cadastro básico",
  "Cadastro de produção",
  "Cadastro da loja",
  "Cadastro de promoção",
  "Cadastro fiscal",
  "Revisão dos dados",
] as const;
export const FISCAIS_NO_TOPO = ["ncm", "cest", "categoriaFiscal"];

/* ---------- O que a tela carrega ---------- */
export type Subgrupo = { id: string; nome: string; ativo: boolean };
export type Grupo = {
  id: string;
  nome: string;
  ativo: boolean;
  papelProducao: "final" | "base" | null;
  subgrupos: Subgrupo[];
};
export type NoLocal = { id: string; nome: string; nivel: number; caminho: string[]; filhos: string[] };
export type BemLocal = { id: string; nome: string; numero: string | null; situacao: string; subgrupoRetId: unknown };
export type HistoricoNome = { nomeAnterior: string; nomeNovo: string; alteradoPor?: string; alteradoEm: string };
export type Opcoes = {
  grupos: Grupo[];
  canais: { id: string; nome: string }[];
  unidades: string[];
  nos: NoLocal[];
  bens: BemLocal[];
  catalogo: ProdutoResposta[];
  saldo: (produtoId: string) => number;
  historicoAntigo: (produtoId: string) => HistoricoNome[];
  /** G3.05: o arredondamento do preço sugerido da empresa, em centavos (1 = só nos centavos). */
  arredondamentoPreco: number;
};

type Documento = { chave: string; valor: string };
const ler = (docs: Documento[], chave: string): unknown => {
  const d = docs.find((x) => x.chave === chave);
  if (!d) return null;
  try {
    return JSON.parse(d.valor) as unknown;
  } catch {
    return null;
  }
};
type NoBruto = { id?: unknown; name?: unknown; active?: unknown; children?: unknown; papelProducao?: unknown };
const lista = (v: unknown): NoBruto[] => (Array.isArray(v) ? (v as NoBruto[]) : []);

/** Árvore Área › Setor › Subsetor (cicluz-location-tree-v1) achatada, com o caminho de cada nó. */
function nosDaArvore(valor: unknown): NoLocal[] {
  const raiz = Array.isArray(valor) ? valor : lista((valor as { tree?: unknown } | null)?.tree);
  const nos: NoLocal[] = [];
  const andar = (itens: NoBruto[], caminho: string[]) => {
    for (const n of itens) {
      if (typeof n.id !== "string" || typeof n.name !== "string") continue;
      const filhos = lista(n.children);
      const c = [...caminho, n.name];
      nos.push({ id: n.id, nome: n.name, nivel: c.length, caminho: c, filhos: filhos.map((f) => String(f.id)) });
      andar(filhos, c);
    }
  };
  andar(raiz as NoBruto[], []);
  return nos;
}

export async function carregarOpcoes(): Promise<Opcoes> {
  const chaves = ["cicluz-financial-hierarchy-v1", "cicluz-location-tree-v1", "cicluz-compras-v1"].join(",");
  const [{ documentos }, patrimonio, resumo, parametros] = await Promise.all([
    chamarApi<{ documentos: Documento[] }>(`/documentos?chaves=${encodeURIComponent(chaves)}`),
    chamarApi<{
      bens: { id: string; nome: string; numero: string | null; situacao: string; dados: Record<string, unknown> }[];
    }>("/patrimonio/resumo").catch(() => ({ bens: [] })),
    chamarApi<{ produtos: ProdutoResposta[] }>("/produtos/resumo"),
    chamarApi<ParametrosProdutos>("/produtos/parametros").catch(() => ({ arredondamentoPreco: 1 })),
  ]);
  const hierarquia = ler(documentos, "cicluz-financial-hierarchy-v1") as {
    mercadorias?: unknown;
    vendas?: unknown;
  } | null;
  const compras = ler(documentos, "cicluz-compras-v1") as {
    unidades?: unknown;
    produtos?: unknown;
    historicoNomes?: unknown;
  } | null;
  const grupos: Grupo[] = lista(hierarquia?.mercadorias).map((g) => ({
    id: String(g.id),
    nome: String(g.name ?? ""),
    ativo: g.active !== false,
    papelProducao: g.papelProducao === "final" || g.papelProducao === "base" ? g.papelProducao : null,
    subgrupos: lista(g.children).map((s) => ({
      id: String(s.id),
      nome: String(s.name ?? ""),
      ativo: s.active !== false,
    })),
  }));
  const canais = lista(hierarquia?.vendas)
    .filter((g) => g.active !== false)
    .flatMap((g) =>
      lista(g.children)
        .filter((s) => s.active !== false)
        .map((s) => ({ id: String(s.id), nome: String(s.name ?? "") })),
    );
  const unidadesDoc = (
    Array.isArray(compras?.unidades) ? (compras.unidades as { sigla?: unknown; ativa?: unknown }[]) : []
  )
    .filter((u) => u.ativa !== false && typeof u.sigla === "string")
    .map((u) => String(u.sigla));
  const estados = new Map(
    (Array.isArray(compras?.produtos) ? (compras.produtos as { id?: unknown; saldo?: unknown }[]) : []).map((p) => [
      String(p.id),
      Number(p.saldo) || 0,
    ]),
  );
  const historico = Array.isArray(compras?.historicoNomes)
    ? (compras.historicoNomes as (HistoricoNome & { produtoId?: unknown })[])
    : [];
  return {
    grupos,
    canais,
    unidades: unidadesDoc.length ? unidadesDoc : UNIDADES_INICIAIS,
    nos: nosDaArvore(ler(documentos, "cicluz-location-tree-v1")),
    bens: patrimonio.bens.map((b) => ({
      id: b.id,
      nome: b.nome,
      numero: b.numero,
      situacao: b.situacao,
      subgrupoRetId: b.dados["subgrupoRetId"],
    })),
    catalogo: resumo.produtos,
    saldo: (id) => estados.get(id) ?? 0,
    historicoAntigo: (id) => historico.filter((h) => h.produtoId === id),
    arredondamentoPreco: parametros.arredondamentoPreco,
  };
}

/** Balcões e vitrines que ainda podem entrar como local de venda (regra da Ficha, a mesma do servidor). */
export const locaisDeVendaLivres = (op: Opcoes, escolhidos: readonly string[]) =>
  op.bens.filter((b) => ehLocalDeVenda(b.situacao, b.subgrupoRetId) && !escolhidos.includes(b.id));
export const nomeDoBem = (op: Opcoes, id: string) => {
  const b = op.bens.find((x) => x.id === id);
  return b ? b.nome + (b.numero ? " · " + b.numero : "") : "Bem que não está mais no Patrimônio";
};

/* ---------- Rascunho (o que a tela edita) ---------- */
export type Conversao = { unidade: string; quantidade: string; unidadesIndividuais: string };
export type Rascunho = {
  ativo: boolean;
  habilitarAjuda: boolean;
  liberadoCompra: boolean;
  fotoUrl: string | null;
  codigoBarras: string;
  marca: string;
  nome: string;
  gramatura: string;
  medida: string;
  balanca: boolean;
  validadeBalanca: string;
  embalagem: string;
  cDe: "C/" | "DE";
  qtdEmbalagem: string;
  medidaCompra: string;
  aproximado: boolean;
  conversoes: Conversao[];
  tipo: "revenda" | "transformacao";
  // P-76 (G2.01 a G2.03 e G2.08): o que o produto é (pode ser mais de um) e se é transferível.
  vendido: boolean;
  insumo: boolean;
  materialUso: boolean;
  transferivel: boolean;
  grupoId: string;
  subgrupoId: string;
  precisao: string;
  qtdTransf: string;
  unidTransf: string;
  receituario: string;
  refReceituario: string;
  localId: string;
  setorEstoqueTexto: string;
  areaEstoque: string;
  lugarIds: string[];
  estoqueMin: string;
  estoqueMax: string;
  locaisVendaIds: string[];
  setorVenda1: string;
  setorVenda2: string;
  areaVenda: string;
  custo: string;
  margem: string;
  auto: boolean;
  pontual: string;
  precosCanal: Record<string, string>;
  promocoes: ProdutoRegras.Promocao[];
  ncm: string;
  cest: string;
  categoriaFiscal: string;
  fiscaisManuais: Record<string, string>;
};

const texto = (v: unknown) => (v == null ? "" : String(v));
const decimal = (v: unknown) => (v == null || v === "" ? "" : String(v).replace(".", ","));
export const moeda = (v: number | null | undefined) =>
  v == null ? "" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\s/g, " ");
export const lerMoeda = (t: string) => lerNumero(t.replace(/R\$\s?/i, ""));

export function vazio(op: Opcoes): Rascunho {
  return {
    ativo: true,
    habilitarAjuda: false,
    liberadoCompra: true,
    fotoUrl: null,
    codigoBarras: "",
    marca: "",
    nome: "",
    gramatura: "0",
    medida: op.unidades.includes("KG") ? "KG" : "",
    balanca: false,
    validadeBalanca: "",
    embalagem: "",
    cDe: "DE",
    qtdEmbalagem: "1",
    medidaCompra: "",
    aproximado: false,
    conversoes: [],
    tipo: "revenda",
    vendido: true,
    insumo: false,
    materialUso: false,
    transferivel: false,
    grupoId: "",
    subgrupoId: "",
    precisao: "EXATOS",
    qtdTransf: "",
    unidTransf: "",
    receituario: "",
    refReceituario: "",
    localId: "",
    setorEstoqueTexto: "",
    areaEstoque: "",
    lugarIds: [],
    estoqueMin: "",
    estoqueMax: "",
    locaisVendaIds: [],
    setorVenda1: "",
    setorVenda2: "",
    areaVenda: "",
    custo: "",
    margem: "",
    auto: true,
    pontual: "",
    precosCanal: {},
    promocoes: [],
    ncm: "",
    cest: "",
    categoriaFiscal: "",
    fiscaisManuais: {},
  };
}

export function deProduto(p: ProdutoResposta, op: Opcoes): Rascunho {
  const d = p.dados;
  const t = (d["transformacao"] ?? {}) as Record<string, unknown>;
  const f = (d["fiscal"] ?? {}) as Record<string, unknown>;
  const nos = new Set(op.nos.map((n) => n.id));
  const lugares = Array.isArray(d["lugarIds"]) ? (d["lugarIds"] as string[]).filter((id) => nos.has(id)) : [];
  return {
    ativo: p.status === "ativo",
    habilitarAjuda: Boolean(d["habilitarAjuda"]),
    liberadoCompra: p.liberadoCompra,
    fotoUrl: typeof d["fotoUrl"] === "string" ? d["fotoUrl"] : null,
    codigoBarras: texto(p.codigoBarras),
    marca: texto(p.marca),
    nome: p.nome,
    gramatura: decimal(d["quantidadeIndividual"] ?? 0),
    medida: texto(d["unidadeIndividual"]),
    balanca: d["pesavel"] === true,
    validadeBalanca: texto(d["validadeBalanca"]),
    embalagem: texto(d["embalagem"]),
    cDe: d["cDe"] === "C/" ? "C/" : "DE",
    qtdEmbalagem: texto(d["qtdEmbalagem"] ?? 1),
    medidaCompra: texto(d["medidaCompra"]),
    aproximado: d["compraAproximada"] === true,
    conversoes: (Array.isArray(d["conversoes"]) ? (d["conversoes"] as Record<string, unknown>[]) : []).map((c) => ({
      unidade: texto(c["unidade"]),
      quantidade: texto(c["quantidade"]),
      unidadesIndividuais: texto(c["unidadesIndividuais"]),
    })),
    tipo: p.tipo,
    vendido: p.vendido,
    insumo: p.insumo,
    materialUso: p.materialUso,
    transferivel: p.transferivel,
    grupoId: texto(p.grupoId),
    subgrupoId: texto(p.subgrupoId),
    precisao: texto(t["precisao"] || "EXATOS"),
    qtdTransf: texto(t["quantidade"]),
    unidTransf: texto(t["unidade"]),
    receituario: texto(t["produtoReceituario"]),
    refReceituario: texto(t["refReceituario"]),
    localId: p.localId && nos.has(p.localId) ? p.localId : "",
    setorEstoqueTexto: p.localId && nos.has(p.localId) ? "" : texto(d["setorEstoque"]),
    areaEstoque: texto(d["areaEstoque"]),
    lugarIds: lugares,
    estoqueMin: texto(d["estoqueMin"]),
    estoqueMax: texto(d["estoqueMax"]),
    locaisVendaIds: [...p.locaisVendaIds],
    setorVenda1: texto(d["setorVenda1"]),
    setorVenda2: texto(d["setorVenda2"]),
    areaVenda: texto(d["areaVenda"]),
    custo: p.custo != null ? moeda(Number(p.custo)) : "",
    margem: p.margem != null ? decimal(Math.round(Number(p.margem) * 10000) / 100) : "",
    auto: p.calculoAutomatico,
    pontual: !p.calculoAutomatico && p.precoVenda != null ? moeda(Number(p.precoVenda)) : "",
    precosCanal: Object.fromEntries(
      Object.entries((d["precosCanal"] ?? {}) as Record<string, unknown>)
        .filter(([, v]) => Number(v) > 0)
        .map(([k, v]) => [k, moeda(Number(v))]),
    ),
    promocoes: structuredClone(Array.isArray(d["promocoes"]) ? (d["promocoes"] as ProdutoRegras.Promocao[]) : []),
    ncm: texto(f["ncm"]),
    cest: texto(f["cest"]),
    categoriaFiscal: texto(f["categoriaFiscal"]),
    fiscaisManuais: Object.fromEntries(
      ProdutoFiscal.FISCAIS_MANUAIS.filter((k) => !FISCAIS_NO_TOPO.includes(k) && f[k] != null).map((k) => [
        k,
        decimal(f[k]),
      ]),
    ),
  };
}

/* ---------- Contas da tela ---------- */
export type Classe = { fabricado: boolean; vendido: boolean; promocao: boolean };
export const classeDe = (p: ProdutoResposta | null, tipo: string): Classe => {
  const c = { tipo, origem: p?.origem ?? "comprado", papelProducao: p?.papelProducao ?? null };
  return { fabricado: Boolean(p && ehFabricado(c)), vendido: ehVendido(c), promocao: aceitaPromocao(c) };
};
export const nomesDoGrupo = (op: Opcoes, grupoId: string, subgrupoId: string) => {
  const g = op.grupos.find((x) => x.id === grupoId);
  const s = g?.subgrupos.find((x) => x.id === subgrupoId);
  return { nomeGrupo: g?.nome ?? "", nomeSubgrupo: s?.nome ?? "" };
};
export function margemDoGrupo(op: Opcoes, r: Rascunho): number | null {
  const n = nomesDoGrupo(op, r.grupoId, r.subgrupoId);
  return ProdutoFiscal.margemPadraoDoGrupo(
    ProdutoFiscal.TABELAS_EXEMPLO,
    ProdutoFiscal.grupoParaFiscal(ProdutoFiscal.TABELAS_EXEMPLO, n.nomeGrupo, n.nomeSubgrupo),
  );
}
/** G1.09: nome final (nome + marca + conteúdo), gravado à parte; a descrição do PDV não muda. */
export function nomeFinalDe(r: Rascunho) {
  return ProdutoRegras.montarNomeFinal(r.nome, r.marca, r.gramatura, r.medida);
}
export function descricaoDe(r: Rascunho) {
  if (!r.nome.trim() || !r.medida) return "";
  return ProdutoRegras.montarDescricao(r.nome, r.gramatura, r.medida);
}
export function precoCalculado(op: Opcoes, r: Rascunho) {
  const m = r.margem === "" ? null : (lerNumero(r.margem) ?? 0) / 100;
  return ProdutoRegras.calcularPrecoVenda({
    auto: r.auto,
    custo: lerMoeda(r.custo) ?? 0,
    quantidadeCaixa: Number(r.qtdEmbalagem) || 1,
    margem: m,
    margemGrupo: margemDoGrupo(op, r) ?? 0,
    precoManual: lerMoeda(r.pontual) ?? 0,
    temProduto: Boolean(r.nome.trim()),
    passoCentavos: op.arredondamentoPreco,
  });
}
export const fiscaisDigitados = (r: Rascunho) =>
  Object.fromEntries(Object.entries(r.fiscaisManuais).map(([k, v]) => [k, v.trim() === "" ? null : lerNumero(v)]));
export function fiscalAtual(op: Opcoes, r: Rascunho, anterior: Record<string, unknown>) {
  const n = nomesDoGrupo(op, r.grupoId, r.subgrupoId);
  const ant = {
    ...anterior,
    ...fiscaisDigitados(r),
    ncm: r.ncm.replace(/\D/g, "") || null,
    cest: r.cest.replace(/\D/g, "") || null,
    categoriaFiscal: r.categoriaFiscal.trim().toLocaleUpperCase("pt-BR") || null,
  };
  return ProdutoFiscal.fiscalDoProduto({
    anterior: ant,
    nome: r.nome,
    codigoBarras: r.codigoBarras,
    nomeGrupo: n.nomeGrupo,
    nomeSubgrupo: n.nomeSubgrupo,
  });
}

/* ---------- Conferência antes de salvar (a mesma do formulário de antes; o servidor confere de novo) ---------- */
export type Erro = { mensagem: string; etapa: number; campo?: string };
export function errosDe(r: Rascunho, classe: Classe, novo: boolean, temGrupoAntes: boolean): Erro[] {
  const e: Erro[] = [];
  const gram = r.gramatura.trim() === "" ? 0 : lerNumero(r.gramatura);
  if (!r.nome.trim()) e.push({ mensagem: "Informe o nome do produto.", etapa: 0, campo: "nome" });
  if (gram == null || gram < 0) e.push({ mensagem: "Informe a quantidade (0 ou mais).", etapa: 0, campo: "gramatura" });
  if (!r.medida) e.push({ mensagem: "Escolha a unidade individual.", etapa: 0, campo: "medida" });
  if (!r.grupoId && (novo || temGrupoAntes))
    e.push({ mensagem: "Selecione o grupo de mercadorias para aplicar os impostos.", etapa: 1, campo: "grupo" });
  const validade = r.validadeBalanca === "" ? null : Number(r.validadeBalanca);
  ProdutoRegras.validarBalanca({ pesavel: r.balanca, validadeBalanca: validade }).forEach((m) =>
    e.push({ mensagem: m, etapa: 0, campo: "validadeBalanca" }),
  );
  const qtd = Math.max(1, Math.trunc(Number(r.qtdEmbalagem) || 1));
  // No fabricado não liberado para compra, "Como se compra" não aparece: não confere o que a pessoa não vê.
  const comoSeCompraAparece = !classe.fabricado || r.liberadoCompra;
  if (comoSeCompraAparece && r.qtdEmbalagem !== "" && Number(r.qtdEmbalagem) !== qtd)
    e.push({
      mensagem: "A Qt. embalagem precisa ser um número inteiro a partir de 1.",
      etapa: 0,
      campo: "qtdEmbalagem",
    });
  if (!classe.fabricado) {
    const min = r.estoqueMin === "" ? null : lerNumero(r.estoqueMin);
    const max = r.estoqueMax === "" ? null : lerNumero(r.estoqueMax);
    if (min != null && max != null && min > max)
      e.push({ mensagem: "O máximo não pode ser menor que o mínimo.", etapa: 2, campo: "estoqueMax" });
    ProdutoRegras.validarEstoquePorEmbalagem({ quantidadeCaixa: qtd, estoqueMin: min, estoqueMax: max }).forEach((x) =>
      e.push({ mensagem: x.mensagem, etapa: 2, campo: x.campo }),
    );
  }
  if (classe.vendido) {
    const m = r.margem === "" ? null : lerNumero(r.margem);
    if (m != null && (m < 0 || m > 1000))
      e.push({ mensagem: "A margem precisa ficar entre 0% e 1000%.", etapa: 2, campo: "margem" });
    for (const [k, v] of Object.entries(r.precosCanal))
      if (v.trim() !== "" && !((lerMoeda(v) ?? 0) > 0))
        e.push({
          mensagem: "O preço do canal precisa ser maior que zero (ou deixe em branco para usar o V. Venda).",
          etapa: 2,
          campo: "canal-" + k,
        });
  }
  const convs = r.conversoes.filter((c) => c.unidade);
  if (new Set(convs.map((c) => c.unidade)).size !== convs.length)
    e.push({ mensagem: "A mesma unidade aparece em duas conversões.", etapa: 0 });
  if (convs.some((c) => !((lerNumero(c.quantidade) ?? 0) > 0) || !((lerNumero(c.unidadesIndividuais) ?? 0) > 0)))
    e.push({ mensagem: "Quantidade e unidades individuais da conversão precisam ser maiores que zero.", etapa: 0 });
  if (classe.promocao)
    ProdutoRegras.validarPromocoesDoProduto(r.promocoes).forEach((m) => e.push({ mensagem: m, etapa: 3 }));
  return e;
}

/* ---------- O que vai para o servidor ---------- */
export function paraGravar(op: Opcoes, r: Rascunho, p: ProdutoResposta | null, classe: Classe) {
  const anteriorDados = p?.dados ?? {};
  const qtd = Math.max(1, Math.trunc(Number(r.qtdEmbalagem) || 1));
  const gram = r.gramatura.trim() === "" ? 0 : (lerNumero(r.gramatura) ?? 0);
  const validade = r.validadeBalanca === "" ? null : Number(r.validadeBalanca);
  const descricao = descricaoDe(r);
  const nos = new Map(op.nos.map((n) => [n.id, n]));
  const anteriorFiscal = (anteriorDados["fiscal"] ?? {}) as Record<string, unknown>;
  const fiscal = p?.appId
    ? {
        ...anteriorFiscal,
        ...fiscaisDigitados(r),
        ncm: r.ncm.replace(/\D/g, "") || null,
        cest: r.cest.replace(/\D/g, "") || null,
        categoriaFiscal: r.categoriaFiscal.trim().toLocaleUpperCase("pt-BR") || null,
      }
    : fiscalAtual(op, r, anteriorFiscal).fiscal;
  const margemPct = r.margem === "" ? null : lerNumero(r.margem);
  const precosAntes = (anteriorDados["precosCanal"] ?? {}) as Record<string, unknown>;
  let dados: Record<string, unknown> = {
    ...anteriorDados,
    habilitarAjuda: r.habilitarAjuda,
    fotoUrl: r.fotoUrl,
    quantidadeIndividual: gram,
    unidadeIndividual: r.medida,
    pesavel: r.balanca,
    teclaBalanca: r.balanca ? ProdutoRegras.TECLA_BALANCA_FIXA : null,
    validadeBalanca: r.balanca ? validade : null,
    embalagem: r.embalagem,
    cDe: r.embalagem ? r.cDe : null,
    qtdEmbalagem: qtd,
    medidaCompra: r.medidaCompra,
    compraAproximada: r.aproximado,
    setorEstoque: r.localId ? (nos.get(r.localId)?.nome ?? "") : r.setorEstoqueTexto,
    areaEstoque: r.areaEstoque,
    lugarIds: r.lugarIds,
    estoqueMin: r.estoqueMin === "" ? null : lerNumero(r.estoqueMin),
    estoqueMax: r.estoqueMax === "" ? null : lerNumero(r.estoqueMax),
    setorVenda1: r.setorVenda1.trim(),
    setorVenda2: r.setorVenda2.trim(),
    areaVenda: r.areaVenda || null,
    // Preço por canal (P-71): só os canais preenchidos; os de antes, de canal que não existe mais, ficam guardados.
    precosCanal: {
      ...Object.fromEntries(Object.entries(precosAntes).filter(([k]) => !op.canais.some((c) => c.id === k))),
      ...Object.fromEntries(
        Object.entries(r.precosCanal)
          .filter(([, v]) => v.trim() !== "")
          .map(([k, v]) => [k, Math.round((lerMoeda(v) ?? 0) * 100) / 100]),
      ),
    },
    transformacao:
      r.tipo === "transformacao"
        ? {
            precisao: r.precisao || null,
            quantidade: r.qtdTransf === "" ? null : Number(r.qtdTransf),
            unidade: r.unidTransf || null,
            produtoReceituario: r.receituario.trim() || null,
            refReceituario: r.refReceituario.trim() || null,
          }
        : null,
    promocoes: classe.promocao ? r.promocoes : [],
    conversoes: r.conversoes
      .filter((c) => c.unidade)
      .map((c) => ({
        unidade: c.unidade,
        quantidade: lerNumero(c.quantidade) || 1,
        unidadesIndividuais: lerNumero(c.unidadesIndividuais) || 1,
      })),
    fiscal,
    nomeExibicao: nomeFinalDe(r),
  };
  // P-76: a unidade de estoque é UN, KG ou LT (o conteúdo, ex.: 350 ML, fica na quantidade individual).
  if (!p) dados = { ...dados, unidade: unidadeDeEstoque(r.medidaCompra, r.medida), criadoEm: new Date().toISOString() };
  let c: Record<string, unknown> = ProdutoRegras.normalizarTextosProduto<Record<string, unknown>>({
    nomeCatalogo: r.nome.trim(),
    descricao,
    marca: r.marca.trim(),
    ...dados,
  });
  // Fabricado: o que é da Etapa 1 vai como está (só muda na Ficha). Base: o que é de venda fica como estava (não aparece, não é apagado).
  if (classe.fabricado && p) {
    c = {
      ...c,
      nomeCatalogo: p.nome,
      marca: p.marca ?? "",
      fotoUrl: anteriorDados["fotoUrl"] ?? null,
      estoqueMin: anteriorDados["estoqueMin"] ?? null,
      estoqueMax: anteriorDados["estoqueMax"] ?? null,
    };
  }
  if (!classe.vendido && p) {
    c = {
      ...c,
      precosCanal: anteriorDados["precosCanal"] ?? {},
      setorVenda1: anteriorDados["setorVenda1"] ?? "",
      setorVenda2: anteriorDados["setorVenda2"] ?? "",
      areaVenda: anteriorDados["areaVenda"] ?? null,
    };
  }
  const {
    nomeCatalogo,
    descricao: desc,
    marca,
    ...resto
  } = c as Record<string, unknown> & { nomeCatalogo: string; descricao: string; marca: string };
  const ativo = classe.fabricado && p ? p.status === "ativo" : r.ativo;
  const vendaGuardada = !classe.vendido && p;
  return {
    nome: String(nomeCatalogo),
    descricao: String(desc || nomeCatalogo),
    marca: marca || null,
    codigoBarras: r.codigoBarras.replace(/\D/g, "") || (p ? p.codigoBarras : null),
    tipo: classe.fabricado && p ? p.tipo : r.tipo,
    status: ativo ? "ativo" : "inativo",
    liberadoCompra: ativo ? r.liberadoCompra : false,
    grupoId: classe.fabricado && p ? p.grupoId : r.grupoId || null,
    subgrupoId: r.subgrupoId || null,
    localId: r.localId || null,
    custo: r.custo.trim() === "" ? null : Math.round((lerMoeda(r.custo) ?? 0) * 100) / 100,
    margem: vendaGuardada
      ? p.margem == null
        ? null
        : Number(p.margem)
      : margemPct == null
        ? null
        : Math.round((margemPct / 100) * 1e6) / 1e6,
    precoVenda: vendaGuardada ? (p.precoVenda == null ? null : Number(p.precoVenda)) : precoCalculado(op, r),
    calculoAutomatico: vendaGuardada ? p.calculoAutomatico : r.auto,
    dados: resto,
    locaisVendaIds: classe.vendido ? r.locaisVendaIds : [],
    setorResponsavelId: p?.setorResponsavelId ?? null,
    cargoResponsavelId: p?.cargoResponsavelId ?? null,
    // P-76: no fabricado, vendido e insumo saem da Ficha (final ou base); aqui só o transferível.
    ...(classe.fabricado ? {} : { vendido: r.vendido, insumo: r.insumo, materialUso: r.materialUso }),
    transferivel: r.transferivel,
    ...(p ? { versao: p.versao } : {}),
  };
}
