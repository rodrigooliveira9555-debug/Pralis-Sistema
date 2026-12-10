// Ponto (DP bloco 10): previsto × realizado × ajustado de um colaborador num dia. Regra pura (a tela e o servidor usam a mesma).
// Fontes: ESP §5 (três linhas por dia; encaixe pela proximidade; "sem marcação"; o ajustado é uma camada separada e o realizado nunca
// muda; tolerância 5 min por marcação e 10 no dia) e PLT §4.6 (encaixe: cada batida vai para a posição livre mais próxima, na ordem
// cronológica; o exemplo 06:00·09:00·09:30·15:00 × 09:05·09:32·15:03 dá "sem marcação·09:05·09:32·15:03" e o dia fica AMBÍGUO).
// Ambíguo (D2, Marco 10/12/2026) = o número de batidas difere do de posições: o encaixe é só sugestão até alguém ajustar.
// Só horas: nenhuma conta de dinheiro nem de hora extra (10.7 fica fora). Turno que passa da meia-noite e 12x36 não são calculados.

import type { Cobertura } from "./ponto-cobertura.ts";

export type Posicao = 1 | 2 | 3 | 4;
export const ROTULO_POSICAO: Record<Posicao, string> = { 1: "Entrada", 2: "Saída intervalo", 3: "Volta intervalo", 4: "Saída" };

/** O horário do posto como o servidor o guarda (tabela horarios). */
export type HorarioDoPosto = {
  nome: string;
  escala: string | null;
  diasSemana: number[];
  entrada: string | null;
  saida: string | null;
  intervaloInicio: string | null;
  intervaloMin: number | null;
  porDia: Record<string, unknown>;
};

export type Previsto =
  | { tipo: "trabalho"; posicoes: { posicao: Posicao; hora: string }[] }
  | { tipo: "folga" }
  | { tipo: "sem_horario"; motivo: string }
  | { tipo: "nao_calculado"; motivo: string };

export const minutosDe = (hora: string): number => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
export const horaDe = (min: number): string =>
  String(Math.floor(min / 60) % 24).padStart(2, "0") + ":" + String(min % 60).padStart(2, "0");
const ehHora = (v: unknown): v is string => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d/.test(v);

/** Dia da semana (0 = domingo) de "AAAA-MM-DD". */
export const diaDaSemana = (dia: string): number => new Date(dia + "T12:00:00Z").getUTCDay();

/** O que o horário do posto previa no dia. */
export function previstoDoDia(h: HorarioDoPosto | null, dia: string): Previsto {
  if (!h) return { tipo: "sem_horario", motivo: "Sem posto ou o posto não tem horário." };
  if (h.escala === "12x36") return { tipo: "nao_calculado", motivo: "Escala 12x36: a regra de contagem ainda não foi definida." };
  const dow = diaDaSemana(dia);
  if (!h.diasSemana.includes(dow)) return { tipo: "folga" };
  const proprio = h.porDia[String(dow)];
  const base = proprio && typeof proprio === "object" ? (proprio as Record<string, unknown>) : {};
  const entrada = ehHora(base["entrada"]) ? base["entrada"] : h.entrada;
  const saida = ehHora(base["saida"]) ? base["saida"] : h.saida;
  const ini = ehHora(base["intervaloInicio"]) ? base["intervaloInicio"] : h.intervaloInicio;
  const minIntervalo = typeof base["intervaloMin"] === "number" ? (base["intervaloMin"] as number) : h.intervaloMin;
  if (!entrada || !saida) return { tipo: "sem_horario", motivo: `O horário ${h.nome} não tem entrada e saída.` };
  const e = minutosDe(entrada);
  const s = minutosDe(saida);
  if (s <= e) return { tipo: "nao_calculado", motivo: "Turno que passa da meia-noite: ainda não calculado." };
  const posicoes: { posicao: Posicao; hora: string }[] = [{ posicao: 1, hora: entrada.slice(0, 5) }];
  if (ini && minIntervalo && minIntervalo > 0) {
    const i = minutosDe(ini);
    if (i > e && i + minIntervalo < s) {
      posicoes.push({ posicao: 2, hora: horaDe(i) }, { posicao: 3, hora: horaDe(i + minIntervalo) });
    }
  }
  posicoes.push({ posicao: 4, hora: saida.slice(0, 5) });
  return { tipo: "trabalho", posicoes };
}

