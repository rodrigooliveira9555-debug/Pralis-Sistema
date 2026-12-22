import { z } from "zod";

// MER - Catálogo e Preço-Base (migração para React, entrega 12, 21/12/2026). As regras que moravam em dist/compras/servico.js (vincular,
// decidirVinculo, definirPrecoBase), dist/compras/dados.js (referencia, definirReferencia) e dist/compras/telas-cadastro.js (o histórico).
// Os dados continuam no documento do Compras (cicluz-compras-v1 › catalogo, precosBase, historico, pedidos), no mesmo formato: a cotação
// do site antigo (entrega 15) ainda lê e grava essas listas. Quem grava a partir da tela nova é o servidor (P-101).

/* ---------- O formato do documento ---------- */
export type SituacaoVinculo = "pendente" | "aprovado" | "rejeitado";
export type OrigemVinculo = "compras" | "fornecedor";
export type OrigemPrecoBase = "importacao" | "rodada" | "manual";
export const NOMES_SITUACAO_VINCULO: Record<SituacaoVinculo, string> = {
  pendente: "Pendente",
  aprovado: "Aprovado",
  rejeitado: "Rejeitado",
};
export const NOMES_ORIGEM_VINCULO: Record<OrigemVinculo, string> = {
  compras: "Compras",
  fornecedor: "Fornecedor",
};
export const NOMES_ORIGEM_PRECO_BASE: Record<string, string> = {
  importacao: "Carga inicial",
  rodada: "Cotação",
  manual: "Manual",
};

/** Um vínculo fornecedor–produto (d.catalogo[]). Preço em reais, como o documento guarda. */
export type Vinculo = {
  id: string;
  fornecedorId: string;
  produtoId: string;
  origem: OrigemVinculo;
  status: SituacaoVinculo;
  precoOfertado: number | null;
  criadoEm: string;
};
/** Uma versão do preço-base (d.precosBase[]): vigente quando `ate` é nulo. Valor em reais (a cotação grava até 4 casas). */
export type VersaoPrecoBase = {
  id: string;
  produtoId: string;
  valor: number;
  origem: string;
  desde: string;
  ate: string | null;
};
/** Uma compra (d.historico[] e os itens dos pedidos não cancelados). */
export type RegistroDeCompra = {
  produtoId: string;
  fornecedorId: string;
  data: string;
  custo: number;
  quantidade: number;
};

type Doc = Record<string, unknown>;
const lista = (
  doc: Doc | null | undefined,
  campo: string,
): Record<string, unknown>[] =>
  doc && Array.isArray(doc[campo])
    ? (doc[campo] as unknown[]).filter(
        (x): x is Record<string, unknown> =>
          Boolean(x) && typeof x === "object",
      )
    : [];
const texto = (v: unknown) => (v == null ? "" : String(v));
const numeroOuNulo = (v: unknown) =>
  v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v);

export function vinculosDoDocumento(doc: Doc | null | undefined): Vinculo[] {
  return lista(doc, "catalogo")
    .filter(
      (v) =>
        texto(v["id"]) && texto(v["fornecedorId"]) && texto(v["produtoId"]),
    )
    .map((v) => ({
      id: texto(v["id"]),
      fornecedorId: texto(v["fornecedorId"]),
      produtoId: texto(v["produtoId"]),
      origem: v["origem"] === "fornecedor" ? "fornecedor" : "compras",
      status:
        v["status"] === "pendente" || v["status"] === "rejeitado"
          ? v["status"]
          : "aprovado",
      precoOfertado: numeroOuNulo(v["precoOfertado"]),
      criadoEm: texto(v["criadoEm"]),
    }));
}
export function precosBaseDoDocumento(
  doc: Doc | null | undefined,
): VersaoPrecoBase[] {
  return lista(doc, "precosBase")
    .filter((p) => texto(p["produtoId"]) && numeroOuNulo(p["valor"]) != null)
    .map((p) => ({
      id: texto(p["id"]),
      produtoId: texto(p["produtoId"]),
      valor: Number(p["valor"]),
      origem: texto(p["origem"]) || "manual",
      desde: texto(p["desde"]).slice(0, 10),
      ate: p["ate"] ? texto(p["ate"]).slice(0, 10) : null,
    }));
}
/** O preço-base vigente (sem `ate`) do produto, como `referencia()` do site. */
export const precoBaseVigente = (
  precos: readonly VersaoPrecoBase[],
  produtoId: string,
) => precos.find((p) => p.produtoId === produtoId && !p.ate) ?? null;
/** As versões do produto, a vigente primeiro e as outras da mais nova para a mais velha (a ordem da tela antiga). */
export const versoesDoPrecoBase = (
  precos: readonly VersaoPrecoBase[],
  produtoId: string,
) =>
  precos
    .filter((x) => x.produtoId === produtoId)
    .sort((a, b) =>
      (b.desde + (b.ate || "9")).localeCompare(a.desde + (a.ate || "9")),
    );

