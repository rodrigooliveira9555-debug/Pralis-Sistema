import {
  calcularDiscriminacao,
  finalizarCalculadora,
  jurosCentavos,
  numeroParaApi,
  paraCentavos,
  type CategoriaLancamento,
  type EstadoCalculadora,
  type ItemLancamentoResposta,
  type LancamentoResposta,
} from "@cicluz/shared";

// DES - Despesas, MER - Mercadorias e RET - Retiradas (Saídas › Lançamentos), migradas de dist/lancamentos/lancamentos.js para React
// (22/12/2026). Aqui ficam as contas e as conferências da tela, as MESMAS da tela antiga, em funções puras (testadas em modelo.test.ts).
// A conta de dinheiro (juros, discriminação, rateio) é a do servidor (@cicluz/shared): o que a tela mostra é o que o servidor grava.

export type Categoria = CategoriaLancamento;

export const CATEGORIAS: Record<Categoria, { titulo: string; singular: string; caminho: string }> = {
  despesas: {
    titulo: "DES - Despesas",
    singular: "Despesa",
    caminho: "Saídas · Despesas / Lançamentos / DES - Despesas",
  },
  mercadorias: {
    titulo: "MER - Mercadorias",
    singular: "Mercadoria",
    caminho: "Saídas · Mercadorias / Lançamentos / MER - Mercadorias",
  },
  retiradas: {
    titulo: "RET - Retiradas",
    singular: "Retirada",
    caminho: "Saídas · Retiradas / Lançamentos / RET - Retiradas",
  },
};
export const ehCategoria = (v: string | null): v is Categoria =>
  v === "despesas" || v === "mercadorias" || v === "retiradas";

export type TipoCredor = "fornecedor" | "colaborador" | "socio";
// Tipos de credor de cada categoria (principal: utils/credor-categoria.ts).
export const CREDORES: Record<Categoria, [TipoCredor, string][]> = {
  despesas: [
    ["fornecedor", "Fornecedor"],
    ["colaborador", "Colaborador"],
  ],
  mercadorias: [["fornecedor", "Fornecedor"]],
  retiradas: [
    ["fornecedor", "Fornecedor"],
    ["socio", "Sócio ou Gestor"],
  ],
};
export const AVISO_NAO_GRAVA: Record<Categoria, string> = {
  despesas:
    "O credor Colaborador é gravado. Fornecedor, fotos e leitura por IA ainda não (em construção); o resto do lançamento é salvo normalmente.",
  mercadorias:
    "Fornecedor, fotos e leitura por IA ainda não são gravados (em construção). O resto do lançamento é salvo normalmente.",
  retiradas: "O credor ainda não é gravado (em construção). O resto do lançamento é salvo normalmente.",
};
export const FREQUENCIAS: [string, string][] = [
  ["dia", "Todo dia"],
  ["semana", "Toda semana"],
  ["quinzena", "A cada 15 dias"],
  ["mes", "Todo mês"],
  ["trimestre", "A cada 3 meses"],
  ["ano", "Todo ano"],
];
export const DIAS: [number, string, string][] = [
  [1, "Sg", "Segunda"],
  [2, "Te", "Terça"],
  [3, "Qa", "Quarta"],
  [4, "Qi", "Quinta"],
  [5, "Sx", "Sexta"],
  [6, "Sa", "Sábado"],
];
export type TipoValor = "" | "valor" | "percentual";
export const TIPOS: [Exclude<TipoValor, "">, string][] = [
  ["valor", "R$"],
  ["percentual", "%"],
];
/** R$ = 2 casas; % = 4 (como no principal). */
export const casas = (tipo: TipoValor) => (tipo === "percentual" ? 4 : 2);
export const reais = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });
/** Centavos no texto "1234,56" (o mesmo texto que a tela antiga escrevia nos campos). */
export const texto2 = (centavos: number) => Math.floor(centavos / 100) + "," + String(centavos % 100).padStart(2, "0");
export const pct = (parte: number, todo: number) =>
  todo > 0 ? ((parte / todo) * 100).toFixed(2).replace(".", ",") + "%" : "—";