/**
 * Encaixe (PLT §4.6.3): atribui as batidas às posições na ordem cronológica, cada uma no máximo uma vez, com o maior número possível
 * de pares e, entre esses, a menor soma das distâncias. Devolve, para cada batida (pela ordem dada), o índice da posição ou -1.
 */
export function encaixar(batidas: number[], posicoes: number[]): number[] {
  const nb = batidas.length;
  const np = posicoes.length;
  const SOBRA = 100_000; // batida sem posição só quando faltam posições
  const custo: number[][] = Array.from({ length: nb + 1 }, () => new Array<number>(np + 1).fill(Infinity));
  const veio: number[][] = Array.from({ length: nb + 1 }, () => new Array<number>(np + 1).fill(0));
  custo[0]![0] = 0;
  for (let i = 0; i <= nb; i++) {
    for (let j = 0; j <= np; j++) {
      const c = custo[i]![j]!;
      if (c === Infinity) continue;
      // 1 = par (batida i com posição j); 2 = posição j fica vazia; 3 = batida i sobra. Empate: o par primeiro.
      if (i < nb && j < np) {
        const v = c + Math.abs(batidas[i]! - posicoes[j]!);
        if (v < custo[i + 1]![j + 1]!) [custo[i + 1]![j + 1], veio[i + 1]![j + 1]] = [v, 1];
      }
      if (j < np && c < custo[i]![j + 1]!) [custo[i]![j + 1], veio[i]![j + 1]] = [c, 2];
      if (i < nb && c + SOBRA < custo[i + 1]![j]!) [custo[i + 1]![j], veio[i + 1]![j]] = [c + SOBRA, 3];
    }
  }
  const destino = new Array<number>(nb).fill(-1);
  let i = nb;
  let j = np;
  while (i > 0 || j > 0) {
    const v = veio[i]![j];
    if (v === 1) destino[--i] = --j;
    else if (v === 2) j--;
    else i--;
  }
  return destino;
}

// ---------- O dia ----------

export type OrigemPonto = "exemplo" | "relogio";
export type BatidaDoDia = { id: string; hora: string; nsr: number; origem: OrigemPonto };
export type TipoAjuste = "batida" | "sem_marcacao" | "horario_informado" | "automatico";
export type AjusteDoDia = {
  id: string;
  posicao: Posicao;
  tipo: TipoAjuste;
  batidaId: string | null;
  hora: string | null;
  motivo: string;
  porNome: string;
  criadoEm: string;
};

export type EstadoPosicao =
  | "ok"
  | "fora"
  | "sem_marcacao"
  | "ajuste_batida"
  | "ajuste_sem_marcacao"
  | "ajuste_informado"
  /** Depois da hora em que o arquivo foi gerado (ou sem arquivo para o dia): ainda não dá para dizer se bateu. */
  | "aguardando";

export type PosicaoDoDia = {
  posicao: Posicao;
  previsto: string;
  /** Hora que ficou na linha ajustada (batida encaixada, batida escolhida no ajuste ou horário informado); null = sem marcação. */
  hora: string | null;
  batidaId: string | null;
  /** Minutos da batida menos o previsto (só com batida). */
  diferenca: number | null;
  estado: EstadoPosicao;
  /** O ajuste que vale nesta posição (o mais novo; "voltar ao automático" desfaz). */
  ajuste: AjusteDoDia | null;
};

export type SituacaoDia =
  | "ok"
  | "ajustado"
  | "fora_tolerancia"
  | "ambiguo"
  | "sem_marcacao"
  | "batida_na_folga"
  | "sem_horario"
  | "folga"
  | "aguardando"
  | "nao_calculado";