/* ---------- Entradas da API (dinheiro em centavos) ---------- */
const PRECO_MAXIMO_CENTAVOS = 10_000_000_00; // R$ 10 milhões: só para barrar número digitado errado
export const vinculoEntradaSchema = z.object({
  fornecedorId: z.string().trim().min(1, "Escolha o fornecedor e o produto."),
  produtoId: z.string().trim().min(1, "Escolha o fornecedor e o produto."),
  precoOfertadoCentavos: z
    .number()
    .int("Use no máximo 2 casas decimais.")
    .min(0, "O preço não pode ser negativo.")
    .max(PRECO_MAXIMO_CENTAVOS)
    .nullable(),
});
export type VinculoEntrada = z.infer<typeof vinculoEntradaSchema>;
export const decisaoVinculoSchema = z.object({
  status: z.enum(["aprovado", "rejeitado"]),
});
export type DecisaoVinculo = z.infer<typeof decisaoVinculoSchema>;
export const precoBaseEntradaSchema = z.object({
  valorCentavos: z
    .number()
    .int("Use no máximo 2 casas decimais.")
    .positive("Informe um valor maior que zero.")
    .max(PRECO_MAXIMO_CENTAVOS),
});
export type PrecoBaseEntrada = z.infer<typeof precoBaseEntradaSchema>;
export const reaisDeCentavos = (centavos: number) => centavos / 100;

/* ---------- As mudanças no documento (o servidor aplica; o documento de entrada não muda) ---------- */
export type Resultado<T> =
  | { ok: true; doc: Doc; valor: T }
  | { ok: false; erro: string; campo?: string };
type Ajuda = {
  agoraIso: string;
  hoje: string;
  novoId: (prefixo: string) => string;
};

/**
 * Vínculo criado por Compras: nasce aprovado. Não repete o par fornecedor–produto que já existe (o rejeitado pode voltar).
 * `ativos` diz se o fornecedor e o produto estão ativos (a tela só oferece os ativos).
 */
export function vincularNoDocumento(
  doc: Doc,
  e: VinculoEntrada,
  ativos: { fornecedor: boolean; produto: boolean },
  a: Ajuda,
): Resultado<Vinculo> {
  if (!ativos.fornecedor)
    return {
      ok: false,
      erro: "Escolha um fornecedor ativo.",
      campo: "fornecedorId",
    };
  if (!ativos.produto)
    return { ok: false, erro: "Escolha um produto ativo.", campo: "produtoId" };
  if (
    vinculosDoDocumento(doc).some(
      (v) =>
        v.fornecedorId === e.fornecedorId &&
        v.produtoId === e.produtoId &&
        v.status !== "rejeitado",
    )
  )
    return { ok: false, erro: "Este vínculo já existe.", campo: "produtoId" };
  const vinculo: Vinculo = {
    id: a.novoId("v"),
    fornecedorId: e.fornecedorId,
    produtoId: e.produtoId,
    origem: "compras",
    status: "aprovado",
    precoOfertado:
      e.precoOfertadoCentavos == null
        ? null
        : reaisDeCentavos(e.precoOfertadoCentavos),
    criadoEm: a.agoraIso,
  };
  return {
    ok: true,
    doc: { ...doc, catalogo: [...lista(doc, "catalogo"), vinculo] },
    valor: vinculo,
  };
}

/** Só a sugestão pendente que veio do fornecedor é decidida (aprovada ou rejeitada). */
export function decidirVinculoNoDocumento(
  doc: Doc,
  id: string,
  status: DecisaoVinculo["status"],
): Resultado<Vinculo> {
  const itens = lista(doc, "catalogo");
  const k = itens.findIndex((v) => texto(v["id"]) === id);
  const atual =
    k < 0 ? undefined : vinculosDoDocumento({ catalogo: [itens[k]] })[0];
  if (!atual || atual.origem !== "fornecedor" || atual.status !== "pendente")
    return {
      ok: false,
      erro: "Só a sugestão pendente do fornecedor pode ser decidida.",
    };
  const novos = [...itens];
  novos[k] = { ...itens[k]!, status };
  return {
    ok: true,
    doc: { ...doc, catalogo: novos },
    valor: { ...atual, status },
  };
}

/**
 * Preço-base definido à mão: a versão vigente fecha hoje e a nova vale de hoje em diante (`definirReferencia` do site). Igual ao vigente,
 * recusa. Vale para as próximas cotações; as já abertas mantêm o valor congelado no envio.
 */
export function definirPrecoBaseNoDocumento(
  doc: Doc,
  produtoId: string,
  valorCentavos: number,
  a: Ajuda,
): Resultado<VersaoPrecoBase> {
  const valor = reaisDeCentavos(valorCentavos);
  const atual = precoBaseVigente(precosBaseDoDocumento(doc), produtoId);
  if (atual && Math.round(atual.valor * 10000) === Math.round(valor * 10000))
    return {
      ok: false,
      erro: "O valor é igual ao preço-base atual.",
      campo: "valor",
    };
  const versoes = lista(doc, "precosBase").map((p) =>
    texto(p["produtoId"]) === produtoId && !p["ate"]
      ? { ...p, ate: a.hoje }
      : p,
  );
  const nova: VersaoPrecoBase = {
    id: a.novoId("pb"),
    produtoId,
    valor: +valor.toFixed(4),
    origem: "manual",
    desde: a.hoje,
    ate: null,
  };
  return {
    ok: true,
    doc: { ...doc, precosBase: [...versoes, nova] },
    valor: nova,
  };
}