/** O campo de dinheiro aceita "R$ 110,00": o R$ e o espaço saem antes da leitura. null = vazio ou inválido. */
export function centavosDe(txt: string): number | null {
  const v = numeroParaApi(String(txt || "").replace(/[^\d.,]/g, ""), 2);
  return v ? paraCentavos(v) : null;
}
/** Os centavos fechados da calculadora no texto que o servidor lê ("1234.56"); 0 = "". */
export const valorApi = (centavos: number) =>
  centavos > 0 ? Math.floor(centavos / 100) + "." + String(centavos % 100).padStart(2, "0") : "";
const numeroOk = (txt: string, n: number) => !String(txt || "").trim() || numeroParaApi(txt, n) !== null;

/* ------------------------------------------------------------ Itens ------------------------------------------------------------ */
// ajuste e totalInformado (Nova Mercadoria em blocos): '' | 'desconto' | 'acrescimo' e o valor total do item já com o desconto ou o
// acréscimo; só de tela, viram o desconto no total (R$) ao gravar.
export type ItemTela = {
  descricao: string;
  quantidade: string;
  valorUnitario: string;
  descontoTipo: TipoValor;
  descontoValor: string;
  descontoTotalTipo: TipoValor;
  descontoTotalValor: string;
  grupoId: string;
  ajuste: "" | "desconto" | "acrescimo";
  totalInformado: string;
};
export const novoItem = (): ItemTela => ({
  descricao: "",
  quantidade: "1",
  valorUnitario: "",
  descontoTipo: "",
  descontoValor: "",
  descontoTotalTipo: "",
  descontoTotalValor: "",
  grupoId: "",
  ajuste: "",
  totalInformado: "",
});
const apiParaTexto = (valor: string | null | undefined) => {
  if (valor === null || valor === undefined || valor === "") return "";
  const n = Number(valor);
  return Number.isFinite(n) ? n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : "";
};
const tipoDe = (v: string | null): TipoValor => (v === "valor" || v === "percentual" ? v : "");
export const itemDeApi = (i: ItemLancamentoResposta): ItemTela => ({
  descricao: i.descricao,
  quantidade: apiParaTexto(i.quantidade),
  valorUnitario: apiParaTexto(i.valorUnitario),
  descontoTipo: tipoDe(i.descontoTipo),
  descontoValor: apiParaTexto(i.descontoValor),
  descontoTotalTipo: tipoDe(i.descontoTotalTipo),
  descontoTotalValor: apiParaTexto(i.descontoTotalValor),
  grupoId: i.grupoId || "",
  ajuste: i.descontoTipo || i.descontoTotalTipo ? "desconto" : "",
  totalInformado: "",
});
export type ItemApi = {
  descricao: string;
  quantidade: string | null;
  valorUnitario: string;
  descontoTipo: "valor" | "percentual" | null;
  descontoValor: string | null;
  descontoTotalTipo: "valor" | "percentual" | null;
  descontoTotalValor: string | null;
  grupoId: string | null;
};
export const itensParaApi = (itens: ItemTela[]): ItemApi[] =>
  itens.map((i) => ({
    descricao: i.descricao.trim(),
    quantidade: numeroParaApi(i.quantidade, 3),
    valorUnitario: numeroParaApi(i.valorUnitario, 4) ?? "0",
    descontoTipo: i.descontoTipo || null,
    descontoValor: i.descontoTipo ? numeroParaApi(i.descontoValor, casas(i.descontoTipo)) : null,
    descontoTotalTipo: i.descontoTotalTipo || null,
    descontoTotalValor: i.descontoTotalTipo ? numeroParaApi(i.descontoTotalValor, casas(i.descontoTotalTipo)) : null,
    grupoId: i.grupoId || null,
  }));
const comQuantidade = (i: ItemApi) => ({ ...i, quantidade: i.quantidade ?? "1" });

