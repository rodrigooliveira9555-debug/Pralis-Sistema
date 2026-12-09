/*
 * "Como se compra" encadeado e as referências de compra e de venda (pedido do Zé, 09/12/2026, com as decisões dele no mesmo dia).
 * Regras PURAS, fonte única: a tela nova importa daqui, o servidor confere com elas e o site antigo usa a cópia gerada junto de
 * dist/compras/produto-regras.js (regras.ts reexporta este arquivo).
 *
 * O produto é comprado em níveis, um dentro do outro, até chegar em quilo ou litro (ou numa unidade sem peso):
 *   UN/PLT → dentro: 5 UN/CX → dentro: 40 UN/PCT → dentro: 0,400 KG (exatos ou aproximados)
 * Cada nível (menos o quilo/litro do fim) é uma forma possível de comprar; as que a loja usa de verdade ficam marcadas como
 * "referências de compra", e uma delas é a principal (é dela o custo da embalagem de compra).
 *
 * A unidade de estoque segue a regra de antes (decisão do Zé): se o nível antes do KG/LT é UN (ovo, garrafa), conta em UN; se é uma
 * embalagem (pacote, saco), conta em KG/LT. Produto já cadastrado não troca a unidade de estoque.
 *
 * Os campos de antes (embalagem, cDe, qtdEmbalagem, medidaCompra, quantidadeIndividual, unidadeIndividual, compraAproximada) continuam
 * sendo gravados a partir da referência principal (camposAntigosDaCompra): o Compras, a conferência e a Produção seguem lendo o mesmo.
 * O produto antigo, sem os níveis, é lido pelos campos de antes (compraDosCamposAntigos): nada é convertido em massa.
 */

/** O select de "Como este produto é comprado?" (lista do Zé, 09/12/2026). */
export const UNIDADES_COMPRA: readonly (readonly [string, string])[] = [
  ["UN", "UN - UNIDADE"],
  ["KG", "KG - QUILOS"],
  ["LT", "LT - LITROS"],
  ["UN/CX", "UN/CX - CAIXA"],
  ["UN/FD", "UN/FD - FARDO"],
  ["UN/PCT", "UN/PCT - PACOTE"],
  ["UN/SC", "UN/SC - SACO"],
  ["UN/PLT", "UN/PLT - PALETE"],
];
/** Medidas de peso/volume que fecham a cadeia ("Em quê?": só KG e LT; a quantidade aceita decimal, 500 g = 0,5 KG). */
export const MEDIDAS_FIM = ["KG", "LT"] as const;
/** Conteúdo da referência de venda (decisão do Zé: UN, KG, LT, G e ML, para o nome ficar como na embalagem: "TALENTO 85 G"). */
export const UNIDADES_VENDA = ["UN", "KG", "LT", "G", "ML"] as const;

/** Embalagem do jeito de antes (CX, FD…) ↔ do select novo (UN/CX, UN/FD…). PC e SACO de antes também entram. */
const CURTA_PARA_NOVA: Readonly<Record<string, string>> = {
  CX: "UN/CX",
  FD: "UN/FD",
  PC: "UN/PCT",
  PCT: "UN/PCT",
  SC: "UN/SC",
  SACO: "UN/SC",
  PLT: "UN/PLT",
};
const NOVA_PARA_CURTA: Readonly<Record<string, string>> = {
  "UN/CX": "CX",
  "UN/FD": "FD",
  "UN/PCT": "PCT",
  "UN/SC": "SC",
  "UN/PLT": "PLT",
};

export type NivelCompra = {
  /** Sigla do nível: UN, KG, LT, UN/CX… (ou uma embalagem de antes, ex.: BAND, até a pessoa escolher de novo). */
  unidade: string;
  /** Quantos deste nível vêm dentro do nível de cima. O primeiro nível é sempre 1. */
  quantidade: number | null;
};
export type CompraEncadeada = {
  niveis: NivelCompra[];
  /** "Exatos ou aproximados" da quantidade do fim (peso variável: o peso real entra na conferência do recebimento). */
  aproximado: boolean;
  /** Siglas dos níveis marcados como referência de compra. */
  referencias: string[];
  /** Sigla da referência principal (o custo da embalagem de compra é dela). */
  principal: string;
};

const maiusculo = (t: unknown) =>
  String(t ?? "")
    .trim()
    .toLocaleUpperCase("pt-BR");
