/*
 * Cadastro de produtos — regras PURAS (sem DOM, sem armazenamento, sem zod), portadas do S1 (SISTEMA_CAIXA, shared/src/produtos):
 * regras.ts (descrição, como se compra, preço, promoções), regras-cadastro.ts (estoque por embalagem, balança, maiúsculas) e
 * semelhanca-de-nome.ts. Fonte ÚNICA: a tela nova (React) importa daqui e o site antigo usa a cópia gerada
 * dist/compras/produto-regras.js (window.CicluzProdutoRegras), feita por servidor/scripts/gerar-regras-produto.mjs.
 * Não edite o gerado; edite aqui e gere de novo. Testes: tests/compras-produto.cjs (sobre o gerado) e servidor/tests/unidade.
 */

// "Como se compra" encadeado, referências de compra e de venda (09/12/2026): em compra.ts, mas no mesmo pacote (ProdutoRegras e o gerado).
export * from "./compra.ts";

export const arredondar = (valor: unknown, casas = 2) => {
  const f = 10 ** casas;
  return Math.round((Number(valor) || 0) * f) / f;
};
const maiusculo = (t: unknown) => String(t ?? "").trim().toUpperCase();

/* ---------- Descrição e nome ---------- */

/** NOME + QUANTIDADE (até 3 casas) + MEDIDA. Gramatura 0 não aparece (regras.ts: montarDescricao). */
export function montarDescricao(nome: unknown, quantidade: unknown, medida: unknown): string {
  const n = Number.parseFloat(String(quantidade ?? "").replace(",", ".")) || 0;
  const q = n > 0 ? n.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 3 }) : "";
  return [maiusculo(nome), q, maiusculo(medida)].filter(Boolean).join(" ");
}

/**
 * G1.09 (documento da Ficha, seção 9): nome final = nome + conteúdo, ex.: "TALENTO 85 G". É um campo à parte (nome de exibição; na tela,
 * "Referência de venda"): a descrição que vai para o PDV não muda. Desde 09/12/2026 a marca NÃO entra mais no nome (pedido do Zé:
 * "CX DE OVOS 360 UN", e não "CX DE OVOS YANA 360 UN"); ela continua no campo Marca.
 */
export function montarNomeFinal(nome: unknown, quantidade: unknown, medida: unknown): string {
  const n = Number.parseFloat(String(quantidade ?? "").replace(",", ".")) || 0;
  const q = n > 0 ? n.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 3 }) + " " + maiusculo(medida) : "";
  return [maiusculo(nome), q.trim()].filter(Boolean).join(" ");
}

/**
 * P-85, resposta 6 (Zé, 10/12/2026): o nome do produto BASE de fabricação própria leva a marca da empresa: nome + marca + gramatura da
 * ficha ("ARROZ PRALIS 200 G"). Só na base; o comprado e o fabricado final continuam sem a marca (montarNomeFinal). Sem marca, fica o
 * nome de sempre; a marca que já está no nome não se repete.
 */
export function montarNomeDaBase(nome: unknown, marca: unknown, quantidade: unknown, medida: unknown): string {
  const n = maiusculo(nome);
  const m = maiusculo(marca);
  const palavras = (t: string) => ` ${t.replace(/\s+/g, " ")} `;
  const comMarca = m && !palavras(n).includes(palavras(m)) ? `${n} ${m}` : n;
  return montarNomeFinal(comMarca, quantidade, medida);
}

/** Validação de quantidade da transformação: "DENTRO DA EMB (descricao) TEM [precisao] [qtd] [unidade]". */
export function montarValidacaoQtd(descricao: unknown, precisao: unknown, qtd: unknown, unidade: unknown): string {
  const desc = String(descricao ?? "");
  if (!desc) return "";
  return "DENTRO DA EMB (" + desc + ") TEM " + maiusculo(precisao) + " " + String(qtd ?? "") + " " + maiusculo(unidade);
}

const ROTULO_DA_EMBALAGEM: Readonly<Record<string, string>> = {
  SACO: "Saco", PCT: "Pacote", CX: "Caixa", UN: "Unidade", FD: "Fardo", POTE: "Pote", BAND: "Bandeja", EMB: "Embalagem", MIL: "Milheiro", KG: "Kg", LT: "Litro"
};

export type ComoSeCompra = { embalagem?: unknown; cDe?: unknown; quantidadeCaixa?: unknown; medidaCompra?: unknown; descricao?: unknown; aproximado?: unknown };
/** Texto "como se compra" no formato oficial do S1 (regras.ts: montarComoSeCompra). */
export function montarComoSeCompra({ embalagem, cDe, quantidadeCaixa, medidaCompra, descricao, aproximado }: ComoSeCompra): string {
  const sigla = maiusculo(embalagem);
  if (!sigla) return "";
  const rotulo = (ROTULO_DA_EMBALAGEM[sigla] ?? sigla).toUpperCase();
  const preposicao = cDe === "C/" ? "COM" : "DE";
  const medida = maiusculo(medidaCompra);
  const desc = String(descricao ?? "").trim();
  const quantidadeTexto = [aproximado ? "APROXIMADAMENTE" : "", String(quantidadeCaixa ?? "") + medida].filter(Boolean).join(" ");
  return [desc, "-", rotulo, preposicao, desc, quantidadeTexto].filter(Boolean).join(" ");
}