/** Valor total do produto = quantidade × valor unitário, sem desconto (a mesma conta do servidor). */
export const brutoDoItem = (it: ItemTela): number => brutoOuNulo(it) ?? 0;
function brutoOuNulo(it: ItemTela): number | null {
  try {
    const base = itensParaApi([{ ...it, descontoTipo: "", descontoTotalTipo: "" }])[0]!;
    return (
      calcularDiscriminacao({
        itens: [{ ...base, quantidade: numeroParaApi(it.quantidade, 3) ?? "1" }],
        descontoGeralTipo: null,
        descontoGeralValor: null,
      }).itens[0]?.valorTotalCentavos ?? 0
    );
  } catch {
    return null;
  }
}
/** O total do item com o desconto gravado (unitário ou no total): o "valor informado" de um registro antigo. */
export function totalComDescontoDoItem(it: ItemTela): number | null {
  try {
    const base = itensParaApi([it])[0]!;
    return (
      calcularDiscriminacao({
        itens: [{ ...base, quantidade: numeroParaApi(it.quantidade, 3) ?? "1" }],
        descontoGeralTipo: null,
        descontoGeralValor: null,
      }).itens[0]?.valorTotalCentavos ?? null
    );
  } catch {
    return null;
  }
}

/**
 * Nova Mercadoria em blocos: desconto ou acréscimo do item. Informa-se o valor total do item JÁ com o desconto (ou o acréscimo); a tela
 * mostra a diferença em R$ e em %. O desconto vira "desconto no total em R$" ao gravar (a mesma regra da tela antiga, "sincronizar").
 */
export function sincronizarItem(it: ItemTela): ItemTela {
  const b = brutoDoItem(it);
  const t = centavosDe(it.totalInformado);
  const d = it.ajuste && t !== null ? (it.ajuste === "desconto" ? b - t : t - b) : 0;
  if (it.ajuste === "desconto" && d > 0)
    return { ...it, descontoTipo: "", descontoValor: "", descontoTotalTipo: "valor", descontoTotalValor: texto2(d) };
  if (it.ajuste !== "desconto" || it.totalInformado.trim() || !it.descontoTotalTipo)
    return { ...it, descontoTipo: "", descontoValor: "", descontoTotalTipo: "", descontoTotalValor: "" };
  return it;
}
/** O que a linha do item aberto mostra: o total do produto, a diferença e o unitário com o ajuste. */
export function leituraDoItem(it: ItemTela) {
  const b = brutoDoItem(it);
  const t = centavosDe(it.totalInformado);
  const d = it.ajuste && t !== null ? (it.ajuste === "desconto" ? b - t : t - b) : 0;
  const q = Number(numeroParaApi(it.quantidade, 3) ?? 1) || 1;
  const nome = it.ajuste === "acrescimo" ? "acréscimo" : "desconto";
  return {
    bruto: b,
    nome,
    unitario: it.ajuste && t !== null && d >= 0 ? reais(Math.round(t / q)) : "—",
    diferenca:
      !it.ajuste || t === null
        ? "—"
        : d < 0
          ? it.ajuste === "desconto"
            ? "O valor com desconto é maior que o total do produto."
            : "O valor com acréscimo é menor que o total do produto."
          : reais(d) + " · " + pct(d, b),
  };
}

/* ------------------------------------------------------------ Formulário ------------------------------------------------------------ */
export type Recorrencia = { ligada: boolean; frequencia: string; repeticoes: string; dias: number[] };
export type Formulario = {
  valor: EstadoCalculadora;
  // Despesa e Retirada: o tipo do juros (R$, %, sem) e o valor.
  jurosTipo: TipoValor;
  jurosValor: string;
  // Mercadoria em blocos: a chave "Juros / Encargos" e o valor total pago (juros = total pago − valor).
  jurosLigado: boolean;
  totalPago: string;
  dataRef: string;
  docData: string;
  docNumero: string;
  temNumero: boolean;
  grupoId: string;
  conta: string;
  obs: string;
  temObs: boolean;
  venc: string;
  realizado: boolean;
  dataPag: string;
  credorTipo: TipoCredor;
  credorId: string;
  tipoDoc: "" | "produto" | "ambos";
  forma: "" | "avista" | "prazo";
  discriminar: boolean;
  itens: ItemTela[];
  descontoTipo: TipoValor;
  descontoValor: string;
  notaAjuste: "" | "desconto" | "acrescimo";
  notaValor: string;
  notaTodos: "" | "todos" | "alguns";
  notaItens: number[];
  rec: Recorrencia;
};

