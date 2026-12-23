// Agenda — regras de exibição (listas automáticas, ordem, grupos, calendário, alertas, frases), sem tela e sem armazenamento.
// Fonte única desde 22/12/2026 (Agenda em React, parte A1): era dist/agenda/dominio.js, escrito à mão; agora o dominio.js é GERADO daqui
// (node servidor/scripts/gerar-dominio-agenda.mjs) e testado sem mudança em tests/agenda-dominio.cjs. As telas React usam esta mesma
// fonte. A regra de negócio (quem pode o quê, pessoas, avaliação, validação, repetição e datas) NÃO mora aqui: vem de ./regras.ts.
// Referência de funcionamento: Lembretes e Calendário do iPhone/macOS.
import {
  PRIORIDADES,
  REPETICOES,
  dataValida,
  diaDaSemana,
  dobrar,
  inicioDaSemana,
  isoData,
  proxima,
  responsaveis,
  somarDias,
  somarMeses,
  temPonto,
  temRepeticao,
  type Compromisso,
  type Repeticao,
} from "./regras.ts";

/** O compromisso como a tela o tem (os campos de exibição, além dos da regra). */
export type ItemAgenda = Compromisso & {
  id?: string;
  listaId?: string;
  notas?: string;
  local?: string;
  etiquetas?: string[];
  sinalizado?: boolean;
  ordem?: number;
  criadoEm?: string;
  concluidaEm?: string;
  adiadoPara?: string;
  colunaId?: string;
  subtarefas?: Array<NonNullable<Compromisso["subtarefas"]>[number] & { titulo?: string }>;
};
export type Ocorrencia<T extends ItemAgenda = ItemAgenda> = { item: T; data: string; hora: string; horaFim: string; original: boolean };
export type Bloco<T extends ItemAgenda = ItemAgenda> = Ocorrencia<T> & { ini: number; fim: number; coluna: number; colunas: number };

const PESO_PRIORIDADE: Record<string, number> = Object.fromEntries(PRIORIDADES.map(([id], i) => [id, i]));

/** Listas automáticas: as do Lembretes (Hoje, Programados, Todos, Sinalizados, Concluídos, Atribuídos a mim) mais Atrasados. */
export const LISTAS_AUTOMATICAS = [
  ["hoje", "Para hoje"],
  ["programados", "Programados"],
  ["todos", "Todos"],
  ["sinalizados", "Sinalizados"],
  ["atrasados", "Atrasados"],
  ["atribuidos", "Atribuídos a mim"],
  ["concluidos", "Concluídos"],
] as const;
export type ListaAutomatica = (typeof LISTAS_AUTOMATICAS)[number][0];

/** Alerta: as opções do Calendário (minutos antes). */
export const ALERTAS = [
  ["", "Nenhum"],
  ["0", "Na hora"],
  ["5", "5 minutos antes"],
  ["15", "15 minutos antes"],
  ["30", "30 minutos antes"],
  ["60", "1 hora antes"],
  ["120", "2 horas antes"],
  ["1440", "1 dia antes"],
  ["2880", "2 dias antes"],
  ["10080", "1 semana antes"],
];
/** Sem hora (dia todo), o alerta é dado às 9h, como no Lembretes. */
export const HORA_ALERTA_DIA_TODO = "09:00";

/** Raio do aviso por lugar (o iPhone começa em ~100 m). */
export const RAIOS = [
  ["100", "100 m"],
  ["200", "200 m"],
  ["500", "500 m"],
  ["1000", "1 km"],
  ["2000", "2 km"],
  ["5000", "5 km"],
];

export const DIAS_CURTOS = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
export const DIAS_LONGOS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
export const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