export const ROTULO_SITUACAO: Record<SituacaoDia, string> = {
  ok: "Dentro da tolerância",
  ajustado: "Ajustado",
  fora_tolerancia: "Fora da tolerância",
  ambiguo: "Ambíguo",
  sem_marcacao: "Sem marcação",
  batida_na_folga: "Batida na folga",
  sem_horario: "Sem posto ou horário",
  folga: "Folga",
  aguardando: "Aguardando arquivo",
  nao_calculado: "Não calculado"
};

/** Situações que entram na lista de pendências do dia (10.6). O prazo para justificar ainda não existe (pergunta R1 ao Rodrigo). */
export const PENDENTES: readonly SituacaoDia[] = ["fora_tolerancia", "ambiguo", "sem_marcacao", "batida_na_folga", "sem_horario"];

export type Tolerancias = { marcacaoMin: number; diaMin: number };

export type DiaCalculado = {
  situacao: SituacaoDia;
  pendente: boolean;
  motivo: string | null;
  posicoes: PosicaoDoDia[];
  /** Batidas que não ficaram em nenhuma posição (sobraram). */
  sobras: BatidaDoDia[];
};

/** O último ajuste de cada posição (por criadoEm, depois por id); "automatico" anula. */
export function ajustesQueValem(ajustes: AjusteDoDia[]): Map<Posicao, AjusteDoDia> {
  const ordem = [...ajustes].sort((a, b) => a.criadoEm.localeCompare(b.criadoEm) || a.id.localeCompare(b.id));
  const vale = new Map<Posicao, AjusteDoDia>();
  for (const a of ordem) {
    if (a.tipo === "automatico") vale.delete(a.posicao);
    else vale.set(a.posicao, a);
  }
  return vale;
}

/**
 * Calcula o dia. `cobertura` (ponto-cobertura.ts): sem arquivo para o dia da pessoa, a posição sem batida fica "aguardando", não "sem
 * marcação"; com o arquivo gerado no próprio dia, só as posições previstas depois da geração ficam aguardando.
 */