export const emBlocos = (cat: Categoria) => cat === "mercadorias";
export const discriminando = (cat: Categoria, f: Formulario) =>
  cat !== "retiradas" && f.discriminar && f.itens.length > 0;

/** O juros que vai para a conta e para o servidor. Nos blocos ele vem do total pago (gravado como juros em R$). */
export function jurosDoFormulario(cat: Categoria, f: Formulario, valorCentavos: number) {
  if (!emBlocos(cat)) return { tipo: f.jurosTipo, valor: f.jurosValor, erro: "", calculado: 0 };
  const t = f.jurosLigado ? centavosDe(f.totalPago) : null;
  const j = t === null ? 0 : t - valorCentavos;
  const erro =
    f.jurosLigado && f.totalPago.trim() && (t === null || j < 0)
      ? t === null
        ? "Valor total pago inválido. Use 1.234,56."
        : "O valor total pago é menor que o valor da mercadoria."
      : "";
  const valor = j > 0 ? texto2(j) : "";
  return { tipo: (f.jurosLigado && valor ? "valor" : "") as TipoValor, valor, erro, calculado: j > 0 ? j : 0 };
}

/** A prévia: a mesma conta do servidor (valor + juros − desconto geral; a soma dos itens tem de bater com o valor, D5). */
export function previa(cat: Categoria, f: Formulario, valorCentavos: number) {
  const v = valorApi(valorCentavos) || "0";
  const disc = discriminando(cat, f);
  const calculo = disc
    ? calcularDiscriminacao({
        itens: itensParaApi(f.itens).map(comQuantidade),
        descontoGeralTipo: f.descontoTipo || null,
        descontoGeralValor: f.descontoTipo ? numeroParaApi(f.descontoValor, casas(f.descontoTipo)) : null,
      })
    : null;
  const j = jurosDoFormulario(cat, f, valorCentavos);
  const juros = jurosCentavos({
    valorOriginal: v,
    jurosTipo: j.tipo || null,
    jurosValorInformado: j.tipo ? numeroParaApi(j.valor, casas(j.tipo)) : null,
  });
  const desconto = calculo ? calculo.descontoGeralCentavos : 0;
  const valorC = paraCentavos(v);
  return {
    total: Math.max(0, valorC + juros - desconto),
    desconto,
    juros,
    linhas: calculo ? calculo.itens.map((i) => i.valorTotalCentavos) : [],
    diferenca: calculo ? calculo.totalItensCentavos - valorC : 0,
  };
}
export type Previa = ReturnType<typeof previa>;

/* ---------- Desconto ou acréscimo da NOTA (Mercadoria em blocos) ---------- */
// Informa-se o VALOR TOTAL DA NOTA já com o desconto (ou o acréscimo); a tela acha a diferença para a soma dos itens. Regra de três:
// valor ÷ soma dos itens escolhidos = a mesma porcentagem em cada um deles. O servidor só guarda o desconto em todos os itens (desconto
// geral em R$); acréscimo e "só alguns itens" são de tela e seguram o salvar (aguardam decisão).
const linhaComItem = (f: Formulario, p: Previa) =>
  p.linhas.map((t, n) => {
    const it = f.itens[n];
    const inf = it && it.ajuste === "acrescimo" ? centavosDe(it.totalInformado) : null;
    return inf === null ? t || 0 : inf;
  });
