import type { Aba, Comanda, Filtro, Indicadores } from "./tipos.ts";

// Regras de tela do Sistema comandas (CREARE), sem React e sem DOM: os mesmos textos e contas da tela antiga (dist/comandas-creare/,
// removida na migração de 12/12/2026). Situações (R-248 do Sistema Pralis): abandonada = puxada no caixa há mais de 1 h; esquecida =
// status 4 ou sem lançamento há mais de 24 h; conta = aberta há dias mas ainda recebendo itens. Nada de dinheiro é calculado aqui:
// valores e a diferença comanda × venda vêm da API e só são formatados.

const FUSO = "America/Sao_Paulo";
/** Espaço que não quebra: número e unidade nunca se separam na quebra de linha ("12 min"). */
const NBSP = " ";

/** [rótulo, tom da etiqueta, explicação curta]. O texto sempre diz a situação: a cor nunca é a única pista. */
export const SITUACAO: Record<string, [string, string, string]> = {
  aberta: ["Aberta", "info", "Recebendo itens"],
  puxada: ["Puxada no caixa", "marca", "Esperando o pagamento"],
  abandonada: ["Abandonada", "negativo", "Puxada no caixa há mais de 1 hora, sem pagamento"],
  conta: ["Conta", "neutro", "Aberta há dias e ainda recebendo itens"],
  esquecida: ["Esquecida", "atencao", "Sem lançamento há mais de 24 horas"],
  fechada: ["Paga", "positivo", "Fechada no caixa"],
  cancelada: ["Cancelada", "neutro", "Cancelada no CREARE"],
};
export const situacaoDe = (id: string): [string, string, string] => SITUACAO[id] || [id, "neutro", ""];

export const SITUACOES_DA_ABA: Record<Aba, string[]> = {
  abertas: ["aberta", "puxada", "abandonada", "conta", "esquecida"],
  fechadas: ["fechada", "cancelada"],
  status4: [],
};
export const ABAS: [Aba, string][] = [
  ["abertas", "Abertas"],
  ["fechadas", "Fechadas"],
  ["status4", "Status 4"],
];
export const TITULO_DA_ABA: Record<Aba, string> = {
  abertas: "Comandas em aberto",
  fechadas: "Comandas fechadas",
  status4: "Status 4 — antigas, nunca fechadas",
};
export const VAZIO_DA_ABA: Record<Aba, string> = {
  abertas: "Nenhuma comanda em aberto agora.",
  fechadas: "Nenhuma comanda fechada neste dia.",
  status4: "Nenhuma comanda em status 4.",
};
export const POR_PAGINA = 50;
/** Retrato do robô com mais de 5 minutos vira aviso: o robô da loja pode estar parado. */
export const RETRATO_VELHO_MS = 5 * 60_000;

/* ---------- Formatos ---------- */

