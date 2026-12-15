import { naUnidadeDoEstoque, type ProdutoParaConverter } from "./ficha-tecnica-contas.ts";

/*
 * P-97, entrega 1 (Zé, 15/12/2026): a ficha técnica usa o nome comum (o ingrediente da TACO) e o custo vem da COMPRA RECENTE MAIS BARATA.
 *  - Junta as compras recebidas nos últimos N dias (Parâmetros de Custo; vazio = 90) de todas as marcas do nome comum, compara em R$ por
 *    quilo (ou litro, ou unidade) do que se aproveita, e vale a mais barata. A marca barata que não se compra mais não entra.
 *  - Sem compra no período: a compra mais recente, de qualquer marca. Sem compra nenhuma: o custo do cadastro (da marca de referência da
 *    linha; sem ele, o mais barato do cadastro entre as marcas).
 * Regras puras: o servidor lê as compras (documento cicluz-compras-v1) e os produtos e chama estas funções.
 */
export const JANELA_COMPRA_PADRAO_DIAS = 90;

/** Uma compra recebida: a marca, o custo da unidade de estoque dela (o "valor unitário" do Compras) e quando entrou. */
export type CompraRecebida = { produtoId: string; custoUnitario: number; em: string };
export type OrigemDoCusto = "compra_recente" | "compra_antiga" | "cadastro" | "sem_custo";
export type MarcaEscolhida = {
  ingredienteId: string;
  /** A marca que vale (null = o nome comum não tem marca nenhuma). */
  produtoId: string | null;
  /** Custo da unidade de estoque da marca (o que a conta da ficha usa). */
  custoUnitario: number | null;
  /** Para comparar marcas: R$ por quilo, litro ou unidade. */
  precoBase: number | null;
  unidadeBase: "KG" | "LT" | "UN" | null;
  origem: OrigemDoCusto;
  /** Data da compra que deu o preço (ISO), quando veio de compra. */
  compraEm: string | null;
  janelaDias: number;
  /** As marcas do nome comum que têm custo no cadastro (sem compra, a linha fica com a marca dela se estiver aqui: "como hoje"). */
  marcasComCadastro: string[];
};
export type ProdutoDaMarca = ProdutoParaConverter & { id: string; custoUnitario?: number | null; /** false = marca inativa no cadastro (não é escolhida). */ ativo?: boolean };

const numero = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN);
const dataValida = (v: unknown): v is string => typeof v === "string" && !Number.isNaN(Date.parse(v));

/**
 * As compras recebidas do documento do Compras: cada entrada de estoque de recebimento (movimentos "recebimento_compra", com a data em que
 * entrou) com o valor unitário do item do pedido. Pedido recebido sem o movimento (cópia antiga): a data do último evento de recebimento.
 */
export function comprasRecebidasDoDocumento(doc: unknown): CompraRecebida[] {
  const d = (doc && typeof doc === "object" ? doc : {}) as { pedidos?: unknown; movimentos?: unknown };
  const pedidos = (Array.isArray(d.pedidos) ? d.pedidos : []) as { id?: unknown; status?: unknown; itens?: unknown; eventos?: unknown }[];
  const movimentos = (Array.isArray(d.movimentos) ? d.movimentos : []) as { tipo?: unknown; pedidoId?: unknown; produtoId?: unknown; em?: unknown; entrada?: unknown }[];
  const itensDo = (p: (typeof pedidos)[number]) => (Array.isArray(p.itens) ? p.itens : []) as { produtoId?: unknown; custo?: unknown; recebida?: unknown }[];
  // O que entrou no estoque conta mesmo se o pedido foi cancelado depois (o resto dele não chegou).
  const porId = new Map(pedidos.filter((p) => typeof p.id === "string").map((p) => [p.id as string, p]));
  const compras: CompraRecebida[] = [];
  const comMovimento = new Set<string>();
  for (const m of movimentos) {
    if (m.tipo !== "recebimento_compra" || typeof m.pedidoId !== "string" || typeof m.produtoId !== "string" || !dataValida(m.em) || !(numero(m.entrada) > 0)) continue;
    const ped = porId.get(m.pedidoId);
    const item = ped ? itensDo(ped).find((i) => i.produtoId === m.produtoId) : null;
    const custo = numero(item?.custo);
    if (!(custo > 0)) continue;
    compras.push({ produtoId: m.produtoId, custoUnitario: custo, em: m.em });
    comMovimento.add(m.pedidoId + "|" + m.produtoId);
  }
  for (const ped of porId.values()) {
    if (ped.status === "cancelado") continue;
    const eventos = (Array.isArray(ped.eventos) ? ped.eventos : []) as { status?: unknown; em?: unknown }[];
    const ultimo = eventos.filter((e) => (e.status === "recebido" || e.status === "recebido_parcial") && dataValida(e.em)).map((e) => e.em as string).sort().pop();
    if (!ultimo) continue;
    for (const i of itensDo(ped)) {
      if (typeof i.produtoId !== "string" || comMovimento.has(ped.id + "|" + i.produtoId)) continue;
      const custo = numero(i.custo);
      if (numero(i.recebida) > 0 && custo > 0) compras.push({ produtoId: i.produtoId, custoUnitario: custo, em: ultimo });
    }
  }
  return compras;
}