const ehFim = (u: string) => (MEDIDAS_FIM as readonly string[]).includes(u);
const ehEmbalagem = (u: string) => u !== "UN" && !ehFim(u);
const numero = (v: unknown): number | null => {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const arred = (n: number) => Math.round(n * 1e6) / 1e6;

/** Texto curto da quantidade: contagem sem casas; KG e LT com 3 casas (0,400 KG). */
export function textoQuantidade(q: number | null, unidade: string): string {
  if (q == null) return "?";
  return ehFim(unidade)
    ? q.toLocaleString("pt-BR", {
        minimumFractionDigits: 3,
        maximumFractionDigits: 3,
      })
    : q.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
}

/** O que pode vir dentro de um nível: embalagem → outra embalagem, UN, KG ou LT; UN → KG ou LT; KG/LT → nada. */
export function opcoesDentro(
  unidade: string,
  usadas: readonly string[] = [],
): string[] {
  if (ehFim(unidade)) return [];
  if (unidade === "UN") return [...MEDIDAS_FIM];
  return UNIDADES_COMPRA.map(([u]) => u).filter(
    (u) => u !== unidade && !usadas.includes(u),
  );
}

/** A cadeia termina? KG/LT no fim, ou UN sem nada dentro (só a unidade). Embalagem precisa dizer o que vem dentro. */
export function compraCompleta(niveis: readonly NivelCompra[]): boolean {
  const ultimo = niveis.at(-1);
  if (!ultimo) return false;
  return !ehEmbalagem(ultimo.unidade);
}

/** Posição do nível que é a unidade de estoque (regra de antes). `unidade`: a do produto já cadastrado, que não muda. */
export function indiceDoEstoque(
  niveis: readonly NivelCompra[],
  unidade?: unknown,
): number {
  const n = niveis.length;
  if (!n) return -1;
  const fixa = maiusculo(unidade);
  const ultimo = niveis[n - 1]!.unidade;
  const doNivelUN = () => {
    for (let i = n - 1; i >= 0; i--) if (!ehFim(niveis[i]!.unidade)) return i;
    return n - 1;
  };
  if (fixa === "UN") return doNivelUN();
  if (fixa && ehFim(fixa)) return ehFim(ultimo) ? n - 1 : -1;
  if (ehFim(ultimo))
    return n >= 2 && niveis[n - 2]!.unidade === "UN" ? n - 2 : n - 1;
  return n - 1;
}
/** UN, KG ou LT: a unidade de estoque que sai da cadeia (produto novo). */
export function unidadeDeEstoqueDaCompra(
  niveis: readonly NivelCompra[],
): "UN" | "KG" | "LT" | "" {
  const i = indiceDoEstoque(niveis);
  if (i < 0) return "";
  const u = niveis[i]!.unidade;
  return ehFim(u) ? (u as "KG" | "LT") : "UN";
}

/** Quantas unidades de estoque há em 1 do nível `i` (1 UN/PLT = 80 KG). null quando falta quantidade ou o nível fica abaixo do estoque. */
export function fatorDoNivel(
  niveis: readonly NivelCompra[],
  i: number,
  unidade?: unknown,
): number | null {
  const e = indiceDoEstoque(niveis, unidade);
  if (e < 0 || i < 0 || i > e) return null;
  let f = 1;
  for (let k = i + 1; k <= e; k++) {
    const q = niveis[k]!.quantidade;
    if (q == null || !(q > 0)) return null;
    f *= q;
  }
  return arred(f);
}

/** Níveis que podem ser referência de compra: todos menos o KG/LT do fim (que é a medida, não uma forma de compra). Só KG/LT: ele mesmo. */
export function niveisDeReferencia(niveis: readonly NivelCompra[]): number[] {
  const ids = niveis.map((_, i) => i);
  if (niveis.length > 1 && ehFim(niveis.at(-1)!.unidade)) ids.pop();
  return ids;
}

/** "UN/PLT DE LEITE EM PÓ ITALAC C/ 5 UN/CX C/ 40 UN/PCT C/ 0,400 KG". Peso variável: "C/ APROXIMADAMENTE 0,400 KG". */
export function textoReferencia(
  niveis: readonly NivelCompra[],
  i: number,
  nome: unknown,
  aproximado = false,
): string {
  const n = niveis[i];
  if (!n) return "";
  const partes = [n.unidade, "DE", maiusculo(nome) || "PRODUTO"];
  for (let k = i + 1; k < niveis.length; k++) {
    const x = niveis[k]!;
    const aprox =
      aproximado && k === niveis.length - 1 && ehFim(x.unidade)
        ? "APROXIMADAMENTE "
        : "";
    partes.push(
      "C/",
      aprox + textoQuantidade(x.quantidade, x.unidade),
      x.unidade,
    );
  }
  return partes.join(" ");
}

export type Referencia = {
  unidade: string;
  texto: string;
  fator: number | null;
  principal: boolean;
};
/** As referências de compra marcadas, na ordem dos níveis, com o texto e o fator para a unidade de estoque. */
export function referenciasDaCompra(
  c: CompraEncadeada,
  nome: unknown,
  unidade?: unknown,
): Referencia[] {
  return niveisDeReferencia(c.niveis)
    .filter((i) => c.referencias.includes(c.niveis[i]!.unidade))
    .map((i) => ({
      unidade: c.niveis[i]!.unidade,
      texto: textoReferencia(c.niveis, i, nome, c.aproximado),
      fator: fatorDoNivel(c.niveis, i, unidade),
      principal: c.principal === c.niveis[i]!.unidade,
    }));
}

/** Os problemas da compra (vazio = ok). `obrigatoria`: produto liberado para compra precisa da cadeia completa e de 1 referência. */
export function problemasDaCompra(
  c: CompraEncadeada,
  obrigatoria: boolean,
): string[] {
  const p: string[] = [];
  const { niveis } = c;
  if (!niveis.length)
    return obrigatoria ? ["Responda como este produto é comprado."] : [];
  const vistas = new Set<string>();
  niveis.forEach((n, i) => {
    if (vistas.has(n.unidade))
      p.push(
        `${n.unidade} aparece duas vezes: cada nível é uma unidade diferente.`,
      );
    vistas.add(n.unidade);
    if (i === 0) return;
    const de = niveis[i - 1]!.unidade;
    if (
      !opcoesDentro(de).includes(n.unidade) &&
      !(i === niveis.length - 1 && ehFim(n.unidade) && de === "UN")
    )
      p.push(`Dentro de ${de} não pode vir ${n.unidade}.`);
    const q = n.quantidade;
    if (q == null || !(q > 0))
      p.push(`Informe quantos ${n.unidade} vêm dentro de 1 ${de}.`);
    else if (!ehFim(n.unidade) && !Number.isInteger(q))
      p.push(
        `A quantidade de ${n.unidade} dentro de 1 ${de} é um número inteiro.`,
      );
    else if (ehFim(n.unidade) && !Number.isInteger(+(q * 1000).toFixed(6)))
      p.push(`Use no máximo 3 casas decimais em ${n.unidade} (ex.: 0,400).`);
  });
  // Cadeia pela metade só trava quando é obrigatória; senão o produto fica pendente em "como se compra" (como antes).
  if (obrigatoria && !compraCompleta(niveis))
    p.push(`Diga o que vem dentro de 1 ${niveis.at(-1)!.unidade}.`);
  const possiveis = niveisDeReferencia(niveis).map((i) => niveis[i]!.unidade);
  const marcadas = c.referencias.filter((r) => possiveis.includes(r));
  if (obrigatoria && compraCompleta(niveis) && !marcadas.length)
    p.push("Marque ao menos uma referência de compra.");
  if (marcadas.length && !marcadas.includes(c.principal))
    p.push("Escolha qual referência de compra é a principal.");
  return p;
}

const CURTA = (u: string) => NOVA_PARA_CURTA[u] ?? u;

/**
 * Os campos de antes, pela referência principal (o Compras, a conferência e a Produção leem estes). `unidade`: a de estoque do
 * produto já cadastrado (não muda); no novo, a que sai da cadeia.
 */
export function camposAntigosDaCompra(c: CompraEncadeada, unidade?: unknown) {
  const estoque = maiusculo(unidade) || unidadeDeEstoqueDaCompra(c.niveis);
  const e = indiceDoEstoque(c.niveis, estoque);
  const ip = c.niveis.findIndex((n) => n.unidade === c.principal);
  const principal = ip >= 0 ? ip : 0;
  const nivel = c.niveis[principal];
  const fator = nivel ? fatorDoNivel(c.niveis, principal, estoque) : null;
  // Conteúdo de 1 unidade de estoque (ovo de 0,050 KG): o que a Produção usa para converter a receita em G.
  const abaixo = e >= 0 && estoque === "UN" ? c.niveis[e + 1] : undefined;
  const conteudo =
    abaixo && ehFim(abaixo.unidade) && abaixo.quantidade != null
      ? abaixo
      : null;
  return {
    embalagem: nivel ? CURTA(nivel.unidade) : "",
    // Cadeia pela metade: sem medida de compra, para o produto liberado aparecer pendente em "como se compra".
    cDe: estoque === "UN" ? ("C/" as const) : ("DE" as const),
    qtdEmbalagem: fator ?? 1,
    medidaCompra: compraCompleta(c.niveis) ? estoque : "",
    quantidadeIndividual: conteudo ? conteudo.quantidade! : 0,
    unidadeIndividual: conteudo ? conteudo.unidade : estoque,
    compraAproximada: c.aproximado,
  };
}

/**
 * O produto de antes (sem os níveis) no formato novo, pelos campos de antes: CX C/ 360 UN de 50 G vira UN/CX → 360 UN → 0,050 KG.
 * G e ML viram KG e LT (÷ 1.000), como a Produção já converte. Embalagem de antes sem par no select novo (BAND, POTE…) fica como
 * estava, para a pessoa escolher de novo. Sem embalagem: cadeia vazia.
 */
export function compraDosCamposAntigos(
  d: Record<string, unknown>,
): CompraEncadeada {
  const salvos = d["compraNiveis"];
  if (Array.isArray(salvos)) {
    const niveis = salvos
      .filter(
        (n): n is Record<string, unknown> =>
          Boolean(n) && typeof n === "object",
      )
      .map((n, i) => ({
        unidade: maiusculo(n["unidade"]),
        quantidade: i === 0 ? 1 : numero(n["quantidade"]),
      }));
    const refs = Array.isArray(d["compraReferencias"])
      ? (d["compraReferencias"] as unknown[]).map(maiusculo)
      : [];
    return {
      niveis,
      aproximado: d["compraAproximada"] === true,
      referencias: refs,
      principal: maiusculo(d["compraPrincipal"]) || refs[0] || "",
    };
  }
  const emb = maiusculo(d["embalagem"]);
  const aproximado = d["compraAproximada"] === true;
  if (!emb) return { niveis: [], aproximado, referencias: [], principal: "" };
  const dentro = maiusculo(d["medidaCompra"]);
  const qtd = numero(d["qtdEmbalagem"]);
  const g = numero(d["quantidadeIndividual"]);
  const gUn = maiusculo(d["unidadeIndividual"]);
  const conteudo = (): NivelCompra | null => {
    if (!(g != null && g > 0)) return null;
    if (gUn === "KG" || gUn === "LT") return { unidade: gUn, quantidade: g };
    if (gUn === "G") return { unidade: "KG", quantidade: arred(g / 1000) };
    if (gUn === "ML") return { unidade: "LT", quantidade: arred(g / 1000) };
    return null;
  };
  const niveis: NivelCompra[] = [];
  const solto = emb === "UN" || ehFim(emb);
  if (solto) {
    niveis.push({ unidade: emb, quantidade: 1 });
    const c = emb === "UN" ? conteudo() : null;
    if (c) niveis.push(c);
  } else {
    niveis.push({ unidade: CURTA_PARA_NOVA[emb] ?? emb, quantidade: 1 });
    if (dentro === "UN") {
      niveis.push({ unidade: "UN", quantidade: qtd });
      const c = conteudo();
      if (c) niveis.push(c);
    } else if (ehFim(dentro)) niveis.push({ unidade: dentro, quantidade: qtd });
  }
  const primeira = niveis[0]!.unidade;
  return { niveis, aproximado, referencias: [primeira], principal: primeira };
}

/** A referência de venda: nome + conteúdo, sem a marca ("CX DE OVOS 360 UN", "TALENTO 85 G"). */
export function textoReferenciaVenda(
  nome: unknown,
  quantidade: unknown,
  unidade: unknown,
): string {
  const q = numero(quantidade);
  const conteudo =
    q != null && q > 0
      ? q.toLocaleString("pt-BR", { maximumFractionDigits: 3 }) +
        " " +
        maiusculo(unidade)
      : "";
  return [maiusculo(nome), conteudo].filter(Boolean).join(" ");
}

/** A unidade de recebimento/pedido (UN/CX ou CX) no fator para a unidade de estoque, pelos níveis gravados. null se não houver. */
export function fatorDaReferencia(
  d: Record<string, unknown>,
  unidade: string,
): number | null {
  const c = compraDosCamposAntigos(d);
  const u = maiusculo(unidade);
  const i = c.niveis.findIndex(
    (n) => n.unidade === u || CURTA(n.unidade) === u,
  );
  if (i < 0) return null;
  return fatorDoNivel(c.niveis, i, d["unidade"]);
}