/** Só textos descritivos viram maiúsculas; códigos ficam intactos (regras-cadastro.ts). */
const CAMPOS_DESCRITIVOS = ["descricao", "nomeCatalogo", "marca", "setorEstoque", "setorVenda1", "setorVenda2", "localVenda1", "localVenda2"];
export function normalizarTextosProduto<T extends Record<string, unknown>>(p: T): T {
  const r: Record<string, unknown> = { ...p };
  for (const c of CAMPOS_DESCRITIVOS) {
    const v = r[c];
    if (typeof v === "string") r[c] = v.toLocaleUpperCase("pt-BR");
  }
  const t = r["transformacao"] as { produtoReceituario?: unknown } | null | undefined;
  if (t && typeof t.produtoReceituario === "string" && t.produtoReceituario) r["transformacao"] = { ...t, produtoReceituario: t.produtoReceituario.toLocaleUpperCase("pt-BR") };
  const f = r["fiscal"] as { categoriaFiscal?: unknown } | null | undefined;
  if (f && typeof f.categoriaFiscal === "string" && f.categoriaFiscal) r["fiscal"] = { ...f, categoriaFiscal: f.categoriaFiscal.toLocaleUpperCase("pt-BR") };
  return r as T;
}

/* ---------- Códigos ----------
 * O código interno e o código de barras na criação são gerados pelo SERVIDOR (api/src/produtos), não aqui. */

/* ---------- Duplicidade ---------- */