const doisDigitos = (n: number) => String(n).padStart(2, "0");
export const horaAgora = (d: Date) => doisDigitos(d.getHours()) + ":" + doisDigitos(d.getMinutes());
const paraData = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(a ?? 1970, (m ?? 1) - 1, d ?? 1, 12);
};
export const minutos = (h: string | undefined) => (h ? +h.slice(0, 2) * 60 + +h.slice(3, 5) : 0);
export const paraHora = (m: number) => doisDigitos(Math.floor(m / 60)) + ":" + doisDigitos(m % 60);
export const diasEntre = (a: string, b: string) => Math.round((paraData(b).getTime() - paraData(a).getTime()) / 86400000);

/* ---------- Situação ---------- */

/** Atrasado: não concluído e com data já passada (ou hoje, com a hora já passada). Sem hora = vale o dia todo. */
export function atrasado(item: ItemAgenda, agora: Date): boolean {
  if (item.concluida || !item.data) return false;
  const hoje = isoData(agora);
  if (item.data < hoje) return true;
  return item.data === hoje && Boolean(item.hora) && (item.hora ?? "") < horaAgora(agora);
}

/** O compromisso aparece na lista automática? (Para hoje inclui os atrasados, como no Lembretes.) */
export function naLista(item: ItemAgenda, chave: string, agora: Date, usuarioId = ""): boolean {
  const hoje = isoData(agora);
  switch (chave) {
    case "hoje":
      return !item.concluida && Boolean(item.data) && (item.data ?? "") <= hoje;
    case "programados":
      return !item.concluida && Boolean(item.data);
    case "todos":
      return !item.concluida;
    case "sinalizados":
      return !item.concluida && Boolean(item.sinalizado);
    case "atrasados":
      return atrasado(item, agora);
    case "atribuidos":
      return !item.concluida && Boolean(usuarioId) && responsaveis(item).includes(usuarioId);
    case "concluidos":
      return Boolean(item.concluida);
    default:
      return false;
  }
}

