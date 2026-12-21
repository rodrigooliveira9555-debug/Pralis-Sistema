import {
  PatrimonioDominio,
  ProdutoFiscal,
  ProdutoRegras,
  aceitaPromocao,
  ehFabricado,
  ehLocalDeVenda,
  ehVendido,
  unidadeDeEstoque,
  type EstoqueHorario,
  type FichaResposta,
  type NivelCascata,
  type OpcoesFicha,
  type ParametrosProdutos,
  type ProdutoResposta,
} from "@cicluz/shared";
import { chamarApi } from "../../api/cliente";
import { escreverNumero, lerNumero } from "../../componentes/Campos";
import {
  deComoSePede,
  errosDoPedido,
  paraComoSePede,
  pedidoEmBranco,
  pedidoVazio,
  unidadeDoPedido,
  type RascunhoPedido,
} from "./ComoSePede";
import { deNiveis, errosDaCascata, paraNiveis, type BemDoNivel, type RascunhoNivel } from "./EstoqueCascata";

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
// Ficha, Bloco B (B3/B4, 10/12/2026): o "Como se pede" é uma etapa própria do fabricado, depois da produção (o comprado não a vê).
export const ETAPAS = [
  "Cadastro básico",
  "Cadastro de produção",
  "Como se pede",
  "Cadastro da loja",
  "Cadastro de promoção",
  "Cadastro fiscal",
  "Revisão dos dados",
] as const;
/** O número de cada etapa em ETAPAS. */
export const ETAPA = { basico: 0, producao: 1, pedido: 2, loja: 3, promocao: 4, fiscal: 5, revisao: 6 } as const;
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
export type BemLocal = BemDoNivel & { subgrupoRetId: unknown };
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
  /** Bloco B: processos, equipamentos e bases do Como se pede (null = não carregou) e os estoques de horário. */
  ficha: OpcoesFicha | null;
  estoquesHorario: EstoqueHorario[];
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
  const [{ documentos }, patrimonio, resumo, parametros, ficha, estoquesHorario] = await Promise.all([
    chamarApi<{ documentos: Documento[] }>(`/documentos?chaves=${encodeURIComponent(chaves)}`),
    chamarApi<{
      bens: {
        id: string;
        nome: string;
        numero: string | null;
        situacao: string;
        categoria: string | null;
        dados: Record<string, unknown>;
      }[];
    }>("/patrimonio/resumo").catch(() => ({ bens: [] })),
    chamarApi<{ produtos: ProdutoResposta[] }>("/produtos/resumo"),
    chamarApi<ParametrosProdutos>("/produtos/parametros").catch(() => ({ arredondamentoPreco: 1 })),
    chamarApi<OpcoesFicha>("/fichas/opcoes").catch(() => null),
    chamarApi<EstoqueHorario[]>("/estoques-horario").catch(() => []),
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
      categoria: b.categoria,
      // Bloco D (D4): a capacidade do bem (os ciclos; o de antes, com uma capacidade, vale como um ciclo) para o aviso da cascata.
      ciclos: PatrimonioDominio.ciclosDoBem(b.dados as PatrimonioDominio.Bem).map((c) => ({
        unidade: c.unidade,
        maximo: c.maximo,
        utensilioId: c.utensilioId,
      })),
      subgrupoRetId: b.dados["subgrupoRetId"],
    })),
    catalogo: resumo.produtos,
    saldo: (id) => estados.get(id) ?? 0,
    historicoAntigo: (id) => historico.filter((h) => h.produtoId === id),
    arredondamentoPreco: parametros.arredondamentoPreco,
    ficha,
    estoquesHorario,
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
/** Um nível da compra na tela: a quantidade fica como digitada ("0,400") e é lida ao gravar. */
export type NivelForm = { unidade: string; quantidade: string };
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
  /** P-92: ingrediente vendido por unidade (ovo): quanto pesa cada unidade, em gramas. Entra no peso e na tabela nutricional da ficha. */
  pesoUnidade: string;
  /** P-92: ingrediente em KG ou LT (lata de milho): o peso drenado de cada embalagem, sem o líquido (G ou ML). Só fica registrado. */
  pesoDrenado: string;
  /** P-96: densidade (g por ml) do líquido, para a nutrição da ficha pesar o que vai em litro (óleo 0,92). Vazio = 1. */
  densidade: string;
  /** Produto comprado pronto (não fabricado): tem referência de venda própria. Vem do produto (ou da escolha do produto novo) e não muda. */
  comprado: boolean;
  /** Fabricado (Bloco B, B1): final ou base. Escolher o papel escolhe o grupo FAB. PRÓPRIA PROD FINAL ou BASE. null = ainda não escolhido. */
  papel: "final" | "base" | null;
  /** O Como se pede do fabricado (B3/B4) e o que é do produto, mas se pergunta nele: setor responsável e prazo da ficha (B6, AAAA-MM-DD). */
  pedido: RascunhoPedido;
  setorResponsavelId: string;
  prazoFicha: string;
  /** Bloco D: os níveis do estoque em cascata do produto base (vazio = sem cascata; o último é o estoque do produto). */
  cascata: RascunhoNivel[];
  /** Unidade de estoque do produto já cadastrado (não muda); "" no novo, que a tira da cadeia. */
  unidadeEstoque: string;
  // "Como se compra" encadeado (09/12/2026): os níveis, as referências marcadas e a principal (ProdutoRegras.CompraEncadeada).
  compraNiveis: NivelForm[];
  compraRefs: string[];
  compraPrincipal: string;
  aproximado: boolean;
  // Referência de venda (09/12/2026): nome + este conteúdo, sem a marca ("CX DE OVOS 360 UN", "TALENTO 85 G").
  vendaQtd: string;
  vendaUnidade: string;
  /** Tipo de antes (revenda/transformação): não se escolhe mais na tela (08/12/2026, "O que é este produto?" no lugar). */
  tipo: "revenda" | "transformacao";
  // P-76 (G2.01 a G2.03 e G2.08): o que o produto é (pode ser mais de um) e se é transferível.
  vendido: boolean;
  insumo: boolean;
  materialUso: boolean;
  transferivel: boolean;
  grupoId: string;
  subgrupoId: string;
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
    pesoUnidade: "",
    pesoDrenado: "",
    densidade: "",
    comprado: true,
    papel: null,
    pedido: pedidoVazio(),
    setorResponsavelId: "",
    prazoFicha: "",
    cascata: [],
    unidadeEstoque: "",
    compraNiveis: [],
    compraRefs: [],
    compraPrincipal: "",
    aproximado: false,
    vendaQtd: "",
    vendaUnidade: "",
    tipo: "revenda",
    vendido: true,
    insumo: false,
    materialUso: false,
    transferivel: false,
    grupoId: "",
    subgrupoId: "",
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