export const hojeIso = (agora: number = Date.now()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(new Date(agora));
export const filtroVazio = (agora?: number): Filtro => ({
  dia: hojeIso(agora),
  situacao: "",
  funcionario: "",
  numero: "",
});

export const moeda = (centavos: number | null | undefined) =>
  (Number(centavos || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const numero = (n: number | null | undefined) => Number(n || 0).toLocaleString("pt-BR");
const fmtHora = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" });
const fmtDia = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit" });
export const hora = (iso: string | null | undefined) => (iso ? fmtHora.format(new Date(iso)) : "—");
const diaDe = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(new Date(iso));
/** "14:32" hoje; "23/11 14:32" em outro dia. */
export const quando = (iso: string | null | undefined, agora?: number) =>
  !iso ? "—" : diaDe(iso) === hojeIso(agora) ? hora(iso) : fmtDia.format(new Date(iso)) + " " + hora(iso);
export const dataCurta = (dia: string | null | undefined) => (dia ? dia.slice(8, 10) + "/" + dia.slice(5, 7) : "");

/** Duração legível: "40 s", "12 min", "2 h 05 min", "3 dias 4 h". */
export function duracao(segundos: number | null | undefined) {
  if (segundos === null || segundos === undefined) return "—";
  const s = Math.max(0, Math.round(segundos));
  const u = (n: number | string, unidade: string) => n + NBSP + unidade;
  if (s < 60) return u(s, "s");
  const min = Math.floor(s / 60);
  if (min < 60) return u(min, "min");
  const h = Math.floor(min / 60);
  if (h < 24) return u(h, "h") + " " + u(String(min % 60).padStart(2, "0"), "min");
  const dias = Math.floor(h / 24);
  return u(dias, dias === 1 ? "dia" : "dias") + (h % 24 ? " " + u(h % 24, "h") : "");
}

/* ---------- Régua de tempo ---------- */

export type Regua = { parte: number; tom: "ok" | "atencao" | "alerta" | "neutro"; texto: string };

/**
 * Quanto do limite da situação já passou (0 a 1) e o tom.
 * Puxada: limite 1 h (abandonada). Aberta: tempo aberta contra 24 h. Fechada: 2 h de referência.
 */
export function regua(c: Comanda, agora: number = Date.now()): Regua {
  const desde = (iso: string | null) => (iso ? Math.max(0, (agora - Date.parse(iso)) / 1000) : null);
  if (c.situacao === "fechada" || c.situacao === "cancelada") {
    const s = c.segundosAberta || 0;
    return { parte: Math.min(1, s / 7200), tom: s > 7200 ? "atencao" : "ok", texto: duracao(c.segundosAberta) };
  }
  if (c.situacao === "puxada" || c.situacao === "abandonada") {
    const s = desde(c.puxadaEm || c.ultimoLancamentoEm);
    const parte = s === null ? 0 : Math.min(1, s / 3600);
    return {
      parte,
      tom: parte >= 1 ? "alerta" : parte >= 0.5 ? "atencao" : "ok",
      texto: "no caixa há " + duracao(s) + (c.puxadaAproximada ? " (aprox.)" : ""),
    };
  }
  if (c.situacao === "conta") return { parte: 1, tom: "neutro", texto: duracao(c.segundosAberta) };
  // Aberta e esquecida: a barra mede o mesmo tempo que o texto (tempo aberta) contra 24 h.
  const parte = Math.min(1, (c.segundosAberta || 0) / 86400);
  return {
    parte,
    tom: c.situacao === "esquecida" ? "alerta" : parte >= 0.5 ? "atencao" : "ok",
    texto: duracao(c.segundosAberta),
  };
}

/** Destaque da linha: abandonada (vermelho) e mais de 1 dia aberta (âmbar; a "conta" fica fora, R-248). */
export const classeLinha = (c: Comanda, aba: Aba) =>
  c.situacao === "abandonada"
    ? "comandas-linha alerta"
    : (c.segundosAberta || 0) > 86400 && aba !== "fechadas" && c.situacao !== "conta"
      ? "comandas-linha velha"
      : "comandas-linha";

export const itensTexto = (c: Comanda) =>
  numero(c.itensValidos) + (c.itensCancelados ? " (+" + numero(c.itensCancelados) + " canc.)" : "");

/* ---------- Consulta ---------- */

/** A busca da lista: aba, página e os filtros preenchidos (o dia só na aba Fechadas). */
export function consulta(aba: Aba, filtro: Filtro, pagina: number) {
  const p = new URLSearchParams({ aba, pagina: String(pagina), porPagina: String(POR_PAGINA) });
  if (aba === "fechadas" && filtro.dia) p.set("dia", filtro.dia);
  if (filtro.situacao) p.set("situacao", filtro.situacao);
  if (filtro.funcionario) p.set("funcionario", filtro.funcionario);
  if (filtro.numero) p.set("numero", filtro.numero);
  return p.toString();
}
/** Os indicadores são do dia escolhido nas Fechadas; nas outras abas, de hoje. */
export const diaDosIndicadores = (aba: Aba, filtro: Filtro, agora?: number) =>
  aba === "fechadas" ? filtro.dia : hojeIso(agora);

export type ErroApi = { status: number; message?: string };
export function mensagemErro(erro: ErroApi | null | undefined) {
  if (!erro) return "Algo deu errado.";
  if (erro.status === 0) return "Sem conexão com o servidor. Confira a internet e tente de novo.";
  if (erro.status === 401) return "Sua sessão terminou. Entre de novo.";
  if (erro.status === 403) return "O painel de comandas é só do administrador.";
  if (erro.status === 429) return "Muitas consultas seguidas. Aguarde um minuto.";
  return erro.message || "Não foi possível ler as comandas agora.";
}

/* ---------- Topo e indicadores ---------- */

/** A hora ao lado do Sincronizar. */
export function textoSincronia(carregando: boolean, retratoEm: string | null | undefined, lidoEm: Date | null) {
  if (carregando) return "Sincronizando…";
  if (retratoEm) return "Retrato do CREARE às " + hora(retratoEm);
  return lidoEm ? "Lido às " + hora(lidoEm.toISOString()) : "";
}

/** O aviso do retrato velho (vazio quando o retrato é recente ou os indicadores ainda não chegaram). */
export function avisoRetrato(indicadores: Indicadores | null, agora: number = Date.now()) {
  if (!indicadores) return "";
  const retrato = indicadores.retratoEm;
  if (retrato && agora - Date.parse(retrato) <= RETRATO_VELHO_MS) return "";
  return retrato
    ? "O último retrato do CREARE é de " +
        quando(retrato, agora) +
        ". O robô da loja pode estar parado: os números abaixo podem estar atrasados."
    : "O robô da loja ainda não mandou nenhuma comanda. Assim que ele rodar com a versão nova, elas aparecem aqui.";
}

/** "hoje" ou "em 11/12". */
export const rotuloDoDia = (dia: string | null, agora?: number) =>
  dia === hojeIso(agora) ? "hoje" : "em " + dataCurta(dia);

export type Placa = { rotulo: string; valor: string; detalhe: string; tom: "" | "alerta" | "atencao" };
export function placas(i: Indicadores, agora?: number): Placa[] {
  const dia = rotuloDoDia(i.dia, agora);
  return [
    {
      rotulo: "Abertas agora",
      valor: numero(i.abertasAgora),
      detalhe: i.puxadasAgora
        ? numero(i.puxadasAgora) + " puxada(s) no caixa" + (i.contas ? " · " + numero(i.contas) + " conta(s)" : "")
        : i.contas
          ? numero(i.contas) + " conta(s)"
          : "Nenhuma no caixa",
      tom: "",
    },
    {
      rotulo: "Abandonadas",
      valor: numero(i.abandonadas),
      detalhe: "Puxadas no caixa há mais de 1 h",
      tom: i.abandonadas ? "alerta" : "",
    },
    {
      rotulo: "Valor em aberto",
      valor: moeda(i.valorEmAbertoCentavos),
      detalhe: "Somando as abertas e as puxadas",
      tom: "",
    },
    {
      rotulo: "Esquecidas",
      valor: numero(i.esquecidas),
      detalhe: "Status 4 ou sem lançamento há 24 h",
      tom: i.esquecidas ? "atencao" : "",
    },
    {
      rotulo: "Tempo médio aberta",
      valor: duracao(i.tempoMedioAbertaSegundos),
      detalhe:
        numero(i.fechadasNoDia) +
        " paga(s) " +
        dia +
        (i.tempoMedioPuxadaPagaSegundos !== null ? " · caixa: " + duracao(i.tempoMedioPuxadaPagaSegundos) : ""),
      tom: "",
    },
  ];
}

/** Nota das Fechadas quando alguma paga do dia saiu com valor diferente da venda (contagem da API). */
export const notaDiferentes = (i: Indicadores, agora?: number) =>
  numero(i.diferentesDaVendaNoDia) +
  " comanda(s) paga(s) " +
  rotuloDoDia(i.dia, agora) +
  " com valor diferente da venda no caixa (item somado ou desconto). Veja em Detalhes.";

/** Paginação: "1–50 de 120" e se há página antes e depois. */
export function paginacao(total: number, pagina: number) {
  const paginas = Math.ceil(total / POR_PAGINA);
  const inicio = (pagina - 1) * POR_PAGINA + 1;
  const fim = Math.min(total, pagina * POR_PAGINA);
  return {
    mostrar: total > POR_PAGINA,
    texto: numero(inicio) + "–" + numero(fim) + " de " + numero(total),
    temAnterior: pagina > 1,
    temProxima: pagina < paginas,
  };
}

/* ---------- Detalhe ---------- */

export const MARCA_DO_EVENTO: Record<string, string> = {
  abriu: "inicio",
  item: "item",
  item_cancelado: "cancelado",
  puxada: "caixa",
  fechada: "fim",
  cancelada: "cancelado",
};

/** A diferença comanda × venda, como veio da API: "+ R$ 3,50", "− R$ 2,00" ou "Sem diferença", e a explicação. */
export function textoDiferenca(diferencaCentavos: number | null | undefined) {
  const dif = diferencaCentavos || 0;
  if (!dif) return { valor: "Sem diferença", nota: "", destaque: false };
  return {
    valor: (dif > 0 ? "+ " : "− ") + moeda(Math.abs(dif)),
    nota:
      dif > 0
        ? "A venda saiu maior que a comanda: item somado no caixa."
        : "A venda saiu menor que a comanda: desconto ou item tirado no caixa.",
    destaque: true,
  };
}