export function ajusteDaNota(f: Formulario, p: Previa) {
  const s = linhaComItem(f, p).reduce((a, b) => a + b, 0);
  const tot = centavosDe(f.notaValor);
  if (!f.notaAjuste || tot === null) return { v: 0, soma: s, erro: "" };
  const v = f.notaAjuste === "desconto" ? s - tot : tot - s;
  return {
    v: Math.max(0, v),
    soma: s,
    erro:
      v < 0
        ? f.notaAjuste === "desconto"
          ? "O valor com desconto é maior que a soma dos itens."
          : "O valor com acréscimo é menor que a soma dos itens."
        : "",
  };
}
/** O desconto da nota que o servidor grava: só "desconto" em "todos os itens", como desconto geral em R$. */
export function aplicarNota(cat: Categoria, f: Formulario, valorCentavos: number): Formulario {
  let v = 0;
  try {
    v = ajusteDaNota(f, previa(cat, { ...f, descontoTipo: "", descontoValor: "" }, valorCentavos)).v;
  } catch {
    v = 0;
  }
  const grava = f.notaAjuste === "desconto" && f.notaTodos === "todos" && v > 0;
  return { ...f, descontoTipo: grava ? "valor" : "", descontoValor: grava ? texto2(v) : "" };
}
export function erroDaNota(cat: Categoria, f: Formulario, valorCentavos: number): string {
  if (!f.notaAjuste || !f.notaValor.trim()) return "";
  const nome = f.notaAjuste === "acrescimo" ? "acréscimo" : "desconto";
  if (centavosDe(f.notaValor) === null) return "Valor total da nota com " + nome + " inválido. Use 1.234,56.";
  const a = ajusteDaNota(f, previa(cat, f, valorCentavos));
  if (a.erro) return a.erro;
  if (!f.notaTodos) return "Diga se o " + nome + " da nota vale para todos os itens ou só para alguns.";
  if (f.notaAjuste === "acrescimo")
    return "O acréscimo da nota ainda não é gravado pelo servidor (aguarda decisão). Tire o acréscimo para salvar.";
  if (f.notaTodos === "alguns")
    return 'O desconto só em alguns itens ainda não é gravado pelo servidor (aguarda decisão). Use "Todos os itens" para salvar.';
  return "";
}
/** Cada linha da lista dos itens: o ajuste do item (o dele + a parte dele no da nota), o unitário com isso e o total; e os pés. */
export function linhasDaNota(f: Formulario, p: Previa) {
  const daNota = ajusteDaNota(f, p);
  const v = daNota.v;
  const sinal = f.notaAjuste === "acrescimo" ? 1 : -1;
  const comItem = linhaComItem(f, p);
  const dentro = (n: number) => f.notaTodos === "todos" || (f.notaTodos === "alguns" && f.notaItens.includes(n));
  const baseNota = comItem.reduce((a, b, n) => a + (dentro(n) ? b : 0), 0);
  let soma = 0;
  const linhas = comItem.map((t, n) => {
    const it = f.itens[n]!;
    const bruto = brutoOuNulo(it) ?? t;
    const parte = v && baseNota && dentro(n) ? Math.round((v * t) / baseNota) * sinal : 0;
    const final = Math.max(0, t + parte);
    const dif = final - bruto;
    const q = Number(numeroParaApi(it.quantidade, 3) ?? 1) || 1;
    soma += t;
    return {
      ajuste: dif ? (dif > 0 ? "+ " : "− ") + reais(Math.abs(dif)) : "—",
      unitario: reais(Math.round(final / q)),
      total: reais(final),
    };
  });
  const nome = f.notaAjuste === "acrescimo" ? "acréscimo" : "desconto";
  const base = f.notaTodos === "alguns" ? p.linhas.reduce((a, b, n) => a + (f.notaItens.includes(n) ? b : 0), 0) : soma;
  return {
    linhas,
    totalItens: soma,
    totalNota: Math.max(0, soma + sinal * v),
    diferenca: daNota.erro || (v ? reais(v) + " · " + pct(v, daNota.soma) : "—"),
    porcentagem: v && base ? pct(v, base) + " de " + nome : "—",
  };
}

/* ------------------------------------------------------------ Salvar ------------------------------------------------------------ */
export type Contexto = {
  cat: Categoria;
  criando: boolean;
  lanc: LancamentoResposta | null;
  podeDp: boolean;
  podePagar: boolean;
  revisaoLocal: boolean;
};