/* ---------- Histórico de compras ---------- */
export const PERIODOS_HISTORICO = [1, 3, 6, 12] as const;
export type MesesDoHistorico = (typeof PERIODOS_HISTORICO)[number];

/** O histórico importado e as compras feitas no Compras (pedidos não cancelados, um registro por item). */
export function registrosDeCompra(
  doc: Doc | null | undefined,
): RegistroDeCompra[] {
  const doHistorico = lista(doc, "historico").map((r) => ({
    produtoId: texto(r["produtoId"]),
    fornecedorId: texto(r["fornecedorId"]),
    data: texto(r["data"]).slice(0, 10),
    custo: Number(r["custo"]) || 0,
    quantidade: Number(r["quantidade"]) || 0,
  }));
  const dosPedidos = lista(doc, "pedidos")
    .filter((p) => p["status"] !== "cancelado")
    .flatMap((p) =>
      (Array.isArray(p["itens"])
        ? (p["itens"] as Record<string, unknown>[])
        : []
      )
        .filter(Boolean)
        .map((i) => ({
          produtoId: texto(i["produtoId"]),
          fornecedorId: texto(p["fornecedorId"]),
          data: texto(p["criadoEm"]).slice(0, 10),
          custo: Number(i["custo"]) || 0,
          quantidade: Number(i["pedida"]) || 0,
        })),
    );
  return [...doHistorico, ...dosPedidos].filter((r) => r.produtoId && r.data);
}

/** O primeiro dia do período: o mesmo dia, `meses` antes (com a virada de mês do JavaScript, como a tela antiga). */
export function inicioDoPeriodo(hoje: string, meses: number): string {
  const [a, m, d] = hoje.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(a, m - 1 - meses, d)).toISOString().slice(0, 10);
}

export type ResumoDeCompra = {
  produtoId: string;
  fornecedorId: string;
  ultima: string;
  ultimo: number;
  menor: number;
  maior: number;
  compras: number;
  quantidade: number;
};
/** Por produto e fornecedor: a última compra (e o custo dela), o menor e o maior custo, quantas compras e a quantidade. */
export function resumoDoHistorico(
  registros: readonly RegistroDeCompra[],
  desde: string,
): ResumoDeCompra[] {
  const mapa = new Map<string, ResumoDeCompra>();
  for (const r of registros) {
    if (r.data < desde) continue;
    const k = r.produtoId + "|" + r.fornecedorId;
    const m = mapa.get(k) ?? {
      produtoId: r.produtoId,
      fornecedorId: r.fornecedorId,
      ultima: "",
      ultimo: 0,
      menor: Infinity,
      maior: 0,
      compras: 0,
      quantidade: 0,
    };
    if (r.data >= m.ultima) {
      m.ultima = r.data;
      m.ultimo = r.custo;
    }
    m.menor = Math.min(m.menor, r.custo);
    m.maior = Math.max(m.maior, r.custo);
    m.compras++;
    m.quantidade += r.quantidade;
    mapa.set(k, m);
  }
  return [...mapa.values()];
}

/* ---------- Resposta da API ---------- */
export type FornecedorDoCatalogo = { id: string; nome: string; ativo: boolean };
export type ProdutoDoCatalogo = {
  id: string;
  descricao: string;
  codigoInterno: string;
  unidade: string;
  ativo: boolean;
  liberadoCompra: boolean;
  precoBase: { valor: number; origem: string; desde: string } | null;
};
export type CatalogoResposta = {
  vinculos: Vinculo[];
  fornecedores: FornecedorDoCatalogo[];
  produtos: ProdutoDoCatalogo[];
  podeEditar: boolean;
};
export type HistoricoResposta = {
  meses: number;
  desde: string;
  linhas: ResumoDeCompra[];
};

/** A ordem da lista de vínculos: os pendentes primeiro, depois pelo nome do fornecedor. */
export function ordenarVinculos(
  vinculos: readonly Vinculo[],
  nomeDoFornecedor: (id: string) => string,
): Vinculo[] {
  return [...vinculos].sort(
    (a, b) =>
      Number(b.status === "pendente") - Number(a.status === "pendente") ||
      nomeDoFornecedor(a.fornecedorId).localeCompare(
        nomeDoFornecedor(b.fornecedorId),
        "pt-BR",
      ),
  );
}
/** Os produtos que aparecem no Preço-base: ativos e liberados para compra, pelo nome. */
export const produtosDoPrecoBase = (produtos: readonly ProdutoDoCatalogo[]) =>
  produtos
    .filter((p) => p.ativo && p.liberadoCompra)
    .sort((a, b) => a.descricao.localeCompare(b.descricao, "pt-BR"));