export function calcularDia(
  previsto: Previsto,
  batidasBrutas: BatidaDoDia[],
  ajustes: AjusteDoDia[],
  tol: Tolerancias,
  cobertura: Cobertura
): DiaCalculado {
  const batidas = [...batidasBrutas].sort((a, b) => a.hora.localeCompare(b.hora) || a.nsr - b.nsr);
  if (previsto.tipo !== "trabalho") {
    if (previsto.tipo === "folga") {
      return batidas.length
        ? { situacao: "batida_na_folga", pendente: true, motivo: "Há batida num dia de folga do horário.", posicoes: [], sobras: batidas }
        : { situacao: "folga", pendente: false, motivo: null, posicoes: [], sobras: [] };
    }
    if (previsto.tipo === "nao_calculado") {
      return { situacao: "nao_calculado", pendente: false, motivo: previsto.motivo, posicoes: [], sobras: batidas };
    }
    return batidas.length
      ? { situacao: "sem_horario", pendente: true, motivo: previsto.motivo, posicoes: [], sobras: batidas }
      : { situacao: "sem_horario", pendente: false, motivo: previsto.motivo, posicoes: [], sobras: [] };
  }

  const prev = previsto.posicoes;
  // Posição prevista depois do que o arquivo cobre: sem batida, aguarda (não é pendência).
  const aguardaDepois = !cobertura.coberto ? -1 : cobertura.ate === null ? null : minutosDe(cobertura.ate);
  // Com a tolerância: saída prevista às 12:00 e arquivo gerado às 12:03 ainda pode ter a batida das 12:04 no próximo arquivo.
  const aguarda = (hora: string) => aguardaDepois !== null && minutosDe(hora) + tol.marcacaoMin > aguardaDepois;
  const motivoAguarda = cobertura.coberto
    ? `O arquivo foi gerado às ${cobertura.ate}: o resto do dia aguarda o próximo arquivo.`
    : "Nenhum arquivo importado cobre este dia.";
  const vale = ajustesQueValem(ajustes.filter((a) => prev.some((p) => p.posicao === a.posicao)));
  // Batida escolhida num ajuste sai do encaixe automático (fica só onde o ajuste pôs).
  const presas = new Set([...vale.values()].filter((a) => a.tipo === "batida").map((a) => a.batidaId));
  const livres = batidas.filter((b) => !presas.has(b.id));
  const posLivres = prev.filter((p) => !vale.has(p.posicao));
  const destino = encaixar(
    livres.map((b) => minutosDe(b.hora)),
    posLivres.map((p) => minutosDe(p.hora))
  );
  const auto = new Map<Posicao, BatidaDoDia>();
  const sobras: BatidaDoDia[] = [];
  livres.forEach((b, i) => (destino[i]! >= 0 ? auto.set(posLivres[destino[i]!]!.posicao, b) : sobras.push(b)));

  let somaDif = 0;
  const posicoes: PosicaoDoDia[] = prev.map((p) => {
    const a = vale.get(p.posicao) ?? null;
    const base = { posicao: p.posicao, previsto: p.hora, ajuste: a };
    if (a?.tipo === "batida") {
      const b = batidas.find((x) => x.id === a.batidaId);
      const dif = b ? minutosDe(b.hora) - minutosDe(p.hora) : null;
      return { ...base, hora: b?.hora ?? null, batidaId: b?.id ?? null, diferenca: dif, estado: "ajuste_batida" as const };
    }
    if (a?.tipo === "sem_marcacao") return { ...base, hora: null, batidaId: null, diferenca: null, estado: "ajuste_sem_marcacao" as const };
    if (a?.tipo === "horario_informado") {
      return { ...base, hora: a.hora, batidaId: null, diferenca: null, estado: "ajuste_informado" as const };
    }
    const b = auto.get(p.posicao);
    if (!b) return { ...base, hora: null, batidaId: null, diferenca: null, estado: aguarda(p.hora) ? ("aguardando" as const) : ("sem_marcacao" as const) };
    const dif = minutosDe(b.hora) - minutosDe(p.hora);
    somaDif += Math.abs(dif);
    return { ...base, hora: b.hora, batidaId: b.id, diferenca: dif, estado: Math.abs(dif) > tol.marcacaoMin ? ("fora" as const) : ("ok" as const) };
  });

  const ajustou = vale.size > 0;
  const tudoAjustado = vale.size === prev.length;
  const semBatidaAberta = posicoes.some((p) => p.estado === "sem_marcacao");
  const foraAberta = posicoes.some((p) => p.estado === "fora");
  const aguardando = posicoes.filter((p) => p.estado === "aguardando").length;
  const esperadas = prev.length - aguardando;
  if (!batidas.length && !ajustou) {
    return esperadas > 0
      ? { situacao: "sem_marcacao", pendente: true, motivo: "Dia de trabalho sem nenhuma batida.", posicoes, sobras }
      : { situacao: "aguardando", pendente: false, motivo: motivoAguarda, posicoes, sobras };
  }
  if ((sobras.length && !tudoAjustado) || (semBatidaAberta && batidasBrutas.length !== esperadas)) {
    const motivo =
      batidas.length < prev.length
        ? `${batidas.length} batida(s) para ${prev.length} posições: confira qual posição ficou sem marcação.`
        : `${batidas.length} batida(s) para ${prev.length} posições: sobrou batida.`;
    return { situacao: "ambiguo", pendente: true, motivo, posicoes, sobras };
  }
  if (semBatidaAberta) return { situacao: "sem_marcacao", pendente: true, motivo: "Posição sem batida.", posicoes, sobras };
  if (foraAberta) {
    return { situacao: "fora_tolerancia", pendente: true, motivo: `Marcação a mais de ${tol.marcacaoMin} min do previsto.`, posicoes, sobras };
  }
  if (somaDif > tol.diaMin) {
    return { situacao: "fora_tolerancia", pendente: true, motivo: `As diferenças do dia somam ${somaDif} min (tolerância ${tol.diaMin}).`, posicoes, sobras };
  }
  if (aguardando) return { situacao: "aguardando", pendente: false, motivo: motivoAguarda, posicoes, sobras };
  return { situacao: ajustou ? "ajustado" : "ok", pendente: false, motivo: null, posicoes, sobras };
}