/** O que segura o salvar dentro dos blocos (Mercadoria): À vista sem pagamento, total pago errado, ajuste da nota não gravável. */
export function divergencia(ctx: Contexto, f: Formulario, valorCentavos: number): string {
  if (!emBlocos(ctx.cat)) return "";
  const d0 =
    f.forma === "avista" && !f.realizado
      ? "O documento está À vista, mas o pagamento não está como Realizado. Marque Realizado em Sim (ou troque para A prazo)."
      : "";
  return (
    d0 ||
    jurosDoFormulario(ctx.cat, f, valorCentavos).erro ||
    (f.discriminar ? erroDaNota(ctx.cat, f, valorCentavos) : "")
  );
}

const credorGravado = (ctx: Contexto, tipo: TipoCredor) =>
  ctx.cat === "despesas" && tipo === "colaborador" && ctx.podeDp;

/** As conferências do Salvar, na ordem da tela antiga. Devolve o erro, ou o corpo que vai para a API. */
export function montarCorpo(
  ctx: Contexto,
  f: Formulario,
): { erro: string; linhaComErro?: number } | { corpo: Record<string, unknown> } {
  const retirada = ctx.cat === "retiradas";
  // O valor vem da calculadora: só vale fechado com "=" (a mesma regra da Nova Transferência).
  const fechado = finalizarCalculadora(f.valor);
  if ("erro" in fechado) return { erro: fechado.erro };
  const valor = valorApi(fechado.total);
  if (!valor) return { erro: "Informe o valor." };
  const div = divergencia(ctx, f, fechado.total);
  if (div) return { erro: div };
  const j = jurosDoFormulario(ctx.cat, f, fechado.total);
  if (j.tipo && !numeroOk(j.valor, casas(j.tipo)))
    return {
      erro:
        j.tipo === "percentual"
          ? "Juros inválido. Use até 4 casas."
          : "Juros inválido. Use 1.234,56 (no máximo 2 casas).",
    };
  if (!f.dataRef) return { erro: "Informe a data do lançamento." };
  if (!retirada && !emBlocosVencOk(ctx, f)) return { erro: "Informe o vencimento." };
  if (!f.obs.trim() || (emBlocos(ctx.cat) && !f.temObs))
    return {
      erro: emBlocos(ctx.cat)
        ? 'Informe a observação: marque "Tem observação" em Sim e escreva (o servidor ainda exige).'
        : "Informe a observação.",
    };
  const disc = discriminando(ctx.cat, f);
  if (disc) {
    if (f.descontoTipo && !numeroOk(f.descontoValor, casas(f.descontoTipo)))
      return { erro: "Desconto geral inválido." };
    for (let n = 0; n < f.itens.length; n += 1) {
      const i = f.itens[n]!;
      const txt = "Linha " + (n + 1) + ": ";
      if (!i.descricao.trim()) return { erro: txt + "descreva o item.", linhaComErro: n + 1 };
      if (emBlocos(ctx.cat) && i.ajuste === "acrescimo" && i.totalInformado.trim())
        return {
          erro:
            txt +
            "o acréscimo no item ainda não é gravado pelo servidor (aguarda decisão). Tire o acréscimo para salvar.",
          linhaComErro: n + 1,
        };
      if (!numeroOk(i.quantidade, 3)) return { erro: txt + "quantidade com até 3 casas.", linhaComErro: n + 1 };
      if (!numeroParaApi(i.valorUnitario, 4))
        return { erro: txt + "informe o valor unitário (até 4 casas).", linhaComErro: n + 1 };
      if (i.descontoTipo && !numeroOk(i.descontoValor, casas(i.descontoTipo)))
        return { erro: txt + "desconto unitário inválido.", linhaComErro: n + 1 };
      if (i.descontoTotalTipo && !numeroOk(i.descontoTotalValor, casas(i.descontoTotalTipo)))
        return { erro: txt + "desconto no total inválido.", linhaComErro: n + 1 };
    }
    const calc = calcularDiscriminacao({
      itens: itensParaApi(f.itens).map(comQuantidade),
      descontoGeralTipo: f.descontoTipo || null,
      descontoGeralValor: f.descontoTipo ? numeroParaApi(f.descontoValor, casas(f.descontoTipo)) : null,
    });
    if (calc.totalItensCentavos !== paraCentavos(valor))
      return { erro: "A soma dos itens não bate com o valor. Ajuste e salve de novo." };
  }
  const lanc = ctx.lanc;
  // Nos blocos, a data do pagamento só vale com Realizado em Sim; o vencimento só aparece com Não (vale a data do pagamento).
  const dataPagamento = retirada ? (lanc?.dataPagamento ?? null) : f.realizado ? f.dataPag || null : null;
  const corpo: Record<string, unknown> = {
    dataReferencia: f.dataRef || null,
    // Retirada não tem Vencimento na tela (como no principal): vale a data do lançamento.
    dataVencimento: retirada ? f.dataRef || null : vencimentoDoFormulario(ctx, f) || null,
    dataPagamento,
    observacao: f.obs.trim(),
    valorOriginal: valor,
    jurosTipo: j.tipo || null,
    jurosValorInformado: j.tipo ? numeroParaApi(j.valor, casas(j.tipo)) : null,
    contaNome: f.conta || null,
    grupoId: retirada ? f.grupoId || null : (lanc?.grupoId ?? null),
    numeroDocumentoFiscal: retirada
      ? (lanc?.numeroDocumentoFiscal ?? null)
      : (emBlocos(ctx.cat) && !f.temNumero ? "" : f.docNumero.trim()) || null,
    dataDocumentoFiscal: retirada ? (lanc?.dataDocumentoFiscal ?? null) : f.docData || null,
    itens: disc ? itensParaApi(f.itens) : [],
    descontoGeralTipo: disc ? f.descontoTipo || null : null,
    descontoGeralValor: disc && f.descontoTipo ? numeroParaApi(f.descontoValor, casas(f.descontoTipo)) : null,
  };
  // Despesa: o Colaborador vai; Fornecedor (ou nenhum) tira o que estava gravado. Mercadoria e Retirada não mandam credor.
  if (ctx.cat === "despesas" && ctx.podeDp)
    corpo["credor"] = credorGravado(ctx, f.credorTipo) && f.credorId ? { tipo: "colaborador", id: f.credorId } : null;
  if (!ctx.criando && lanc) corpo["atualizadoEmBase"] = lanc.atualizadoEm;
  if (ctx.criando && f.rec.ligada)
    corpo["recorrencia"] = {
      frequencia: f.rec.frequencia,
      repeticoes: Number(f.rec.repeticoes) || 1,
      diasSemana: f.rec.frequencia === "semana" ? f.rec.dias : [],
    };
  return { corpo };
}
// Nos blocos, com Realizado em Sim o vencimento sai da tela e vale a data do pagamento (o servidor exige um vencimento).
function vencimentoDoFormulario(ctx: Contexto, f: Formulario) {
  if (emBlocos(ctx.cat) && f.realizado) return f.venc || f.dataPag;
  return f.venc;
}
const emBlocosVencOk = (ctx: Contexto, f: Formulario) => Boolean(vencimentoDoFormulario(ctx, f));

/** O aviso depois de salvar, quando a pessoa usou algum campo que ainda é só de tela (credor, fotos). */
export function avisoDeCampoDeTela(ctx: Contexto, f: Formulario, anexos: number): string {
  const usou = (f.credorId && !credorGravado(ctx, f.credorTipo)) || anexos > 0;
  if (!usou) return "";
  if (ctx.cat === "retiradas") return " O credor ainda não é gravado.";
  if (ctx.cat === "despesas" && f.credorTipo === "colaborador" && !ctx.podeDp)
    return " O colaborador não foi ligado: só quem tem acesso ao DP liga.";
  return " Fornecedor e fotos ainda não são gravados.";
}
