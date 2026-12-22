import type { Aba, Conta, Dados, ErroApi, Filtro, Grupo, Lancamento } from "./tipos.ts";

// Open Finance (Caixa Econômica TNP, Bradesco HORA, Caixa Econômica LI) — as contas da tela, sem DOM: nomes em português, filtros, totais,
// grupos e o CSV. Portadas IGUAIS de dist/extrato-tnp/dados.js (22/12/2026), com o teste ao lado (regras.test.ts, que inclui os casos do
// antigo tests/extrato-tnp-dados.cjs). Dinheiro em CENTAVOS inteiros: entrada positiva, saída negativa; pendente não entra nos totais da
// conta (só na contagem); no cartão, pendente é compra da fatura aberta e entra.

export const FUSO = "America/Sao_Paulo";

export const hojeIso = (agora: Date = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(agora);
export const somarDias = (iso: string, n: number) => {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const moeda = (centavos: unknown) => reais.format((Number(centavos) || 0) / 100);
export const comSinal = (centavos: number) => (centavos < 0 ? "−" : "+") + moeda(Math.abs(centavos));
/** "1 lançamento", "3 lançamentos" (nada de "lançamento(s)"). */
export const plural = (n: number, um: string, varios: string) => n + " " + (n === 1 ? um : varios);
export const quando = (iso: string | null | undefined) =>
  iso
    ? new Intl.DateTimeFormat("pt-BR", {
        timeZone: FUSO,
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
        .format(new Date(iso))
        .replace(",", " às")
    : "—";
export const dataComAno = (iso: string | null | undefined) =>
  iso
    ? new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit", year: "numeric" }).format(
        new Date(iso),
      )
    : "—";
/** Data sem hora (vencimento, fechamento, data da compra): o dia como veio, sem passar por fuso. */
export const dataCurta = (iso: string | null | undefined) =>
  iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(2, 4) : "—";
/** Banco que só informa o dia manda meia-noite UTC: aí não há hora (mostrar 21:00 do dia anterior seria falso). */
export const hora = (iso: string | null | undefined) =>
  !iso || /T00:00:00(\.000)?Z$/.test(iso)
    ? ""
    : new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
export const diaLongo = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "long", day: "2-digit", month: "2-digit" }).format(
    new Date(iso + "T12:00:00Z"),
  );
/** Sem acento e em minúsculas, para a busca (o mesmo "dobrar" das telas do Compras, CicluzComprasUI.dobrar). */
export const dobrar = (s: unknown) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");

/* Nomes em português. O que não estiver aqui aparece como veio (nada some). */
const OPERACOES: Record<string, string> = {
  PIX: "Pix",
  TED: "TED",
  DOC: "DOC",
  BOLETO: "Boleto",
  TRANSFERENCIA_MESMA_INSTITUICAO: "Transferência entre contas Caixa",
  CONVENIO_ARRECADACAO: "Convênio e arrecadação",
  PACOTE_TARIFA_SERVICOS: "Pacote de tarifas",
  TARIFA_SERVICOS_AVULSOS: "Tarifa avulsa",
  FOLHA_PAGAMENTO: "Folha de pagamento",
  DEPOSITO: "Depósito",
  SAQUE: "Saque",
  CARTAO: "Cartão",
  ENCARGOS_JUROS_CHEQUE_ESPECIAL: "Juros do cheque especial",
  RENDIMENTO_APLIC_FINANCEIRA: "Rendimento de aplicação",
  PORTABILIDADE_SALARIO: "Portabilidade de salário",
  RESGATE_APLIC_FINANCEIRA: "Resgate de aplicação",
  OPERACAO_CREDITO: "Operação de crédito",
  PAGAMENTO: "Pagamento",
  PAGAMENTO_FATURA: "Pagamento da fatura",
  TARIFA: "Tarifa",
  OPERACOES_CREDITO_CONTRATADAS_CARTAO: "Crédito contratado no cartão",
  ESTORNO: "Estorno",
  CASHBACK: "Cashback",
  OUTROS: "Outros",
};
const CATEGORIAS: Record<string, string> = {
  "Food and drinks": "Alimentação e bebidas",
  Groceries: "Mercado e atacado",
  Services: "Serviços",
  "Same person transfer": "Transferência entre contas próprias",
  "Transfer - TED": "Transferência TED",
  "Transfer - Bank Slip": "Boleto",
  "Bank fees": "Tarifas bancárias",
  "Non-recurring income": "Receita eventual",
  "Transfer - PIX": "Transferência Pix",
  "Office supplies": "Material de escritório",
  Shopping: "Compras",
  "Tax on financial operations": "IOF",
  "Mutual funds": "Fundos de investimento",
  "Entrepreneurial activities": "Atividade empresarial",
  "Late payment and overdraft costs": "Juros e atraso",
  Taxes: "Impostos",
  "Account fees": "Tarifa da conta",
  "Transfer - Cash": "Dinheiro",
  Electronics: "Eletrônicos",
  Water: "Água",
  Transfers: "Transferências",
  "Digital services": "Serviços digitais",
  Telecommunications: "Telefonia e internet",
  Utilities: "Contas de consumo",
  Lottery: "Lotérica",
  "Interests charged": "Juros cobrados",
  Education: "Educação",
  "Hospital clinics and labs": "Clínicas e exames",
  Houseware: "Utilidades domésticas",
  Healthcare: "Saúde",
  Housing: "Moradia",
  Electricity: "Energia elétrica",
  Insurance: "Seguros",
  "Transfer - Check": "Cheque",
  "Health insurance": "Plano de saúde",
  Parking: "Estacionamento",
  "Gas stations": "Combustível",
  Transportation: "Transporte",
  "Credit card payment": "Pagamento do cartão",
  Income: "Receitas",
  Salary: "Salário",
  "Loans and financing": "Empréstimos e financiamentos",
  Investments: "Investimentos",
  "Fixed income": "Renda fixa",
  Restaurants: "Restaurantes",
  Delivery: "Entregas",
  Leisure: "Lazer",
  Travel: "Viagens",
  Wholesale: "Atacado",
  Pharmacy: "Farmácia",
  Clothing: "Roupas",
  Vehicle: "Veículo",
  Rent: "Aluguel",
  Withdrawal: "Saque",
  "Proceeds interests and dividends": "Rendimentos",
  "Transfer - Internal": "Transferência interna",
};
const FORMAS: Record<string, string> = {
  PIX: "Pix",
  TED: "TED",
  DOC: "DOC",
  TEF: "Transferência entre contas",
  BOLETO: "Boleto",
  OTHER: "Outra",
};
const tem = (o: Record<string, string>, k: string) => Object.prototype.hasOwnProperty.call(o, k);

export const nomeOperacao = (v: string | null | undefined) =>
  v
    ? tem(OPERACOES, v)
      ? OPERACOES[v]!
      : v
          .replaceAll("_", " ")
          .toLocaleLowerCase("pt-BR")
          .replace(/^./, (c) => c.toUpperCase())
    : "Sem operação";
export const nomeCategoria = (v: string | null | undefined) =>
  v ? (tem(CATEGORIAS, v) ? CATEGORIAS[v]! : v) : "Sem categoria";
export const nomeForma = (v: string | null | undefined) => (v ? (tem(FORMAS, v) ? FORMAS[v]! : v) : "");
/** Curto, para caber nas abas do celular; o nome do banco e o número ficam na dica da aba. */
export const nomeConta = (c: Pick<Conta, "tipo" | "subtipo" | "nome" | "detalhes">) =>
  c.tipo === "CREDIT"
    ? "Cartão " + String(c.detalhes.bandeira || c.nome).replace(/^(CAIXA|BRADESCO)\s+/i, "")
    : c.subtipo === "SAVINGS_ACCOUNT"
      ? "Poupança"
      : "Corrente";

/* ---------- Filtros ---------- */

export const filtroVazio = (): Filtro => ({
  busca: "",
  tipo: "",
  operacao: "",
  categoria: "",
  situacao: "",
  valorMin: "",
  valorMax: "",
});
/** Quantos filtros de "Mais filtros" estão em uso (a busca e Entradas/Saídas ficam à vista e não contam). */
export const filtrosEmUso = (f: Filtro) =>
  (["operacao", "categoria", "situacao", "valorMin", "valorMax"] as const).filter((k) => f[k]).length;
export const estaFiltrado = (f: Filtro) => Boolean(filtrosEmUso(f) || f.busca || f.tipo);

/** "12,50" ou "12.50" ou "1.234,56" (ou "R$ 1.234,56") -> centavos; vazio ou inválido -> null. */
export function lerValor(texto: unknown) {
  const t = String(texto || "")
    .trim()
    .replace(/[R$\s]/g, "");
  if (!t) return null;
  const normal = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  const n = Number(normal);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}

export const todos = (d: Pick<Dados, "dias"> | null) => (d ? d.dias.flatMap((x) => x.lancamentos) : []);
const textoBusca = (l: Lancamento) =>
  dobrar(
    [
      l.descricao,
      l.contraparte,
      l.detalhes.descricaoBanco,
      l.detalhes.documento && l.detalhes.documento.numero,
      l.detalhes.estabelecimento && l.detalhes.estabelecimento.nome,
      nomeCategoria(l.categoria),
      nomeOperacao(l.operacao),
    ]
      .filter(Boolean)
      .join(" "),
  );

/** Os lançamentos do período que passam nos filtros. */
export function filtrados(d: Pick<Dados, "dias"> | null, f: Filtro) {
  const termo = dobrar(f.busca.trim());
  const min = lerValor(f.valorMin);
  const max = lerValor(f.valorMax);
  return todos(d).filter((l) => {
    if (f.tipo === "entrada" && l.valorCentavos < 0) return false;
    if (f.tipo === "saida" && l.valorCentavos >= 0) return false;
    if (f.operacao && (l.operacao || "") !== f.operacao) return false;
    if (f.categoria && (l.categoria || "") !== f.categoria) return false;
    if (f.situacao && l.situacao !== f.situacao) return false;
    const valor = Math.abs(l.valorCentavos);
    if (min !== null && valor < min) return false;
    if (max !== null && valor > max) return false;
    return !termo || textoBusca(l).includes(termo);
  });
}

export type Totais = { entradas: number; saidas: number; liquido: number; quantidade: number; pendentes: number };
/**
 * Totais dos lançamentos. Na conta, pendente só conta (o banco ainda não confirmou). No cartão (cartao = true), pendente é compra da
 * fatura que está aberta: gasto de verdade, entra no total.
 */
export function somar(lista: Lancamento[], cartao = false): Totais {
  const t = { entradas: 0, saidas: 0, liquido: 0, quantidade: lista.length, pendentes: 0 };
  lista.forEach((l) => {
    if (l.situacao === "PENDING") {
      t.pendentes += 1;
      if (!cartao) return;
    }
    if (l.valorCentavos >= 0) t.entradas += l.valorCentavos;
    else t.saidas += l.valorCentavos;
  });
  t.liquido = t.entradas + t.saidas;
  return t;
}

/** Por dia, mais novo primeiro, com os totais do dia. */
export function porDia(lista: Lancamento[], cartao = false) {
  const dias = new Map<string, Lancamento[]>();
  lista.forEach((l) => {
    if (!dias.has(l.dia)) dias.set(l.dia, []);
    dias.get(l.dia)!.push(l);
  });
  return [...dias.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([dia, lancamentos]) => ({ dia, lancamentos, ...somar(lancamentos, cartao) }));
}

/** Agrupa por categoria ou operação: total (das saídas ou das entradas) e quantidade, maior primeiro. */
export function agrupar(lista: Lancamento[], chave: "categoria" | "operacao", sinal: number, cartao = false) {
  const grupos = new Map<string, { id: string; total: number; quantidade: number }>();
  lista
    .filter((l) => (cartao || l.situacao !== "PENDING") && (sinal < 0 ? l.valorCentavos < 0 : l.valorCentavos >= 0))
    .forEach((l) => {
      const id = l[chave] || "";
      const g = grupos.get(id) || { id, total: 0, quantidade: 0 };
      g.total += Math.abs(l.valorCentavos);
      g.quantidade += 1;
      grupos.set(id, g);
    });
  return [...grupos.values()].sort((a, b) => b.total - a.total);
}

/** Top 8 e o resto somado em "Outras" (id null, que não filtra). Sem id ("" = "Sem categoria") também não filtra. */
export function top(
  grupos: { id: string; total: number; quantidade: number }[],
  nome: (id: string) => string,
): Grupo[] {
  const linhas: Grupo[] = grupos.slice(0, 8).map((g) => ({ ...g, nome: nome(g.id) }));
  const resto = grupos.slice(8);
  if (resto.length)
    linhas.push({
      id: null,
      nome: "Outras (" + resto.length + ")",
      total: resto.reduce((s, g) => s + g.total, 0),
      quantidade: resto.reduce((s, g) => s + g.quantidade, 0),
    });
  return linhas;
}
/** A parte da barra (0 a 100) e o rodapé "N lançamentos · 12,3%". */
export const parteDaBarra = (valor: number, total: number) =>
  total > 0 ? Math.max(0, Math.min(100, (valor / total) * 100)) : 0;
export const rodapeDaBarra = (quantidade: number, parte: number) =>
  plural(quantidade, "lançamento", "lançamentos") + " · " + parte.toFixed(1).replace(".", ",") + "%";

/** Opções de um filtro (operação ou categoria) com a quantidade no período: [valor, "Nome (n)"], em ordem do nome. */
export function opcoes(
  d: Pick<Dados, "dias"> | null,
  chave: "operacao" | "categoria",
  nome: (v: string) => string,
): [string, string][] {
  const contagem = new Map<string, number>();
  todos(d).forEach((l) => {
    const v = l[chave] || "";
    if (v) contagem.set(v, (contagem.get(v) || 0) + 1);
  });
  return [...contagem.entries()]
    .map(([v, n]): [string, string] => [v, nome(v) + " (" + n + ")"])
    .sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
}

/* ---------- Período ---------- */

export type Atalho = "hoje" | "ontem" | "7" | "mes" | "passado" | "31";
export const ATALHOS: [Atalho, string][] = [
  ["hoje", "Hoje"],
  ["ontem", "Ontem"],
  ["7", "7 dias"],
  ["mes", "Este mês"],
  ["passado", "Mês passado"],
  ["31", "31 dias"],
];
export function faixasDosAtalhos(hoje: string): Record<Atalho, [string, string]> {
  const primeiroDoMes = hoje.slice(0, 8) + "01";
  const fimMesPassado = somarDias(primeiroDoMes, -1);
  return {
    hoje: [hoje, hoje],
    ontem: [somarDias(hoje, -1), somarDias(hoje, -1)],
    "7": [somarDias(hoje, -6), hoje],
    mes: [primeiroDoMes, hoje],
    passado: [fimMesPassado.slice(0, 8) + "01", fimMesPassado],
    "31": [somarDias(hoje, -30), hoje],
  };
}
export function atalhoDoPeriodo(desde: string, ate: string, hoje: string): Atalho | "" {
  const f = faixasDosAtalhos(hoje);
  return ATALHOS.map(([k]) => k).find((k) => f[k][0] === desde && f[k][1] === ate) || "";
}
/** O erro do período digitado (o servidor também recusa), ou "". */
export function erroDoPeriodo(di: string, df: string) {
  const dias = (Date.parse(df + "T00:00:00Z") - Date.parse(di + "T00:00:00Z")) / 86_400_000;
  return di > df ? "A data inicial está depois da final." : dias > 30 ? "O período pode ter no máximo 31 dias." : "";
}
/** "17/11 a 24/11" (ou só "24/11" quando é um dia). */
export const periodoCurto = (desde: string, ate: string) =>
  desde === ate ? dataCurta(ate).slice(0, 5) : dataCurta(desde).slice(0, 5) + " a " + dataCurta(ate).slice(0, 5);

/* ---------- Abas, faixa e avisos ---------- */

/** Abas: "Contas" (corrente e poupança somadas, só com mais de uma conta) e uma aba por conta e cartão. */
export function abas(contas: Conta[]): Aba[] {
  const bancarias = contas.filter((c) => c.tipo === "BANK");
  const lista = contas.map((c) => ({
    id: c.contaId,
    rotulo: nomeConta(c),
    dica: c.nome + (c.numero ? " · " + c.numero : ""),
  }));
  if (bancarias.length > 1) lista.unshift({ id: "", rotulo: "Contas", dica: "Conta corrente e poupança somadas" });
  // Com uma conta só, a aba dela é a visão "sem filtro" (o coletor já soma só as bancárias).
  else if (bancarias.length === 1) {
    const a = lista.find((x) => x.id === bancarias[0]!.contaId);
    if (a) a.id = "";
  }
  return lista;
}
/** A aba marcada: a da conta escolhida; nenhuma casou (ex.: só cartão, sem conta), a primeira (para ficar alcançável pelo teclado). */
export const abaMarcada = (lista: Aba[], conta: string) =>
  lista.some((a) => a.id === conta) ? conta : lista[0] && lista[0].id;

/** O texto ao lado do Sincronizar. */
export const textoSincronia = (carregando: boolean, atualizadoEm: Date | null) =>
  carregando
    ? "Sincronizando…"
    : atualizadoEm
      ? "Lido do coletor às " + quando(atualizadoEm.toISOString()).split(" às ")[1]
      : "";

/** A faixa do banco: quando a Pluggy leu e até quando vale a autorização. */
export function faixa(d: Pick<Dados, "conexoes">) {
  const conexao = d.conexoes[0];
  return {
    titulo: conexao ? "Banco lido em " + quando(conexao.atualizadoNaPluggy) : "Banco ainda não lido",
    texto:
      "A Pluggy lê o banco 1 vez por dia: o movimento de hoje costuma aparecer amanhã." +
      (conexao && conexao.consentimentoExpira
        ? " Autorização do Meu Pluggy vale até " + dataComAno(conexao.consentimentoExpira) + "."
        : ""),
  };
}

/** Os avisos: conexão com erro, autorização que vence em até 30 dias e a última busca do coletor que falhou. */
export function avisos(d: Pick<Dados, "conexoes" | "ultimaBusca">, agora: number = Date.now()) {
  const lista: string[] = [];
  d.conexoes.forEach((c) => {
    if (c.erro) lista.push("A conexão " + c.instituicao + " está com erro: " + c.erro);
    if (c.consentimentoExpira) {
      const faltam = Math.ceil((Date.parse(c.consentimentoExpira) - agora) / 86_400_000);
      if (faltam <= 30)
        lista.push(
          "A autorização do Meu Pluggy vence em " +
            plural(Math.max(0, faltam), "dia", "dias") +
            ". Renove para o extrato não parar.",
        );
    }
  });
  if (d.ultimaBusca && d.ultimaBusca.ok === false)
    lista.push("A última busca do coletor falhou (" + quando(d.ultimaBusca.em) + ").");
  return lista;
}

export function mensagemErro(erro: ErroApi | null | undefined) {
  if (!erro) return "Algo deu errado.";
  if (erro.status === 0) return "Sem conexão com o servidor. Confira a internet e tente de novo.";
  if (erro.status === 401) return "Sua sessão terminou. Entre de novo.";
  if (erro.status === 403) return "Você não tem acesso ao extrato bancário. Peça ao administrador.";
  if (erro.detalhes && erro.detalhes.length)
    return (
      erro.detalhes
        .map((d) => d.mensagem || d.message)
        .filter(Boolean)
        .join(" ") ||
      erro.message ||
      "Algo deu errado."
    );
  return erro.message || "Algo deu errado.";
}

/* ---------- Lançamento ---------- */

/** "hora · operação · quem · parcela 2/3" (só o que existe). */
export function linhaDoLancamento(l: Lancamento) {
  const c = l.detalhes.cartao;
  const parcela = c && c.parcelas ? "parcela " + c.parcela + "/" + c.parcelas : "";
  return [hora(l.data), nomeOperacao(l.operacao), l.contraparte, parcela].filter(Boolean).join(" · ");
}

/* ---------- CSV (abre no Excel em português: ponto e vírgula, vírgula decimal, BOM) ---------- */

export function csv(lista: Lancamento[], contas: Conta[]) {
  const nomes = new Map(contas.map((c) => [c.contaId, nomeConta(c)]));
  // Texto que começa com = + - @ viraria fórmula no Excel: ganha um apóstrofo na frente (o valor em reais fica número).
  const campo = (v: unknown, numero = false) => {
    let t = String(v == null ? "" : v);
    if (!numero && /^[=+\-@\t\r]/.test(t)) t = "'" + t;
    return /[";\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  };
  const linhas: unknown[][] = [
    [
      "Data",
      "Hora",
      "Conta",
      "Descrição",
      "Operação",
      "Categoria",
      "Quem pagou/recebeu",
      "Documento",
      "Estabelecimento",
      "Parcela",
      "Valor",
      "Situação",
    ],
  ];
  lista.forEach((l) => {
    const d = l.detalhes;
    linhas.push([
      dataCurta(l.dia),
      hora(l.data),
      nomes.get(l.contaId) || "",
      l.descricao,
      nomeOperacao(l.operacao),
      nomeCategoria(l.categoria),
      l.contraparte || "",
      d.documento ? d.documento.numero : "",
      d.estabelecimento ? d.estabelecimento.nome || "" : "",
      d.cartao && d.cartao.parcelas ? d.cartao.parcela + "/" + d.cartao.parcelas : "",
      (l.valorCentavos / 100).toFixed(2).replace(".", ","),
      l.situacao === "PENDING" ? "Pendente" : "Lançado",
    ]);
  });
  const COLUNA_VALOR = 10;
  return "\ufeff" + linhas.map((l, i) => l.map((v, c) => campo(v, i > 0 && c === COLUNA_VALOR)).join(";")).join("\r\n");
}
export const nomeDoCsv = (fonte: string, desde: string, ate: string) =>
  "extrato-" + fonte + "-" + desde + "-a-" + ate + ".csv";
