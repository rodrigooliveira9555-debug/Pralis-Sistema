/*
 * Configurações → Empresa → Horários Empresa — regras puras (27/11/2026, pedido do Washington, a partir do esboço dele). Fonte única desde a
 * migração para React (entrega 20, 21/12/2026): a tela nova e o servidor usam este arquivo, e o site antigo (Caixa, Horários dos Caixas,
 * Organograma e Feriados) usa a cópia gerada dist/acessos/horarios-empresa-dominio.js (servidor/scripts/gerar-regras-horarios-empresa.mjs),
 * testada em tests/horarios-empresa-dominio.cjs.
 * O quadro é: DIAS (Segunda a Domingo e Feriado) × TURNOS (Manhã, Tarde e Funcionamento); cada célula é uma faixa { abre, fecha } em HH:MM.
 * Guardado em cicluz-compras-v1.horariosEmpresa = { version: 1, dias: { '1': { m, t, f }, … 'feriado': { m, t, f } }, atualizadoEm }:
 * coleção opcional (sem migração). Faixa vazia = sem horário nesse turno; só abrir ou só fechar preenchido não vale.
 * Fechar antes de abrir quer dizer "no dia seguinte" (mesma leitura do VND - Horário de Funcionamento). Nenhuma outra regra foi
 * inventada: o sistema NÃO confere se Manhã e Tarde cabem no Funcionamento, nem calcula um turno a partir dos outros (PROJECT_BRAIN/11, P-55).
 */

/** [chave, letra do esboço, nome]. A chave é o dia da semana do JavaScript (0 = domingo) ou "feriado" (a mesma do VND - Horário de Funcionamento). */
export const DIAS = [
  ["1", "S", "Segunda-feira"],
  ["2", "T", "Terça-feira"],
  ["3", "Q", "Quarta-feira"],
  ["4", "Q", "Quinta-feira"],
  ["5", "S", "Sexta-feira"],
  ["6", "S", "Sábado"],
  ["0", "D", "Domingo"],
  ["feriado", "F", "Feriado"]
] as const;
/** [chave, letra do esboço, nome]. */
export const TURNOS = [
  ["m", "M", "Manhã"],
  ["t", "T", "Tarde"],
  ["f", "F", "Funcionamento"]
] as const;
export const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export type Faixa = { abre: string; fecha: string };
export type Dia = { m: Faixa; t: Faixa; f: Faixa };
export type Quadro = { version: 1; dias: Record<string, Dia>; atualizadoEm?: string };
type Turno = (typeof TURNOS)[number][0];

const faixaVazia = (): Faixa => ({ abre: "", fecha: "" });
const diaVazio = (): Dia => ({ m: faixaVazia(), t: faixaVazia(), f: faixaVazia() });
export const nomeDoDia = (k: string): string => DIAS.find((d) => d[0] === k)?.[2] ?? "";
export const nomeDoTurno = (k: string): string => TURNOS.find((t) => t[0] === k)?.[2] ?? "";

/** Quadro vazio, com os oito dias e os três turnos. */
export function vazio(): Quadro {
  const dias: Record<string, Dia> = {};
  DIAS.forEach(([k]) => {
    dias[k] = diaVazio();
  });
  return { version: 1, dias };
}

const objeto = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/** Aceita qualquer coisa que esteja guardada (ou nada) e devolve o quadro inteiro: o que falta vira vazio e hora fora do formato vira vazia. */
export function normalizar(doc: unknown): Quadro {
  const saida = vazio();
  const d = objeto(doc);
  const dias = objeto(d["dias"]);
  const lim = (v: unknown) => {
    const s = String(v == null ? "" : v).trim();
    return HORA.test(s) ? s : "";
  };
  DIAS.forEach(([k]) =>
    TURNOS.forEach(([t]) => {
      const f = objeto(objeto(dias[k])[t]);
      saida.dias[k]![t] = { abre: lim(f["abre"]), fecha: lim(f["fecha"]) };
    })
  );
  if (typeof d["atualizadoEm"] === "string") saida.atualizadoEm = d["atualizadoEm"];
  return saida;
}

export const faixaPreenchida = (f: Partial<Faixa> | null | undefined) => Boolean(f && (f.abre || f.fecha));
export const temHorario = (dia: Partial<Record<Turno, Partial<Faixa>>> | null | undefined) => TURNOS.some(([t]) => faixaPreenchida(dia?.[t]));
/** Quantos dos oito dias têm ao menos um turno preenchido. */
export const diasComHorario = (doc: unknown) => DIAS.filter(([k]) => temHorario(normalizar(doc).dias[k])).length;

/** Texto da faixa: "06:00 às 14:00", com "(dia seguinte)" quando fecha antes de abrir; "—" sem horário. */
export function texto(f: Partial<Faixa> | null | undefined): string {
  if (!f || !f.abre || !f.fecha) return "—";
  return f.abre + " às " + f.fecha + (f.fecha < f.abre ? " (dia seguinte)" : "");
}

/** '' quando a faixa vale; senão o motivo: 'incompleta', 'formato' ou 'igual'. */
export function problemaDaFaixa(f: Partial<Faixa> | null | undefined): "" | "incompleta" | "formato" | "igual" {
  if (!f || !faixaPreenchida(f)) return "";
  if (!f.abre || !f.fecha) return "incompleta";
  if (!HORA.test(f.abre) || !HORA.test(f.fecha)) return "formato";
  if (f.abre === f.fecha) return "igual";
  return "";
}

/** Mensagem em português simples do primeiro problema do quadro, ou ''. */
export function validar(doc: unknown): string {
  const d = objeto(objeto(doc)["dias"]);
  for (const [k] of DIAS) {
    for (const [t] of TURNOS) {
      const p = problemaDaFaixa(objeto(d[k])[t] as Partial<Faixa> | undefined);
      const onde = nomeDoDia(k) + ", " + nomeDoTurno(t);
      if (p === "incompleta") return onde + ": informe a hora de abrir e a de fechar (ou deixe as duas vazias).";
      if (p === "formato") return onde + ": use horas de 00:00 a 23:59.";
      if (p === "igual") return onde + ": a hora de abrir e a de fechar não podem ser iguais.";
    }
  }
  return "";
}

/** Copia os três turnos de um dia para outros dias (o esboço: do dia escolhido para os demais). Devolve um quadro novo; não muda o original. */
export function copiar(doc: unknown, de: string, para: readonly string[] | null | undefined): Quadro {
  const saida = normalizar(doc);
  const origem = saida.dias[de];
  if (!origem) return saida;
  (para || []).forEach((k) => {
    if (k === de || !saida.dias[k]) return;
    saida.dias[k] = { m: { ...origem.m }, t: { ...origem.t }, f: { ...origem.f } };
  });
  return saida;
}

/** O que vai para o armazenamento (só os campos conhecidos). */
export function paraSalvar(doc: unknown, agoraIso?: string) {
  const n = normalizar(doc);
  return { version: 1 as const, dias: n.dias, atualizadoEm: agoraIso || n.atualizadoEm || "" };
}

/** O que a tela lê do servidor. */
export type HorariosEmpresaResposta = { quadro: Quadro; podeEditar: boolean };