/** Semelhança 0..100 por bigramas (Dice). Porte literal de semelhanca-de-nome.ts. */
export function semelhanca(a: unknown, b: unknown): number {
  const norm = (s: unknown) => String(s || "").normalize("NFD").replace(/\p{M}/gu, "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
  const x = norm(a);
  const y = norm(b);
  if (!x || !y) return 0;
  if (x === y) return 100;
  const bigramas = (s: string) => {
    const m = new Map<string, number>();
    for (let i = 0; i < s.length - 1; i++) {
      const p = s.slice(i, i + 2);
      m.set(p, (m.get(p) || 0) + 1);
    }
    return m;
  };
  const ba = bigramas(x);
  const bb = bigramas(y);
  if (!ba.size || !bb.size) return 0;
  let comuns = 0;
  for (const [p, n] of ba) comuns += Math.min(n, bb.get(p) || 0);
  const total = [...ba.values()].reduce((s, n) => s + n, 0) + [...bb.values()].reduce((s, n) => s + n, 0);
  return Math.round((2 * comuns * 100) / total);
}
export const SEMELHANCA_MINIMA = 55;
const MAX_SUGESTOES = 5;

export type ProdutoParaDuplicidade = { id?: unknown; nomeCatalogo?: unknown; descricao?: unknown; codigoBarras?: unknown };
/**
 * Checagem do S1 na criação (produtos.service.ts: recusarDuplicados): nome do catálogo igual (sem diferenciar maiúsculas) pede
 * confirmação ("cadastrar mesmo assim"); EAN igual (`porBarras`) não tem "mesmo assim" desde 21/12/2026 (P-72, resposta 6: a trava; o
 * servidor recusa com CODIGO_BARRAS_EM_USO). Os parecidos (semelhança ≥ 55, até 5) só informam e nunca decidem sozinhos.
 */
export function checarDuplicidade<P extends ProdutoParaDuplicidade>(novo: ProdutoParaDuplicidade, produtos: readonly P[], ignorarId?: unknown) {
  const outros = produtos.filter((p) => p.id !== ignorarId);
  const nome = String(novo.nomeCatalogo || novo.descricao || "").trim();
  const ean = String(novo.codigoBarras || "").trim();
  const porBarras = ean ? outros.find((p) => String(p.codigoBarras || "") === ean) : null;
  const chave = nome.toLocaleUpperCase("pt-BR");
  const porNome = nome ? outros.find((p) => String(p.nomeCatalogo || p.descricao || "").trim().toLocaleUpperCase("pt-BR") === chave) : null;
  const parecidos = nome
    ? outros
        .filter((p) => p !== porNome)
        .map((p) => ({ produto: p, semelhanca: semelhanca(nome, p.nomeCatalogo || p.descricao) }))
        .filter((x) => x.semelhanca >= SEMELHANCA_MINIMA)
        .sort((a, b) => b.semelhanca - a.semelhanca)
        .slice(0, MAX_SUGESTOES)
    : [];
  const mensagens: string[] = [];
  if (porBarras) mensagens.push('Já existe o produto "' + String(porBarras.descricao) + '" nesta loja com este código de barras.');
  if (porNome) mensagens.push('Já existe o produto "' + String(porNome.descricao) + '" nesta loja.');
  return { porBarras, porNome, parecidos, bloqueia: Boolean(porBarras || porNome), mensagens };
}

/* ---------- Preço ---------- */

/**
 * G3.05 (P-72 resposta 11; P-76): o preço sugerido arredonda PARA CIMA, em múltiplos de `passoCentavos` (o valor da empresa; 1 = só nos
 * centavos). Exemplo com 5: 7,31 → 7,35 e 7,35 → 7,35. A conta é em centavos inteiros (o resto de ponto flutuante não sobe um passo).
 */
export function arredondarPrecoParaCima(valor: unknown, passoCentavos: unknown = 1): number {
  const passo = Math.min(100, Math.max(1, Math.round(Number(passoCentavos) || 1)));
  const centavos = Math.round((Number(valor) || 0) * 1e6) / 1e4; // tira o ruído de ponto flutuante antes de subir
  if (!(centavos > 0)) return 0;
  return (Math.ceil(centavos / passo - 1e-9) * passo) / 100;
}

export type EntradaPreco = {
  auto: boolean;
  custo?: unknown;
  quantidadeCaixa?: unknown;
  margem?: number | null;
  margemGrupo?: unknown;
  precoManual?: unknown;
  temProduto?: boolean;
  /** G3.05: o arredondamento da empresa, em centavos (1 = só nos centavos). */
  passoCentavos?: unknown;
};
/**
 * Preço de venda = custo unitário × (1 + margem); margem do produto tem prioridade sobre a do grupo (regras.ts). No cálculo automático
 * (o preço sugerido), arredonda para cima em múltiplos do valor da empresa (G3.05). O preço digitado fica como foi digitado.
 */
export function calcularPrecoVenda({ auto, custo = 0, quantidadeCaixa = 1, margem, margemGrupo = 0, precoManual = 0, temProduto = true, passoCentavos = 1 }: EntradaPreco): number {
  if (!auto) return arredondar(precoManual);
  if (!temProduto) return 0;
  const unit = (Number(custo) || 0) / (Number(quantidadeCaixa) || 1);
  const m = margem != null ? Number(margem) : Number(margemGrupo) || 0;
  return arredondarPrecoParaCima(unit * (1 + m), passoCentavos);
}

/* ---------- Preço por canal de venda (Produção Inteligente, P-71 item 1, Zé 01/12/2026) ----------
 * Os canais são os subgrupos de VND - Grupos de Vendas (CAIXA PDV, NFE (EMPRESAS), DELIVERY (IFOOD)…). O custo é um só (o do produto);
 * cada canal pode ter o próprio preço (vazio = o V. Venda do produto). CMV % = custo ÷ preço do canal (decisão do Zé). Margem do canal =
 * a mesma conta da margem do produto neste sistema: (preço ÷ custo) − 1. precos: { subgrupoId: número }. */
export function indicadoresDoCanal({ custoUnitario, preco }: { custoUnitario: unknown; preco: unknown }) {
  const c = Number(custoUnitario);
  const p = Number(preco);
  return { cmv: c > 0 && p > 0 ? c / p : null, margem: c > 0 && p > 0 ? p / c - 1 : null };
}
type ComPrecos = { precosCanal?: Record<string, unknown> | null; precoVenda?: unknown };
export const precoNoCanal = (produto: ComPrecos | null | undefined, canalId: string): number => {
  const v = produto && produto.precosCanal ? Number(produto.precosCanal[canalId]) : NaN;
  return v > 0 ? v : Number(produto && produto.precoVenda) || 0;
};
/**
 * Planilha (CSV com ";", para o Excel em português) dos preços por canal: cada canal leva o seu preço (item 1 da especificação da
 * Produção Inteligente: "na exportação ou integração, cada canal leva o seu preço"). canais: [{ id, nome }].
 */
export function csvPrecosPorCanal(
  produtos: readonly (ComPrecos & { custo?: unknown; qtdEmbalagem?: unknown; codigoInterno?: unknown; codigoBarras?: unknown; descricao?: unknown; nomeCatalogo?: unknown })[] | null | undefined,
  canais: readonly { id: string; nome: string }[]
): string {
  const n = (v: unknown) => (v == null || v === "" || !Number.isFinite(Number(v)) ? "" : Number(v).toFixed(2).replace(".", ","));
  // Texto que começa com = + - @ vira fórmula no Excel: entra com apóstrofo na frente.
  const t = (v: unknown) => {
    let s = String(v == null ? "" : v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const cab = ["Código interno", "Código de barras", "Descrição", "Custo unitário", "V. Venda", ...canais.map((c) => "Preço " + c.nome)];
  const linhas = (produtos || []).map((p) => {
    const custoUn = p.custo == null || p.custo === "" ? null : (Number(p.custo) || 0) / (Number(p.qtdEmbalagem) || 1);
    return [
      t(p.codigoInterno), t(p.codigoBarras), t(p.descricao || p.nomeCatalogo), n(custoUn), n(p.precoVenda),
      ...canais.map((c) => {
        const v = precoNoCanal(p, c.id);
        return n(v > 0 ? v : null);
      })
    ].join(";");
  });
  return "﻿" + [cab.map(t).join(";"), ...linhas].join("\r\n") + "\r\n";
}
export function validarPrecosCanal(precos: Record<string, unknown> | null | undefined): string {
  for (const [k, v] of Object.entries(precos || {})) if (v != null && !(Number(v) > 0)) return "O preço do canal precisa ser maior que zero (ou deixe em branco para usar o V. Venda): " + k + ".";
  return "";
}

/* ---------- Promoções ---------- */
export type RepeticaoPromocao = { tipo: string; intervalo?: number | null; diasMes?: number[] | null; meses?: number[] | null };
export type Promocao = {
  tipo?: string; valor?: number | null; descontoFracao?: number | null; agendada?: boolean; dataInicio?: string; horaInicio?: string; horaFim?: string;
  dias?: boolean[]; validaAte?: string; repeticao?: RepeticaoPromocao | null; agendaItemIds?: string[];
};
// Dias no formato do S1: [seg, ter, qua, qui, sex, sab, dom].
export const DIAS_PROMO: readonly (readonly [string, string])[] = [["seg", "Seg"], ["ter", "Ter"], ["qua", "Qua"], ["qui", "Qui"], ["sex", "Sex"], ["sab", "Sáb"], ["dom", "Dom"]];
const minutos = (hhmm: unknown): number | null => {
  if (!hhmm) return null;
  const [h, m] = String(hhmm).split(":");
  const t = (parseInt(h || "", 10) || 0) * 60 + (parseInt(m || "", 10) || 0);
  return Number.isFinite(t) ? t : null;
};
const TODOS_OS_DIAS = [true, true, true, true, true, true, true];
const diasDe = (p: Promocao) => (p.dias && p.dias.length === 7 ? p.dias : TODOS_OS_DIAS);
const janelaDe = (p: Promocao) => ({ inicio: minutos(p.horaInicio) ?? 0, fim: minutos(p.horaFim) ?? 24 * 60 - 1 });

export function promocaoDentroDaValidade(validaAte: string | undefined | null, agora: Date): boolean {
  if (!validaAte) return true;
  const hoje = agora.getFullYear() + "-" + String(agora.getMonth() + 1).padStart(2, "0") + "-" + String(agora.getDate()).padStart(2, "0");
  return validaAte >= hoje;
}
/*
 * Repetição da promoção (pedido do Rodrigo, 17/11/2026, no modelo da repetição dos Lembretes). Campos novos e
 * opcionais na promoção: dataInicio ('AAAA-MM-DD') e repeticao { tipo, intervalo, diasMes, meses }.
 * Promoção sem "repeticao" (as antigas) segue a regra de antes: dias da semana marcados, horário e validade.
 *   nunca   → vale só no dia da data de início.
 *   diaria  → todos os dias; com intervalo N > 1, a cada N dias contados da data de início.
 *   semanal → nos dias da semana marcados; com N > 1, a cada N semanas (domingo a sábado) contadas da semana da data de início.
 *   mensal  → nos dias do mês marcados (sem nenhum marcado, o dia da data de início); com N > 1, a cada N meses contados do mês da data de início.
 *   anual   → nos meses marcados (sem nenhum, o mês da data de início), no dia do mês da data de início; com N > 1, a cada N anos.
 * Em todos os casos: nunca antes da data de início, nunca depois de "validaAte" (terminar repetição) e só dentro do horário.
 */
export const TIPOS_REPETICAO = ["nunca", "diaria", "semanal", "mensal", "anual"];
const dataLocal = (iso: unknown) => {
  const [a, m, d] = String(iso || "").split("-").map(Number);
  return a && m && d ? new Date(a, m - 1, d) : null;
};
const diaCorrido = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
const intervaloDe = (r: RepeticaoPromocao | null | undefined) => Math.max(1, Math.trunc(Number(r && r.intervalo) || 1));
/** A promoção vale neste dia do calendário? (sem olhar o horário) */
export function promocaoOcorreNoDia(promo: Promocao, dia: Date): boolean {
  if (!promocaoDentroDaValidade(promo.validaAte, dia)) return false;
  const ini = dataLocal(promo.dataInicio);
  if (ini && diaCorrido(dia) < diaCorrido(ini)) return false;
  const diaSemana = (dia.getDay() + 6) % 7;
  const r = promo.repeticao;
  if (!r) return !(promo.dias && promo.dias[diaSemana] !== true);
  const n = intervaloDe(r);
  if (r.tipo === "nunca") return Boolean(ini) && diaCorrido(dia) === diaCorrido(ini!);
  if (r.tipo === "diaria") return n === 1 || (Boolean(ini) && (diaCorrido(dia) - diaCorrido(ini!)) % n === 0);
  if (r.tipo === "semanal") {
    if (diasDe(promo)[diaSemana] !== true) return false;
    if (n === 1) return true;
    if (!ini) return false;
    const domingo = (d: Date) => diaCorrido(d) - d.getDay();
    return ((domingo(dia) - domingo(ini)) / 7) % n === 0;
  }
  if (r.tipo === "mensal") {
    const diasMes = Array.isArray(r.diasMes) && r.diasMes.length ? r.diasMes : ini ? [ini.getDate()] : [];
    if (!diasMes.includes(dia.getDate())) return false;
    if (n === 1) return true;
    if (!ini) return false;
    return ((dia.getFullYear() - ini.getFullYear()) * 12 + dia.getMonth() - ini.getMonth()) % n === 0;
  }
  if (r.tipo === "anual") {
    if (!ini) return false;
    const meses = Array.isArray(r.meses) && r.meses.length ? r.meses : [ini.getMonth() + 1];
    if (!meses.includes(dia.getMonth() + 1) || dia.getDate() !== ini.getDate()) return false;
    return (dia.getFullYear() - ini.getFullYear()) % n === 0;
  }
  return false;
}
const NOMES_DIAS = ["segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado", "domingo"];
const NOMES_MESES = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
const dataCurta = (iso: unknown) => {
  const d = dataLocal(iso);
  return d ? String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0") + "/" + String(d.getFullYear()).slice(2) : "";
};
/** Frase que diz quando a promoção vale (acompanha as escolhas na tela e entra na Revisão). */
export function resumoRepeticaoPromocao(promo: Promocao): string {
  const r = promo.repeticao || { tipo: "semanal", intervalo: 1 };
  const n = intervaloDe(r);
  const ini = dataLocal(promo.dataInicio);
  const desde = promo.dataInicio && r.tipo !== "nunca" ? (n > 1 ? ", contando de " : ", a partir de ") + dataCurta(promo.dataInicio) : "";
  const ate = promo.validaAte ? ", até " + dataCurta(promo.validaAte) : "";
  let base: string;
  if (r.tipo === "nunca") base = ini ? "Vale só no dia " + dataCurta(promo.dataInicio) : "Vale em um dia só: informe a data de início";
  else if (r.tipo === "diaria") base = n === 1 ? "Vale todos os dias" : "Vale a cada " + n + " dias";
  else if (r.tipo === "semanal") {
    const marcados = [6, 0, 1, 2, 3, 4, 5].filter((i) => diasDe(promo)[i]).map((i) => NOMES_DIAS[i]);
    base = (n === 1 ? "Vale toda semana" : "Vale a cada " + n + " semanas") + (marcados.length === 7 ? ", todos os dias" : marcados.length ? ": " + marcados.join(", ") : ": nenhum dia marcado");
  } else if (r.tipo === "mensal") {
    const diasMes = Array.isArray(r.diasMes) && r.diasMes.length ? [...r.diasMes].sort((a, b) => a - b) : ini ? [ini.getDate()] : [];
    base = (n === 1 ? "Vale todo mês" : "Vale a cada " + n + " meses") + (diasMes.length ? (diasMes.length === 1 ? ", no dia " : ", nos dias ") + diasMes.join(", ") : ": nenhum dia marcado");
  } else if (r.tipo === "anual") {
    const meses = Array.isArray(r.meses) && r.meses.length ? [...r.meses].sort((a, b) => a - b) : ini ? [ini.getMonth() + 1] : [];
    base = (n === 1 ? "Vale todo ano" : "Vale a cada " + n + " anos") + (ini ? ", no dia " + ini.getDate() + " de " + meses.map((m) => NOMES_MESES[m - 1]).join(", ") : ": informe a data de início");
  } else base = "Repetição não reconhecida";
  return base + desde + ate + ".";
}
export type RepeticaoAgenda = Record<string, unknown> & { tipo: string };
export type CompromissoDaPromocao = { data: string; hora: string; horaFim: string; repeticao: RepeticaoAgenda | null };
/**
 * Compromissos da Agenda que representam uma promoção agendada (pedido do Rodrigo, 17/11/2026): só com
 * "agendada" ligado e data de início. Devolve [{ data, hora, horaFim, repeticao }] no formato da Agenda
 * (agenda/exibicao.ts: dia da semana 0 = domingo). Normalmente um compromisso; a repetição mensal com vários dias
 * do mês (ou a anual com vários meses) vira um compromisso por dia (ou por mês), porque a Agenda repete um dia só.
 * A data é a primeira vez que a promoção vale de hoje em diante; promoção já encerrada não gera compromisso.
 */
export function compromissosDaPromocao(promo: Promocao, hoje: Date = new Date()): CompromissoDaPromocao[] {
  const ini = dataLocal(promo.dataInicio);
  if (!promo.agendada || !ini) return [];
  const r = promo.repeticao || { tipo: "semanal", intervalo: 1 };
  const n = intervaloDe(r);
  const iso = (d: Date) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const hora = promo.horaInicio || "";
  const horaFim = hora && promo.horaFim && promo.horaFim > hora ? promo.horaFim : "";
  const fim = promo.validaAte ? { tipo: "data", data: promo.validaAte, vezes: 0 } : { tipo: "nunca", data: "", vezes: 0 };
  const de = diaCorrido(hoje) > diaCorrido(ini) ? new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()) : ini;
  const primeira = (filtro?: (d: Date) => boolean) => {
    const d = new Date(de);
    for (let i = 0; i < 1500; i++) {
      if (promocaoOcorreNoDia(promo, d) && (!filtro || filtro(d))) return iso(d);
      d.setDate(d.getDate() + 1);
    }
    return "";
  };
  const um = (data: string, repeticao: RepeticaoAgenda): CompromissoDaPromocao[] => (data ? [{ data, hora, horaFim, repeticao: { ...repeticao, fim } }] : []);
  const pers = (unidade: string, extra: Record<string, unknown> = {}): RepeticaoAgenda => ({ tipo: "personalizada", unidade, intervalo: n, ...extra });
  if (r.tipo === "nunca") return [{ data: promo.dataInicio || "", hora, horaFim, repeticao: null }];
  if (r.tipo === "diaria") return um(primeira(), n === 1 ? { tipo: "dia" } : pers("dia"));
  if (r.tipo === "semanal") {
    const dias = diasDe(promo);
    const so = (lista: number[]) => dias.every((m, i) => Boolean(m) === lista.includes(i));
    const diasSemana = [0, 1, 2, 3, 4, 5, 6].filter((i) => dias[i]).map((i) => (i + 1) % 7).sort((a, b) => a - b);
    return um(primeira(), n === 1 && so([0, 1, 2, 3, 4]) ? { tipo: "dias-uteis" } : n === 1 && so([5, 6]) ? { tipo: "fins-de-semana" } : pers("semana", { diasSemana }));
  }
  if (r.tipo === "mensal") {
    const diasMes = Array.isArray(r.diasMes) && r.diasMes.length ? [...r.diasMes].sort((a, b) => a - b) : [ini.getDate()];
    const repete: RepeticaoAgenda = n === 1 ? { tipo: "mes" } : n === 3 ? { tipo: "trimestre" } : n === 6 ? { tipo: "semestre" } : pers("mes");
    return diasMes.flatMap((dm) => um(primeira((d) => d.getDate() === dm), repete));
  }
  if (r.tipo === "anual") {
    const meses = Array.isArray(r.meses) && r.meses.length ? [...r.meses].sort((a, b) => a - b) : [ini.getMonth() + 1];
    return meses.flatMap((m) => um(primeira((d) => d.getMonth() + 1 === m), n === 1 ? { tipo: "ano" } : pers("ano")));
  }
  return [];
}
function promocaoAtiva(promo: Promocao, agora: Date): boolean {
  if (!promocaoOcorreNoDia(promo, agora)) return false;
  const agoraMin = agora.getHours() * 60 + agora.getMinutes();
  const ini = minutos(promo.horaInicio);
  const fim = minutos(promo.horaFim);
  if (ini == null && fim == null) return true;
  return agoraMin >= (ini ?? -Infinity) && agoraMin <= (fim ?? Infinity);
}
function precoDaPromocao(promo: Promocao, precoVenda: number): number | null {
  if (promo.tipo === "desconto" && promo.descontoFracao != null) return arredondar(precoVenda * (1 - Number(promo.descontoFracao)));
  if (promo.tipo === "valor" && promo.valor != null) return arredondar(Number(promo.valor));
  return null;
}
/** Preço com a promoção vigente; empate → vence o MENOR preço (regras.ts). */
export function calcularPrecoVendaComPromocao({ precoVenda, promocoes = [], agora = new Date() }: { precoVenda: unknown; promocoes?: readonly Promocao[]; agora?: Date }): number {
  const pv = Number(precoVenda) || 0;
  const precos = promocoes.filter((p) => promocaoAtiva(p, agora)).map((p) => precoDaPromocao(p, pv)).filter((x): x is number => x != null);
  return precos.length ? Math.min(...precos) : arredondar(pv);
}
export function promocoesSeSobrepoem(a: Promocao, b: Promocao, agora: Date = new Date()): boolean {
  const ja = janelaDe(a);
  const jb = janelaDe(b);
  const horarioCruza = ja.inicio <= jb.fim && jb.inicio <= ja.fim;
  // Promoções antigas (só dias da semana): a mesma conta de antes.
  if (!a.repeticao && !b.repeticao && !a.dataInicio && !b.dataInicio) {
    const da = diasDe(a);
    const db = diasDe(b);
    return da.some((m, i) => m && db[i]) && horarioCruza;
  }
  // Com repetição: sobrepõem quando caem no mesmo dia em algum momento dos próximos dois anos.
  if (!horarioCruza) return false;
  const dia = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  for (let i = 0; i < 732; i++) {
    if (promocaoOcorreNoDia(a, dia) && promocaoOcorreNoDia(b, dia)) return true;
    dia.setDate(dia.getDate() + 1);
  }
  return false;
}
export function validarPromocoesDoProduto(promocoes: readonly Promocao[]): string[] {
  const erros: string[] = [];
  promocoes.forEach((p, i) => {
    const pos = "Promoção " + (i + 1);
    if (p.tipo === "valor" && (p.valor == null || p.valor <= 0)) erros.push(pos + ": informe o valor promocional.");
    if (p.tipo === "desconto") {
      if (p.descontoFracao == null) erros.push(pos + ": informe o percentual de desconto.");
      else if (p.descontoFracao <= 0 || p.descontoFracao > 1) erros.push(pos + ": o desconto precisa ficar entre 0% e 100%.");
    }
    const ini = minutos(p.horaInicio);
    const fim = minutos(p.horaFim);
    if (ini != null && fim != null && fim < ini) erros.push(pos + ": o término é anterior ao início. Promoção que vira o dia precisa ser dividida em duas.");
    const r = p.repeticao;
    if ((!r || r.tipo === "semanal") && !diasDe(p).some(Boolean)) erros.push(pos + ": marque ao menos um dia da semana.");
    if (r) {
      const n = Number(r.intervalo == null ? 1 : r.intervalo);
      if (!TIPOS_REPETICAO.includes(r.tipo)) erros.push(pos + ": escolha a repetição.");
      else if (!Number.isInteger(n) || n < 1 || n > 99) erros.push(pos + ': "A cada" precisa ser um número inteiro de 1 a 99.');
      else if (r.tipo === "nunca" && !p.dataInicio) erros.push(pos + ": informe a data de início (sem repetição, a promoção vale só nesse dia).");
      else if (r.tipo === "anual" && !p.dataInicio) erros.push(pos + ": informe a data de início (ela define o dia do ano).");
      else if (r.tipo === "mensal" && !(Array.isArray(r.diasMes) && r.diasMes.length) && !p.dataInicio) erros.push(pos + ": marque ao menos um dia do mês.");
      else if (n > 1 && !p.dataInicio) erros.push(pos + ": informe a data de início, para contar o intervalo da repetição.");
    }
    if (p.dataInicio && p.validaAte && p.validaAte < p.dataInicio) erros.push(pos + ": o fim da repetição é anterior à data de início.");
  });
  for (let a = 0; a < promocoes.length; a++)
    for (let b = a + 1; b < promocoes.length; b++) {
      if (promocoesSeSobrepoem(promocoes[a]!, promocoes[b]!)) erros.push("Promoções " + (a + 1) + " e " + (b + 1) + " se sobrepõem no mesmo dia e horário.");
    }
  return erros;
}

/* ---------- Validações de cadastro (regras-cadastro.ts) ---------- */

/** Mínimo múltiplo da embalagem e ≥ 1 embalagem; máximo múltiplo e estritamente maior que o mínimo. */
export function validarEstoquePorEmbalagem({ quantidadeCaixa, estoqueMin, estoqueMax }: { quantidadeCaixa?: number | null; estoqueMin?: number | null; estoqueMax?: number | null }) {
  const erros: { campo: "estoqueMin" | "estoqueMax"; mensagem: string }[] = [];
  const q = quantidadeCaixa ?? null;
  const min = estoqueMin ?? null;
  const max = estoqueMax ?? null;
  const multiplo = (v: number, b: number) => Number.isInteger(+(v / b).toFixed(9));
  if (q != null && q > 0) {
    if (min != null && min > 0) {
      if (min < q) erros.push({ campo: "estoqueMin", mensagem: "Estoque mínimo não pode ser menor que a Qt. embalagem (" + q + "). Use " + q + " ou mais." });
      else if (!multiplo(min, q)) erros.push({ campo: "estoqueMin", mensagem: "Estoque mínimo deve ser múltiplo da Qt. embalagem (" + q + "). Ex.: " + q + ", " + q * 2 + ", " + q * 3 + "." });
    }
    if (max != null && max > 0 && !multiplo(max, q)) erros.push({ campo: "estoqueMax", mensagem: "Estoque máximo deve ser múltiplo da Qt. embalagem (" + q + "). Ex.: " + q * 2 + ", " + q * 3 + ", " + q * 4 + "." });
  }
  if (min != null && max != null && min > 0 && max > 0 && max <= min) erros.push({ campo: "estoqueMax", mensagem: "Estoque máximo deve ser maior que o mínimo (" + min + ")." });
  return erros;
}
export const TECLA_BALANCA_FIXA = 0;
export function validarBalanca({ pesavel, validadeBalanca }: { pesavel?: unknown; validadeBalanca?: unknown }): string[] {
  if (pesavel !== true) return [];
  const d = validadeBalanca;
  if (typeof d !== "number" || !Number.isInteger(d) || d < 0 || d > 999) return ["Informe a validade da balança em dias (0 a 999)."];
  return [];
}

/**
 * Pendência de compra: liberado para compra com como se compra incompleto, sem estoque mínimo ou
 * máximo, ou sem fornecedor aprovado (doc 59 do S1). Diferença decidida pelo Zé (04/11/2026): "como se
 * compra" é incompleto quando falta embalagem, medida de compra ou quantidade — embalagem com 1 unidade
 * (ex.: CX DE 1 UN) é válida. No S1 a Qt. vem 1 por padrão e por isso "1" lá conta como não preenchido.
 */
export function pendenciasDeCompra(
  p: { liberadoCompra?: unknown; embalagem?: unknown; medidaCompra?: unknown; qtdEmbalagem?: unknown; estoqueMin?: unknown; estoqueMax?: unknown },
  temFornecedorAprovado: boolean
): string[] {
  if (!p.liberadoCompra) return [];
  const faltas: string[] = [];
  // Desde 09/12/2026 a Qt. é o fator da referência principal para a unidade de estoque e pode ser fração (1 UN/PCT = 0,4 KG).
  if (!p.embalagem || !p.medidaCompra || !(Number(p.qtdEmbalagem) > 0)) faltas.push("como se compra");
  if (p.estoqueMin == null || p.estoqueMin === "" || p.estoqueMax == null || p.estoqueMax === "") faltas.push("mínimo e máximo");
  if (!temFornecedorAprovado) faltas.push("fornecedor aprovado");
  return faltas;
}

/* ---------- Listagem ---------- */
export const ORDENACOES: readonly (readonly [string, string])[] = [
  ["recentes", "Mais recentes"], ["antigos", "Mais antigos"], ["az", "Nome (A–Z)"], ["za", "Nome (Z–A)"], ["codigo_asc", "Código (crescente)"], ["codigo_desc", "Código (decrescente)"], ["estoque", "Menor estoque"]
];
type ParaOrdenar = { descricao?: unknown; codigoInterno?: unknown; criadoEm?: unknown; saldo?: unknown };
export function ordenarProdutos<P extends ParaOrdenar>(lista: readonly P[], chave: string): P[] {
  const nome = (p: P) => String(p.descricao || "");
  const cod = (p: P) => String(p.codigoInterno || "");
  const quando = (p: P) => String(p.criadoEm || "");
  const comparadores: Record<string, (a: P, b: P) => number> = {
    recentes: (a, b) => quando(b).localeCompare(quando(a)) || nome(a).localeCompare(nome(b), "pt-BR"),
    antigos: (a, b) => quando(a).localeCompare(quando(b)) || nome(a).localeCompare(nome(b), "pt-BR"),
    az: (a, b) => nome(a).localeCompare(nome(b), "pt-BR"),
    za: (a, b) => nome(b).localeCompare(nome(a), "pt-BR"),
    codigo_asc: (a, b) => cod(a).localeCompare(cod(b), "pt-BR", { numeric: true }),
    codigo_desc: (a, b) => cod(b).localeCompare(cod(a), "pt-BR", { numeric: true }),
    estoque: (a, b) => (Number(a.saldo) || 0) - (Number(b.saldo) || 0)
  };
  const cmp = comparadores[chave] || (() => 0);
  return lista.slice().sort(cmp);
}
/** Bolinhas da lista (mais vende, mais compramos, mais lucro nos últimos 3 meses): os 20% do topo do ranking, empates incluídos. */
export function topoDoRanking(itens: readonly { id: string; valor: unknown }[]): Set<string> {
  const positivos = itens.filter((i) => Number(i.valor) > 0).sort((a, b) => Number(b.valor) - Number(a.valor));
  if (!positivos.length) return new Set();
  const k = Math.ceil(positivos.length * 0.2);
  const corte = Number(positivos[k - 1]!.valor);
  return new Set(positivos.filter((i) => Number(i.valor) >= corte).map((i) => i.id));
}
/** Frase que confirma a inativação em lote (cuidado do "excluir em lote" do oficial). */
export const fraseInativacao = (n: number) => "INATIVAR " + n + " PRODUTOS";