/** Busca por título, notas, local, etiquetas e subtarefas (sem acento e sem maiúscula). */
export function combinaBusca(item: ItemAgenda, termo: string): boolean {
  const t = dobrar(termo).trim();
  if (!t) return true;
  const texto = [item.titulo, item.notas, item.local, ...(item.etiquetas || []), ...(item.subtarefas || []).map((s) => s.titulo)]
    .map(dobrar)
    .join(" ");
  return t.split(/\s+/).every((parte) => texto.includes(parte.replace(/^#/, "")));
}

type Cmp = (a: ItemAgenda, b: ItemAgenda) => number;
const porData: Cmp = (a, b) => {
  if (Boolean(a.data) !== Boolean(b.data)) return a.data ? -1 : 1;
  if (a.data !== b.data) return (a.data ?? "") < (b.data ?? "") ? -1 : 1;
  if ((a.hora || "") !== (b.hora || "")) return (a.hora || "") < (b.hora || "") ? -1 : 1;
  return 0;
};
const porPrioridade: Cmp = (a, b) => (PESO_PRIORIDADE[b.prioridade ?? ""] ?? 2) - (PESO_PRIORIDADE[a.prioridade ?? ""] ?? 2);
const porCriacao: Cmp = (a, b) => String(a.criadoEm || "").localeCompare(String(b.criadoEm || ""));
const porManual: Cmp = (a, b) => (a.ordem ?? Infinity) - (b.ordem ?? Infinity) || porCriacao(a, b);
const porTitulo: Cmp = (a, b) => String(a.titulo).localeCompare(String(b.titulo), "pt-BR", { sensitivity: "base" });

/** Comparador da ordenação escolhida. Concluídos: o mais recente primeiro. */
export function comparador(ordenacao = "data"): Cmp {
  const tabela: Record<string, Cmp[]> = {
    manual: [porManual],
    data: [porData, porPrioridade, porCriacao],
    criacao: [porCriacao],
    prioridade: [porPrioridade, porData, porCriacao],
    titulo: [porTitulo, porCriacao],
  };
  const base = tabela[ordenacao] || [porData, porPrioridade, porCriacao];
  return (a, b) => {
    if (a.concluida !== b.concluida) return a.concluida ? 1 : -1;
    if (a.concluida && b.concluida) return String(b.concluidaEm || "").localeCompare(String(a.concluidaEm || ""));
    for (const f of base) {
      const r = f(a, b);
      if (r) return r;
    }
    return 0;
  };
}
export const comparar = comparador("data");

export type Visao = {
  automatica?: string;
  listaId?: string;
  busca?: string;
  mostrarConcluidos?: boolean;
  ordenacao?: string;
  usuarioId?: string;
};

/** Itens de uma visão: lista automática (chave) ou lista do usuário (listaId), busca e concluídos ("Mostrar" do Lembretes). */
export function filtrar<T extends ItemAgenda>(itens: T[], v: Visao = {}, agora: Date = new Date()): T[] {
  const { automatica = "", listaId = "", busca = "", mostrarConcluidos = false, ordenacao = "data", usuarioId = "" } = v;
  const naVisao = (i: T) => {
    if (listaId) return i.listaId === listaId && (mostrarConcluidos || !i.concluida);
    if (automatica === "concluidos") return Boolean(i.concluida);
    return naLista(i, automatica || "todos", agora, usuarioId) || (mostrarConcluidos && Boolean(i.concluida) && automatica === "todos");
  };
  return itens.filter((i) => naVisao(i) && combinaBusca(i, busca)).sort(comparador(listaId ? ordenacao : "data"));
}

/** Quantos compromissos há em cada lista automática. */
export function contagens(itens: ItemAgenda[], agora: Date = new Date(), usuarioId = ""): Record<string, number> {
  return Object.fromEntries(LISTAS_AUTOMATICAS.map(([chave]) => [chave, itens.filter((i) => naLista(i, chave, agora, usuarioId)).length]));
}

export function progresso(item: ItemAgenda): { feitas: number; total: number } {
  const subs = item.subtarefas || [];
  return { feitas: subs.filter((s) => s.concluida).length, total: subs.length };
}

/**
 * Grupos com título, como no Lembretes:
 * - Para hoje: Atrasados, Dia todo, Manhã, Tarde, Noite;
 * - Programados: Atrasados, Hoje, Amanhã, os dias da semana, o resto do mês e os meses seguintes.
 * Devolve [{ titulo, itens }] sem grupos vazios.
 */
export function agrupar<T extends ItemAgenda>(itens: T[], chave: string, agora: Date = new Date()): { titulo: string; itens: T[] }[] {
  const hoje = isoData(agora);
  const grupos = new Map<string, T[]>();
  const por = (t: string, i: T) => {
    const g = grupos.get(t);
    if (g) g.push(i);
    else grupos.set(t, [i]);
  };
  if (chave === "hoje") {
    for (const i of itens) {
      if ((i.data ?? "") < hoje) por("Atrasados", i);
      else if (!i.hora) por("Dia todo", i);
      else {
        const m = minutos(i.hora);
        por(m < 720 ? "Manhã" : m < 1080 ? "Tarde" : "Noite", i);
      }
    }
    return ["Atrasados", "Dia todo", "Manhã", "Tarde", "Noite"]
      .filter((t) => grupos.has(t))
      .map((t) => ({ titulo: t, itens: grupos.get(t) ?? [] }));
  }
  if (chave === "programados") {
    const ordem: string[] = [];
    for (const i of itens) {
      const data = i.data ?? "";
      const dif = diasEntre(hoje, data);
      let t: string;
      if (dif < 0) t = "Atrasados";
      else if (dif === 0) t = "Hoje";
      else if (dif === 1) t = "Amanhã";
      else if (dif < 7) t = rotuloData(data, agora);
      else if (data.slice(0, 7) === hoje.slice(0, 7)) t = "Restante de " + MESES[+hoje.slice(5, 7) - 1];
      else t = tituloMes(data);
      if (!grupos.has(t)) ordem.push(t);
      por(t, i);
    }
    return ordem.map((t) => ({ titulo: t, itens: grupos.get(t) ?? [] }));
  }
  return [{ titulo: "", itens }];
}

/* ---------- Repetição ---------- */

/** Datas do compromisso entre ini e fim (inclusive), contando as repetições futuras. */
export function ocorrencias(
  item: ItemAgenda,
  ini: string,
  fim: string,
  limite = 500,
): { data: string; hora: string; original: boolean }[] {
  if (!item.data) return [];
  const saida: { data: string; hora: string; original: boolean }[] = [];
  let atual: { data: string; hora: string } | null = { data: item.data, hora: item.hora ?? "" };
  const copia = temRepeticao(item) ? { ...item, repeticao: { ...(item.repeticao as Repeticao) } } : null;
  for (let n = 0; atual && atual.data <= fim && n < limite; n++) {
    if (atual.data >= ini) saida.push({ data: atual.data, hora: atual.hora, original: n === 0 });
    if (!copia || item.concluida) break;
    // De hora em hora: no calendário, uma marca por dia basta.
    if (copia.repeticao.tipo === "hora") break;
    const p = proxima(copia, atual);
    copia.repeticao.feitas = (copia.repeticao.feitas || 0) + 1;
    atual = p ? { data: p.data, hora: p.hora ?? "" } : null;
  }
  return saida;
}

/** Texto curto da repetição ("Toda semana", "A cada 2 semanas: seg, qua"…). */
export function resumoRepeticao(r: Repeticao | null | undefined): string {
  if (!r || !r.tipo || r.tipo === "nunca") return "";
  let t: string = (REPETICOES.find(([k]) => k === r.tipo) || ["", ""])[1];
  if (r.tipo === "personalizada") {
    const n = Math.max(1, +(r.intervalo ?? 1) || 1);
    const tabela: Record<string, [string, string]> = {
      dia: ["dia", "dias"],
      semana: ["semana", "semanas"],
      mes: ["mês", "meses"],
      ano: ["ano", "anos"],
    };
    const nomes = tabela[r.unidade || "semana"] ?? ["semana", "semanas"];
    t = n === 1 ? "Todo " + (r.unidade === "semana" || !r.unidade ? "semana" : nomes[0]) : "A cada " + n + " " + nomes[1];
    if (t === "Todo semana") t = "Toda semana";
    if ((r.unidade || "semana") === "semana" && r.diasSemana && r.diasSemana.length)
      t +=
        ": " +
        r.diasSemana
          .slice()
          .sort()
          .map((d) => (DIAS_CURTOS[d] ?? "").toLowerCase())
          .join(", ");
  }
  const f = r.fim || {};
  if (f.tipo === "data" && f.data) t += ", até " + dataCurta(f.data);
  if (f.tipo === "vezes" && f.vezes) t += ", " + f.vezes + " vez(es)";
  return t;
}

/* ---------- Alerta ---------- */

/** Momento do alerta (Date) ou null. A soneca (adiadoPara) vale no lugar do alerta. */
export function momentoAlerta(item: ItemAgenda): Date | null {
  if (item.concluida || !item.data) return null;
  if (item.adiadoPara) return new Date(item.adiadoPara);
  if (item.alerta === null || item.alerta === undefined || item.alerta === "") return null;
  const [a, m, d] = item.data.split("-").map(Number);
  const h = item.hora || HORA_ALERTA_DIA_TODO;
  return new Date(a ?? 1970, (m ?? 1) - 1, d ?? 1, +h.slice(0, 2), +h.slice(3, 5) - Number(item.alerta));
}

/* ---------- Localização ---------- */

type Ponto = { lat: number; lng: number };
/** Distância em metros entre dois pontos { lat, lng } (fórmula de haversine). */
export function distancia(a: Ponto, b: Ponto): number {
  const r = 6371000;
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}
/**
 * Aviso por lugar, como o "Personalizado" do iPhone: dispara ao cruzar o raio no sentido escolhido.
 * antes: estava dentro? (undefined = primeira leitura: não dispara, como no iPhone). Devolve { dentro, disparar }.
 */
export function cruzouLugar(item: ItemAgenda, posicao: Ponto, antes: boolean | undefined): { dentro: boolean | undefined; disparar: boolean } {
  const loc = item.localizacao;
  if (item.concluida || !temPonto(loc) || !loc.aviso) return { dentro: antes, disparar: false };
  const dentro = distancia(loc, posicao) <= (Number(loc.raio) || 200);
  const disparar = antes !== undefined && antes !== dentro && (loc.aviso === "entrar" ? dentro : !dentro);
  return { dentro, disparar };
}

/* ---------- Avaliação ---------- */
// Quem avalia, quando e o que cada um vê: regra única (podeAvaliar, comparativo). Aqui só o texto da nota.
export const NIVEIS = ["Muito abaixo do esperado", "Abaixo do esperado", "Como esperado", "Acima do esperado", "Muito acima do esperado"];
export function textoNota(tipo: string, v: number): string {
  if (tipo === "estrelas") return "★".repeat(v) + "☆".repeat(5 - v) + " (" + v + "/5)";
  if (tipo === "niveis") return NIVEIS[v - 1] || "";
  if (tipo === "nps") return v + "/10";
  if (tipo === "feito") return v ? "Feito" : "Não feito";
  return "";
}

/* ---------- Escrever do jeito que se fala ---------- */

const DIAS_FALADOS: [string, number][] = [
  ["domingo", 0],
  ["segunda", 1],
  ["terca", 2],
  ["quarta", 3],
  ["quinta", 4],
  ["sexta", 5],
  ["sabado", 6],
];

/**
 * Entende data, hora, prioridade e etiquetas escritas no título, como o Lembretes:
 * "Ligar para o contador amanhã às 10 #financeiro !" → título "Ligar para o contador", amanhã 10:00, etiqueta financeiro, prioridade
 * Alta. Hora sem dia: hoje (ou amanhã, se a hora já passou).
 */
export function interpretar(
  texto: string,
  agora: Date = new Date(),
): { titulo: string; data: string; hora: string; etiquetas: string[]; prioridade: string } {
  let t = " " + String(texto || "") + " ";
  const hoje = isoData(agora);
  const saida = { titulo: "", data: "", hora: "", etiquetas: [] as string[], prioridade: "" };
  const tirar = (re: RegExp, f: (m: string[]) => void) => {
    t = t.replace(re, (...m: unknown[]) => {
      f(m.filter((x): x is string => typeof x === "string" || x === undefined).map((x) => x ?? "") as string[]);
      return " ";
    });
  };

  tirar(/\s#([\p{L}\p{N}_-]+)/gu, (m) => saida.etiquetas.push(m[1] ?? ""));
  tirar(/\s(!{1,3})(?=\s)/g, (m) => {
    saida.prioridade = (m[1] ?? "").length > 1 ? "muito-alta" : "alta";
  });

  // Hora
  tirar(/\s(?:(?:[àa]s?|ao)\s+)?(meio[- ]dia|meia[- ]noite)(?=\s)/giu, (m) => {
    saida.hora = /dia/i.test(m[1] ?? "") ? "12:00" : "00:00";
  });
  tirar(/\s(?:[àa]s?\s+)?([01]?\d|2[0-3])(?::|h)([0-5]\d)?(?:min)?(?=\s)/giu, (m) => {
    saida.hora = doisDigitos(+(m[1] ?? 0)) + ":" + (m[2] || "00");
  });
  tirar(/\s[àa]s?\s+([01]?\d|2[0-3])(?=\s)/giu, (m) => {
    saida.hora = doisDigitos(+(m[1] ?? 0)) + ":00";
  });
  tirar(/\s(?:de|pela|à|a)\s+(manh[ãa]|tarde|noite)(?=\s)/giu, (m) => {
    const tabela: Record<string, string> = { manha: "09:00", tarde: "15:00", noite: "19:00" };
    if (!saida.hora) saida.hora = tabela[dobrar(m[1])] ?? "";
  });

  // Data
  tirar(/\s(?:depois\s+de\s+amanh[ãa])(?=\s)/giu, () => {
    saida.data = somarDias(hoje, 2);
  });
  tirar(/\s(?:amanh[ãa])(?=\s)/giu, () => {
    saida.data = somarDias(hoje, 1);
  });
  tirar(/\s(?:hoje)(?=\s)/giu, () => {
    saida.data = hoje;
  });
  tirar(/\s(?:semana\s+que\s+vem|pr[óo]xima\s+semana)(?=\s)/giu, () => {
    saida.data = somarDias(hoje, 7);
  });
  tirar(/\s(?:m[êe]s\s+que\s+vem|pr[óo]ximo\s+m[êe]s)(?=\s)/giu, () => {
    saida.data = somarMeses(hoje, 1);
  });
  tirar(/\s(?:(?:no|na|n[ao]\s+pr[óo]xim[ao])\s+)?(domingo|segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado)(?:-feira)?(?=\s)/giu, (m) => {
    const alvo = (DIAS_FALADOS.find(([n]) => n === dobrar(m[1])) ?? ["", 0])[1];
    let dif = (alvo - diaDaSemana(hoje) + 7) % 7;
    if (dif === 0) dif = 7;
    saida.data = somarDias(hoje, dif);
  });
  tirar(/\s(?:(?:no\s+)?dia\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\s)/gu, (m) => {
    const ano = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : +hoje.slice(0, 4);
    let iso = ano + "-" + doisDigitos(+(m[2] ?? 0)) + "-" + doisDigitos(+(m[1] ?? 0));
    if (!m[3] && dataValida(iso) && iso < hoje) iso = ano + 1 + iso.slice(4);
    if (dataValida(iso)) saida.data = iso;
  });
  tirar(/\s(?:no\s+)?dia\s+(\d{1,2})(?=\s)/giu, (m) => {
    const d = +(m[1] ?? 0);
    let iso = hoje.slice(0, 8) + doisDigitos(d);
    if (!dataValida(iso) || iso < hoje) iso = somarMeses(hoje.slice(0, 8) + "01", 1).slice(0, 8) + doisDigitos(d);
    if (dataValida(iso)) saida.data = iso;
  });

  if (saida.hora && !saida.data) saida.data = saida.hora > horaAgora(agora) ? hoje : somarDias(hoje, 1);
  saida.titulo = t
    .replace(/\s+/g, " ")
    .replace(/\s+(?:de|às|as|à|a|no|na|para|em|,)$/i, "")
    .trim();
  if (!saida.titulo) saida.titulo = String(texto || "").trim();
  return saida;
}

/* ---------- Calendário ---------- */

export const semana = (iso: string) => {
  const ini = inicioDaSemana(iso);
  return [0, 1, 2, 3, 4, 5, 6].map((n) => somarDias(ini, n));
};
/** 6 semanas (42 dias) que cobrem o mês do dia informado. */
export function gradeDoMes(iso: string): string[] {
  const primeiro = iso.slice(0, 8) + "01";
  const ini = inicioDaSemana(primeiro);
  return Array.from({ length: 42 }, (_, n) => somarDias(ini, n));
}
/** Mapa dia → ocorrências entre ini e fim, com as repetições (a ocorrência futura aparece no calendário, como no iPhone). */
export function porDia<T extends ItemAgenda>(itens: T[], ini: string, fim: string): Map<string, Ocorrencia<T>[]> {
  const mapa = new Map<string, Ocorrencia<T>[]>();
  for (const item of itens) {
    for (const o of ocorrencias(item, ini, fim)) {
      const lista = mapa.get(o.data) ?? [];
      if (!mapa.has(o.data)) mapa.set(o.data, lista);
      const dur = item.hora && item.horaFim ? minutos(item.horaFim) - minutos(item.hora) : 0;
      lista.push({
        item,
        data: o.data,
        hora: o.hora,
        horaFim: o.hora && dur ? paraHora(Math.min(1439, minutos(o.hora) + dur)) : "",
        original: o.original,
      });
    }
  }
  mapa.forEach((l) =>
    l.sort(
      (a, b) =>
        Number(Boolean(a.item.concluida)) - Number(Boolean(b.item.concluida)) ||
        ((a.hora || "") < (b.hora || "") ? -1 : (a.hora || "") > (b.hora || "") ? 1 : porPrioridade(a.item, b.item)),
    ),
  );
  return mapa;
}
/** Compromissos de um dia (com repetições), em ordem. */
export const doDia = <T extends ItemAgenda>(itens: T[], iso: string): T[] => (porDia(itens, iso, iso).get(iso) || []).map((o) => o.item);

/** Distribui os blocos com hora de um dia em colunas para não se sobreporem (grade de horas). Sem término = 30 min. */
export function blocosDoDia<T extends ItemAgenda>(ocorrenciasDoDia: Ocorrencia<T>[]): Bloco<T>[] {
  const blocos: Bloco<T>[] = ocorrenciasDoDia
    .filter((o) => o.hora)
    .map((o) => {
      const ini = minutos(o.hora);
      return { ...o, ini, fim: Math.max(ini + 30, o.horaFim ? minutos(o.horaFim) : ini + 30), coluna: 0, colunas: 1 };
    })
    .sort((a, b) => a.ini - b.ini || b.fim - a.fim);
  let grupo: Bloco<T>[] = [];
  let fimGrupo = -1;
  const fechar = () => {
    const n = Math.max(1, ...grupo.map((b) => b.coluna + 1));
    for (const b of grupo) b.colunas = n;
    grupo = [];
  };
  for (const b of blocos) {
    if (b.ini >= fimGrupo && grupo.length) fechar();
    const usadas = grupo.filter((g) => g.fim > b.ini).map((g) => g.coluna);
    let c = 0;
    while (usadas.includes(c)) c++;
    b.coluna = c;
    grupo.push(b);
    fimGrupo = Math.max(fimGrupo, b.fim);
  }
  if (grupo.length) fechar();
  return blocos;
}

/* ---------- Texto ---------- */

export const dataCurta = (iso: string | undefined) => (iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(2, 4) : "");
/** "Hoje", "Amanhã", "Ontem", o dia da semana (nos próximos 6 dias) ou DD/MM/AA. */
export function rotuloData(iso: string | undefined, agora: Date = new Date()): string {
  if (!iso) return "";
  const hoje = isoData(agora);
  if (iso === hoje) return "Hoje";
  if (iso === somarDias(hoje, 1)) return "Amanhã";
  if (iso === somarDias(hoje, -1)) return "Ontem";
  if (iso > hoje && iso <= somarDias(hoje, 6)) {
    const n = DIAS_LONGOS[diaDaSemana(iso)] ?? "";
    return (n[0] ?? "").toUpperCase() + n.slice(1);
  }
  return dataCurta(iso);
}
export const quando = (item: ItemAgenda, agora?: Date) =>
  item.data ? rotuloData(item.data, agora) + (item.hora ? " · " + item.hora + (item.horaFim ? "–" + item.horaFim : "") : "") : "";
const nomeMes = (iso: string) => MESES[+iso.slice(5, 7) - 1] ?? "";
export const tituloMes = (iso: string) => {
  const m = nomeMes(iso);
  return (m[0] ?? "").toUpperCase() + m.slice(1) + " de " + iso.slice(0, 4);
};
export function tituloDia(iso: string): string {
  const d = DIAS_LONGOS[diaDaSemana(iso)] ?? "";
  return (d[0] ?? "").toUpperCase() + d.slice(1) + ", " + +iso.slice(8, 10) + " de " + nomeMes(iso);
}
export function tituloSemana(iso: string): string {
  const s = semana(iso);
  const a = s[0] ?? iso;
  const b = s[6] ?? iso;
  if (a.slice(0, 7) === b.slice(0, 7)) return +a.slice(8, 10) + " a " + +b.slice(8, 10) + " de " + nomeMes(b);
  return +a.slice(8, 10) + " de " + nomeMes(a) + " a " + +b.slice(8, 10) + " de " + nomeMes(b);
}