const BASES = ["KG", "LT", "UN"] as const;
/** Quantas unidades de estoque da marca fazem 1 kg (ou 1 l, ou 1 un) do que se aproveita; null = não converte. */
function porBase(p: ProdutoDaMarca, base: (typeof BASES)[number]): number | null {
  const q = naUnidadeDoEstoque(1, base, p);
  return q != null && q > 0 ? q : null;
}

/**
 * A marca do nome comum e o custo dela, pela regra da entrega 1. marcas = as marcas ligadas ao nome comum, na ordem; referencia = a marca
 * gravada na linha (ou a principal), usada no "custo do cadastro" quando não há compra.
 */
export function escolherMarca(args: {
  ingredienteId: string;
  marcas: readonly string[];
  referencia: string | null;
  produto: (id: string) => ProdutoDaMarca | null | undefined;
  compras: readonly CompraRecebida[];
  hoje: Date;
  janelaDias?: number | null;
}): MarcaEscolhida {
  const janelaDias = args.janelaDias && args.janelaDias > 0 ? Math.floor(args.janelaDias) : JANELA_COMPRA_PADRAO_DIAS;
  // Marca inativa no cadastro não é escolhida (descontinuada); se todas estiverem inativas, valem todas.
  const existentes = [...new Set(args.marcas)].filter((id) => args.produto(id));
  const ativas = existentes.filter((id) => args.produto(id)?.ativo !== false);
  const marcas = ativas.length ? ativas : existentes;
  const marcasComCadastro = marcas.filter((id) => Number(args.produto(id)?.custoUnitario) > 0);
  const vazio: MarcaEscolhida = { ingredienteId: args.ingredienteId, produtoId: null, custoUnitario: null, precoBase: null, unidadeBase: null, origem: "sem_custo", compraEm: null, janelaDias, marcasComCadastro };
  if (!marcas.length) return { ...vazio, produtoId: args.referencia && args.produto(args.referencia) ? args.referencia : null };
  // A base da comparação: a primeira (kg, l, un) em que a marca de referência (ou a primeira marca) converte.
  const ref = args.produto(args.referencia && marcas.includes(args.referencia) ? args.referencia : marcas[0]!)!;
  const base = BASES.find((b) => porBase(ref, b) != null) ?? null;
  const preco = (produtoId: string, custo: number) => {
    const p = args.produto(produtoId);
    const q = p && base ? porBase(p, base) : null;
    // Sem base comum, só se compara a marca de referência (pela unidade de estoque dela).
    if (q != null) return custo * q;
    return produtoId === ref.id ? custo : null;
  };
  const daMarca = args.compras
    .filter((c) => marcas.includes(c.produtoId) && c.custoUnitario > 0 && dataValida(c.em))
    .map((c) => ({ ...c, precoBase: preco(c.produtoId, c.custoUnitario) }))
    .filter((c): c is CompraRecebida & { precoBase: number } => c.precoBase != null && Number.isFinite(c.precoBase));
  const desde = args.hoje.getTime() - janelaDias * 86_400_000;
  const recentes = daMarca.filter((c) => Date.parse(c.em) >= desde);
  const pronta = (c: CompraRecebida & { precoBase: number }, origem: OrigemDoCusto): MarcaEscolhida => ({
    ...vazio, produtoId: c.produtoId, custoUnitario: c.custoUnitario, precoBase: arred(c.precoBase), unidadeBase: base, origem, compraEm: c.em
  });
  if (recentes.length) {
    // A mais barata; no empate, a mais recente.
    const c = [...recentes].sort((a, b) => a.precoBase - b.precoBase || Date.parse(b.em) - Date.parse(a.em))[0]!;
    return pronta(c, "compra_recente");
  }
  if (daMarca.length) return pronta([...daMarca].sort((a, b) => Date.parse(b.em) - Date.parse(a.em))[0]!, "compra_antiga");
  // Sem compra: o cadastro da marca de referência; sem ele, o mais barato do cadastro entre as marcas.
  const doCadastro = (id: string) => {
    const custo = Number(args.produto(id)?.custoUnitario);
    if (!(custo > 0)) return null;
    const pb = preco(id, custo);
    return pb == null ? null : { produtoId: id, custo, pb };
  };
  const daReferencia = args.referencia && marcas.includes(args.referencia) ? doCadastro(args.referencia) : null;
  const escolhida = daReferencia ?? marcas.map(doCadastro).filter((x): x is NonNullable<typeof x> => Boolean(x)).sort((a, b) => a.pb - b.pb)[0] ?? null;
  if (escolhida) return { ...vazio, produtoId: escolhida.produtoId, custoUnitario: escolhida.custo, precoBase: arred(escolhida.pb), unidadeBase: base, origem: "cadastro" };
  return { ...vazio, produtoId: args.referencia && marcas.includes(args.referencia) ? args.referencia : marcas[0]! };
}
const arred = (n: number) => Math.round((n + Number.EPSILON) * 10000) / 10000;