/**
 * Produto novo de fabricação própria (B1): nasce no cadastro, sem compra, com a marca da empresa (E1.03), o peso da unidade em UN (muda
 * em "Cada unidade pesa quanto?") e o papel por escolher.
 */
export function vazioFabricado(op: Opcoes): Rascunho {
  return {
    ...vazio(op),
    comprado: false,
    liberadoCompra: false,
    tipo: "transformacao",
    marca: op.ficha?.marcaPadrao ?? "",
    gramatura: "",
    medida: "UN",
  };
}

export function deProduto(
  p: ProdutoResposta,
  op: Opcoes,
  ficha: FichaResposta | null = null,
  niveis: readonly NivelCascata[] = [],
): Rascunho {
  const d = p.dados;
  const f = (d["fiscal"] ?? {}) as Record<string, unknown>;
  const nos = new Set(op.nos.map((n) => n.id));
  const lugares = Array.isArray(d["lugarIds"]) ? (d["lugarIds"] as string[]).filter((id) => nos.has(id)) : [];
  // Produto de antes (sem os níveis): lido pelos campos de antes, no formato novo; vira formato novo quando for salvo.
  const compra = ProdutoRegras.compraDosCamposAntigos(d);
  const temVenda = d["vendaUnidade"] != null;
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
    pesoUnidade: Number(d["pesoUnidadeG"]) > 0 ? decimal(d["pesoUnidadeG"]) : "",
    pesoDrenado: Number(d["pesoDrenado"]) > 0 ? decimal(d["pesoDrenado"]) : "",
    densidade: Number(d["densidade"]) > 0 ? decimal(d["densidade"]) : "",
    comprado: p.origem !== "fabricado",
    papel: p.origem === "fabricado" ? (p.papelProducao ?? "final") : null,
    pedido: deComoSePede(ficha?.comoSePede ?? null),
    setorResponsavelId: texto(p.setorResponsavelId),
    prazoFicha: texto(p.prazoFicha),
    cascata: deNiveis(niveis),
    unidadeEstoque: texto(d["unidade"]),
    compraNiveis: compra.niveis.map((x, i) => ({
      unidade: x.unidade,
      quantidade: i === 0 || x.quantidade == null ? "" : decimal(x.quantidade),
    })),
    compraRefs: compra.referencias,
    compraPrincipal: compra.principal,
    aproximado: compra.aproximado,
    // A descrição do PDV dos produtos de antes não muda: a venda começa com o conteúdo que eles já têm (85 G).
    vendaQtd: temVenda
      ? decimal(d["vendaQuantidade"] ?? "")
      : Number(d["quantidadeIndividual"]) > 0
        ? decimal(d["quantidadeIndividual"])
        : "",
    vendaUnidade: temVenda ? texto(d["vendaUnidade"]) : texto(d["unidadeIndividual"]),
    tipo: p.tipo,
    vendido: p.vendido,
    insumo: p.insumo,
    materialUso: p.materialUso,
    transferivel: p.transferivel,
    grupoId: texto(p.grupoId),
    subgrupoId: texto(p.subgrupoId),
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

/**
 * Tipo de antes (revenda/transformação), que não se escolhe mais na tela (pedido do Zé, 08/12/2026; decisão P-74 "revenda vira vendido,
 * transformação vira insumo"): o produto que já existe guarda o dele; o novo sai das marcações (só insumo, sem venda = transformação).
 */
export const tipoDe = (r: Rascunho, p: ProdutoResposta | null): "revenda" | "transformacao" =>
  p ? p.tipo : !r.comprado || (r.insumo && !r.vendido) ? "transformacao" : "revenda";

/* ---------- Contas da tela ---------- */
export type Classe = { fabricado: boolean; vendido: boolean; promocao: boolean };
/** O que o produto é pela tela: o fabricado (novo ou não) segue o papel escolhido no rascunho (final ou base). */
export const classeDe = (p: ProdutoResposta | null, r: Rascunho | null, tipo: string): Classe => {
  const origem = p?.origem ?? (r && !r.comprado ? "fabricado" : "comprado");
  const c = { tipo, origem, papelProducao: origem === "fabricado" ? (r?.papel ?? p?.papelProducao ?? null) : null };
  return { fabricado: ehFabricado(c), vendido: ehVendido(c), promocao: aceitaPromocao(c) };
};
/** O grupo de fabricação do papel (o marcado final ou base em MER - Grupos de Mercadorias). */
export const grupoDoPapel = (op: Opcoes, papel: "final" | "base" | null) =>
  papel
    ? (op.grupos.find((g) => g.papelProducao === papel && g.ativo) ?? op.grupos.find((g) => g.papelProducao === papel))
    : undefined;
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
/** A cadeia da compra como a regra a lê (quantidades em número). */
export function compraDe(r: Rascunho): ProdutoRegras.CompraEncadeada {
  return {
    niveis: r.compraNiveis.map((x, i) => ({ unidade: x.unidade, quantidade: i === 0 ? 1 : lerNumero(x.quantidade) })),
    aproximado: r.aproximado,
    referencias: r.compraRefs,
    principal: r.compraPrincipal,
  };
}
/** Fator da referência principal para a unidade de estoque (é por ele que o custo da embalagem vira custo da unidade). */
export function fatorPrincipal(r: Rascunho): number {
  const c = compraDe(r);
  const i = c.niveis.findIndex((x) => x.unidade === c.principal);
  return ProdutoRegras.fatorDoNivel(c.niveis, i < 0 ? 0 : i, r.unidadeEstoque || undefined) ?? 1;
}
/** Conteúdo que entra no nome: a referência de venda no comprado; a gramatura (da Ficha) no fabricado. */
const conteudoDe = (r: Rascunho) => (r.comprado ? [r.vendaQtd, r.vendaUnidade] : [r.gramatura, r.medida]);
/** P-85, resposta 6: o produto base de fabricação própria leva a marca da empresa no nome ("ARROZ PRALIS 200 G"). */
const ehBase = (r: Rascunho) => !r.comprado && r.papel === "base";
/** G1.09: nome final = referência de venda (nome + conteúdo, sem a marca desde 09/12/2026), gravado à parte. Na base, com a marca. */
export function nomeFinalDe(r: Rascunho) {
  const [q, u] = conteudoDe(r);
  return ehBase(r)
    ? ProdutoRegras.montarNomeDaBase(r.nome, r.marca, q, u)
    : ProdutoRegras.montarNomeFinal(r.nome, q, u);
}
export function descricaoDe(r: Rascunho) {
  const [q, u] = conteudoDe(r);
  if (!r.nome.trim() || !u) return "";
  return ehBase(r)
    ? ProdutoRegras.montarNomeDaBase(r.nome, r.marca, q, u)
    : ProdutoRegras.montarDescricao(r.nome, q, u);
}
export function precoCalculado(op: Opcoes, r: Rascunho) {
  const m = r.margem === "" ? null : (lerNumero(r.margem) ?? 0) / 100;
  return ProdutoRegras.calcularPrecoVenda({
    auto: r.auto,
    custo: lerMoeda(r.custo) ?? 0,
    quantidadeCaixa: fatorPrincipal(r),
    margem: m,
    margemGrupo: margemDoGrupo(op, r) ?? 0,
    precoManual: lerMoeda(r.pontual) ?? 0,
    temProduto: Boolean(r.nome.trim()),
    passoCentavos: op.arredondamentoPreco,
  });
}
/**
 * P-96 (recomendação, chamada de 11/12/2026: "margem pontual por ponto de venda"): o preço do canal a partir de uma margem digitada, com a
 * mesma conta e o mesmo arredondamento do V. Venda (custo da unidade × (1 + margem)). O que fica gravado continua sendo o preço do canal.
 */
export function precoDaMargem(op: Opcoes, r: Rascunho, margemPct: number): number {
  return ProdutoRegras.calcularPrecoVenda({
    auto: true,
    custo: lerMoeda(r.custo) ?? 0,
    quantidadeCaixa: fatorPrincipal(r),
    margem: margemPct / 100,
    margemGrupo: 0,
    precoManual: 0,
    temProduto: true,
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
/** O Como se pede vai ao servidor? No fabricado com a regra gravada, sempre; no novo (ou sem regra), só se alguma pergunta foi respondida. */
export const mandaComoSePede = (r: Rascunho, classe: Classe, temRegra: boolean) =>
  classe.fabricado && r.papel != null && (temRegra || !pedidoEmBranco(r.pedido));
/** P-96: o conteúdo de uma unidade da compra em g ou ml (lata de 200 G = 200), para conferir o peso drenado. null = sem peso/volume. */
export function gramasDoConteudo(r: Rascunho): number | null {
  const a = ProdutoRegras.camposAntigosDaCompra(compraDe(r), r.unidadeEstoque || undefined);
  const q = Number(a.quantidadeIndividual);
  const u = String(a.unidadeIndividual || "").toUpperCase();
  if (!(q > 0)) return null;
  return u === "G" || u === "ML" ? q : u === "KG" || u === "LT" ? q * 1000 : null;
}
export function errosDe(
  r: Rascunho,
  classe: Classe,
  novo: boolean,
  temGrupoAntes: boolean,
  op: Opcoes,
  temRegra = false,
): Erro[] {
  const e: Erro[] = [];
  if (!r.nome.trim()) e.push({ mensagem: "Informe o nome do produto.", etapa: 0, campo: "nome" });
  if (classe.fabricado && !r.papel)
    e.push({ mensagem: "Diga se o produto é final ou base.", etapa: ETAPA.basico, campo: "papel" });
  if (classe.fabricado && r.papel && !grupoDoPapel(op, r.papel))
    e.push({
      mensagem: `Falta o grupo ${r.papel === "final" ? "FAB. PRÓPRIA PROD FINAL" : "FAB. PRÓPRIA PROD BASE"} em MER - Grupos de Mercadorias.`,
      etapa: ETAPA.basico,
      campo: "papel",
    });
  // B3/B4: o Como se pede (etapa própria do fabricado) e o estoque mínimo e máximo do "pede ao estoque".
  if (r.papel && mandaComoSePede(r, classe, temRegra))
    for (const [campo, mensagem] of Object.entries(errosDoPedido(r.pedido, r.papel, op.ficha)))
      e.push({ mensagem, etapa: ETAPA.pedido, campo: "pedido." + campo });
  if (classe.fabricado) {
    const min = r.estoqueMin.trim() === "" ? null : lerNumero(r.estoqueMin);
    const max = r.estoqueMax.trim() === "" ? null : lerNumero(r.estoqueMax);
    if ((min != null && min < 0) || (max != null && max < 0))
      e.push({
        mensagem: "O estoque mínimo e o máximo são números de 0 para cima.",
        etapa: ETAPA.pedido,
        campo: "pedido.estoqueMin",
      });
    if (min != null && max != null && min >= max)
      e.push({
        mensagem: "O estoque mínimo deve ser menor que o máximo.",
        etapa: ETAPA.pedido,
        campo: "pedido.estoqueMax",
      });
  }
  // Bloco D: os níveis da cascata (só no base), pelas regras do shared.
  if (classe.fabricado && r.papel === "base")
    for (const x of errosDaCascata(r.cascata))
      e.push({ mensagem: x.mensagem, etapa: ETAPA.pedido, campo: "pedido." + x.campo });
  if (r.comprado) {
    const v = r.vendaQtd.trim() === "" ? 0 : lerNumero(r.vendaQtd);
    if (v == null || v < 0)
      e.push({ mensagem: "Informe o conteúdo da venda (0 ou mais).", etapa: 0, campo: "vendaQtd" });
    // Sem conteúdo, a referência de venda é só o nome; com conteúdo, precisa da unidade.
    if ((v ?? 0) > 0 && !r.vendaUnidade)
      e.push({ mensagem: "Escolha a unidade da referência de venda.", etapa: 0, campo: "vendaUnidade" });
  } else {
    const gram = r.gramatura.trim() === "" ? 0 : lerNumero(r.gramatura);
    if (gram == null || gram < 0)
      e.push({ mensagem: "Informe a quantidade (0 ou mais).", etapa: 0, campo: "gramatura" });
    if (!r.medida) e.push({ mensagem: "Escolha a unidade individual.", etapa: 0, campo: "medida" });
  }
  if (!r.grupoId && (novo || temGrupoAntes) && !classe.fabricado)
    e.push({
      mensagem: "Selecione o grupo de mercadorias para aplicar os impostos.",
      etapa: ETAPA.producao,
      campo: "grupo",
    });
  const validade = r.validadeBalanca === "" ? null : Number(r.validadeBalanca);
  ProdutoRegras.validarBalanca({ pesavel: r.balanca, validadeBalanca: validade }).forEach((m) =>
    e.push({ mensagem: m, etapa: 0, campo: "validadeBalanca" }),
  );
  if (r.comprado && r.insumo)
    for (const [campo, nome] of [
      ["pesoUnidade", "O peso de cada unidade"],
      ["pesoDrenado", "O peso drenado"],
    ] as const)
      if (r[campo].trim() !== "" && !((lerNumero(r[campo]) ?? 0) > 0))
        e.push({ mensagem: `${nome} é um número maior que zero (ou vazio).`, etapa: ETAPA.basico, campo });
  // P-96: densidade de alimento líquido fica entre 0,5 e 2 g/ml (óleo 0,92; leite 1,03; mel 1,4).
  if (r.comprado && r.insumo && r.densidade.trim() !== "") {
    const dens = lerNumero(r.densidade) ?? 0;
    if (!(dens >= 0.5 && dens <= 2))
      e.push({
        mensagem: "A densidade fica entre 0,5 e 2 g por ml (óleo 0,92; leite 1,03).",
        etapa: ETAPA.basico,
        campo: "densidade",
      });
  }
  // P-96: o drenado é o que sobra sem o líquido, menor que o conteúdo da embalagem (em g ou ml).
  if (r.comprado && r.insumo && (lerNumero(r.pesoDrenado) ?? 0) > 0) {
    const conteudoG = gramasDoConteudo(r);
    if (conteudoG != null && (lerNumero(r.pesoDrenado) ?? 0) >= conteudoG)
      e.push({
        mensagem: `O peso drenado é menor que o conteúdo da embalagem (${escreverNumero(conteudoG)} g ou ml).`,
        etapa: ETAPA.basico,
        campo: "pesoDrenado",
      });
  }
  // No fabricado não liberado para compra, "Como se compra" não aparece: não confere o que a pessoa não vê. Compra pela metade não trava:
  // o produto liberado fica pendente em "como se compra" (como antes); só o que está errado (unidade repetida, quantidade) trava.
  const comoSeCompraAparece = !classe.fabricado || r.liberadoCompra;
  if (comoSeCompraAparece)
    ProdutoRegras.problemasDaCompra(compraDe(r), false).forEach((m) =>
      e.push({ mensagem: m, etapa: 0, campo: "compra" }),
    );
  // Mínimo e máximo em múltiplos da referência principal (a regra de antes, com a Qt. embalagem = o fator dela).
  const qtd = fatorPrincipal(r);
  if (!classe.fabricado) {
    const min = r.estoqueMin === "" ? null : lerNumero(r.estoqueMin);
    const max = r.estoqueMax === "" ? null : lerNumero(r.estoqueMax);
    if (min != null && max != null && min > max)
      e.push({ mensagem: "O máximo não pode ser menor que o mínimo.", etapa: ETAPA.loja, campo: "estoqueMax" });
    ProdutoRegras.validarEstoquePorEmbalagem({ quantidadeCaixa: qtd, estoqueMin: min, estoqueMax: max }).forEach((x) =>
      e.push({ mensagem: x.mensagem, etapa: ETAPA.loja, campo: x.campo }),
    );
  }
  if (classe.vendido) {
    const m = r.margem === "" ? null : lerNumero(r.margem);
    if (m != null && (m < 0 || m > 1000))
      e.push({ mensagem: "A margem precisa ficar entre 0% e 1000%.", etapa: ETAPA.loja, campo: "margem" });
    for (const [k, v] of Object.entries(r.precosCanal))
      if (v.trim() !== "" && !((lerMoeda(v) ?? 0) > 0))
        e.push({
          mensagem: "O preço do canal precisa ser maior que zero (ou deixe em branco para usar o V. Venda).",
          etapa: ETAPA.loja,
          campo: "canal-" + k,
        });
  }
  if (classe.promocao)
    ProdutoRegras.validarPromocoesDoProduto(r.promocoes).forEach((m) => e.push({ mensagem: m, etapa: ETAPA.promocao }));
  return e;
}

/* ---------- O que vai para o servidor ---------- */
export function paraGravar(op: Opcoes, r: Rascunho, p: ProdutoResposta | null, classe: Classe, temRegra = false) {
  const anteriorDados = p?.dados ?? {};
  const gram = r.gramatura.trim() === "" ? 0 : (lerNumero(r.gramatura) ?? 0);
  // "Como se compra" encadeado: grava os níveis e as referências, e os campos de antes pela referência principal (o Compras, a
  // conferência e a Produção leem estes). No fabricado, o conteúdo (quantidade individual) é da Ficha e não muda aqui.
  const comoSeCompraAparece = !classe.fabricado || r.liberadoCompra;
  const compra = compraDe(r);
  const antigos = ProdutoRegras.camposAntigosDaCompra(compra, r.unidadeEstoque || undefined);
  const camposCompra: Record<string, unknown> = comoSeCompraAparece
    ? {
        compraNiveis: compra.niveis,
        compraReferencias: compra.referencias.filter((u) => compra.niveis.some((x) => x.unidade === u)),
        compraPrincipal: compra.principal,
        embalagem: antigos.embalagem,
        cDe: antigos.embalagem ? antigos.cDe : null,
        qtdEmbalagem: antigos.qtdEmbalagem,
        medidaCompra: antigos.medidaCompra,
        compraAproximada: compra.aproximado,
      }
    : {};
  const conteudo = r.comprado
    ? comoSeCompraAparece
      ? { quantidadeIndividual: antigos.quantidadeIndividual, unidadeIndividual: antigos.unidadeIndividual }
      : {}
    : { quantidadeIndividual: gram, unidadeIndividual: r.medida };
  const venda = r.comprado
    ? { vendaQuantidade: r.vendaQtd.trim() === "" ? null : lerNumero(r.vendaQtd), vendaUnidade: r.vendaUnidade }
    : {};
  const validade = r.validadeBalanca === "" ? null : Number(r.validadeBalanca);
  // Produto que já existe: a descrição gravada (a do PDV, às vezes vinda do app de produtos) só é refeita quando o nome, o peso ou a unidade
  // mudam. Antes, salvar qualquer etapa refazia a descrição e trocava "BOLO NO POTE CENOURA" por "BOLO NO POTE CENOURA UN" (Zé, 11/12/2026).
  const descricao = p && descricaoDe(deProduto(p, op)) === descricaoDe(r) ? p.descricao : descricaoDe(r);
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
    ...conteudo,
    ...venda,
    pesavel: r.balanca,
    teclaBalanca: r.balanca ? ProdutoRegras.TECLA_BALANCA_FIXA : null,
    validadeBalanca: r.balanca ? validade : null,
    // P-92: só o comprado que é ingrediente tem o peso da unidade e o peso drenado.
    pesoUnidadeG: r.comprado && r.insumo && (lerNumero(r.pesoUnidade) ?? 0) > 0 ? lerNumero(r.pesoUnidade) : null,
    pesoDrenado: r.comprado && r.insumo && (lerNumero(r.pesoDrenado) ?? 0) > 0 ? lerNumero(r.pesoDrenado) : null,
    densidade: r.comprado && r.insumo && (lerNumero(r.densidade) ?? 0) > 0 ? lerNumero(r.densidade) : null,
    ...camposCompra,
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
    // "transformacao" e "conversoes" não são mais digitados (08/12/2026): o peso vem de "Cada unidade tem quanto?" e a embalagem, de
    // "Como se compra". O que já estava salvo continua como estava (vem no ...anteriorDados) e a Produção ainda o lê onde falta o peso.
    promocoes: classe.promocao ? r.promocoes : [],
    fiscal,
    nomeExibicao: nomeFinalDe(r),
  };
  const comComoSePede = mandaComoSePede(r, classe, temRegra);
  // P-76: a unidade de estoque é UN, KG ou LT (o conteúdo, ex.: 350 ML, fica na quantidade individual). O fabricado novo com o Como se pede
  // conta na unidade do pedido (kg → KG; un → UN), como nascia na Ficha: é ela que a Produção lê (a massa do base sai em KG).
  if (!p)
    dados = {
      ...dados,
      unidade: comComoSePede
        ? unidadeDoPedido(r.pedido, op.ficha) === "kg"
          ? "KG"
          : "UN"
        : ProdutoRegras.unidadeDeEstoqueDaCompra(compra.niveis) || unidadeDeEstoque("", r.medida),
      criadoEm: new Date().toISOString(),
    };
  let c: Record<string, unknown> = ProdutoRegras.normalizarTextosProduto<Record<string, unknown>>({
    nomeCatalogo: r.nome.trim(),
    descricao,
    marca: r.marca.trim(),
    ...dados,
  });
  // Base: o que é de venda fica como estava (não aparece, não é apagado). Desde o Bloco B (B2) a identidade do fabricado é daqui mesmo.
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
  const ativo = r.ativo;
  const vendaGuardada = !classe.vendido && p;
  const grupoFabricado = classe.fabricado ? (grupoDoPapel(op, r.papel)?.id ?? r.grupoId) : "";
  return {
    nome: String(nomeCatalogo),
    descricao: String(desc || nomeCatalogo),
    marca: marca || null,
    codigoBarras: r.codigoBarras.replace(/\D/g, "") || (p ? p.codigoBarras : null),
    tipo: tipoDe(r, p),
    status: ativo ? "ativo" : "inativo",
    liberadoCompra: ativo ? r.liberadoCompra : false,
    // Fabricado: o grupo é o de fabricação do papel (final ou base); o subgrupo é o escolhido dentro dele.
    grupoId: classe.fabricado ? grupoFabricado || null : r.grupoId || null,
    subgrupoId: classe.fabricado && grupoFabricado !== r.grupoId ? null : r.subgrupoId || null,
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
    // P-76: o setor que responde pelo pedido é perguntado no Como se pede do fabricado final; nos outros fica o que o produto tem.
    setorResponsavelId:
      classe.fabricado && r.papel === "final" ? r.setorResponsavelId || null : (p?.setorResponsavelId ?? null),
    cargoResponsavelId: p?.cargoResponsavelId ?? null,
    // P-76: no fabricado, o vendido sai do papel. P-92: o final pode ser também Transformação / base (insumo); o base é sempre insumo.
    ...(classe.fabricado
      ? r.papel
        ? { vendido: r.papel === "final", insumo: r.papel === "base" || r.insumo }
        : {}
      : { vendido: r.vendido, insumo: r.insumo, materialUso: r.materialUso }),
    transferivel: r.transferivel,
    // Bloco B: o Como se pede e o prazo da ficha vão junto (só no fabricado); sem o campo, o servidor não mexe.
    ...(classe.fabricado && r.papel
      ? {
          comoSePede: comComoSePede ? paraComoSePede(r.pedido, r.papel, op.ficha) : null,
          prazoFicha: r.prazoFicha || null,
          // Bloco D: os níveis da cascata (só o base tem; o final manda a lista vazia: trocar de papel não deixa cascata calada).
          estoqueNiveis: r.papel === "base" ? paraNiveis(r.cascata) : [],
        }
      : {}),
    ...(p ? { versao: p.versao } : {}),
  };
}
