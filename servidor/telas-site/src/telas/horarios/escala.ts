import type {
  Alternativos,
  Dados,
  EscalaAntiga,
  Feriado,
  HorarioDoDia,
  InfoDoDia,
  Modelo,
  Retrato,
  Tipo,
  Turno,
  Vaga,
  Vigente,
  Vinculo,
} from "./tipos.ts";
import { calcular, diaDaSemana, diasDaSemana, diasDeTrabalho, horasNaSemana, horasNoDia } from "./regras.ts";

// O que vale para cada pessoa em cada dia, a partir dos dados lidos (sem tela e sem armazenamento). O DP decide quem trabalha e quem folga:
// nada é distribuído sozinho. Dia sem lançamento só mostra o que o cadastro vinculado diz.

export const jornadaPorId = (d: Dados, id: string | undefined) => d.jornadas.find((j) => j.id === id);
export const turnoPorId = (d: Dados, id: string | undefined) => d.shifts.find((s) => s.id === id);
export const escalaPorId = (d: Dados, id: string | undefined) => d.scales.find((s) => s.id === id);
export const cadastroDoVinculo = (d: Dados, l: Pick<Vinculo, "kind" | "modelId">) =>
  l.kind === "jornada"
    ? jornadaPorId(d, l.modelId)
    : l.kind === "shift"
      ? turnoPorId(d, l.modelId)
      : escalaPorId(d, l.modelId);

const porData = (a: { from: string; createdAt: string }, b: { from: string; createdAt: string }) =>
  a.from.localeCompare(b.from) || a.createdAt.localeCompare(b.createdAt);
/** Todos os vínculos da pessoa, do mais antigo ao mais novo. */
export const vinculosDaPessoa = (d: Dados, pid: string) => d.links.filter((l) => l.personId === pid).sort(porData);
const vinculosDoTipo = (d: Dados, pid: string, tipo: Tipo) => vinculosDaPessoa(d, pid).filter((l) => l.kind === tipo);
/** O vínculo que vale no dia: o último que já começou. */
export const vinculoNoDia = (d: Dados, pid: string, tipo: Tipo, dia: string): Vinculo | null =>
  vinculosDoTipo(d, pid, tipo)
    .filter((l) => l.from <= dia)
    .at(-1) ?? null;
/** Os que ainda vão começar. */
export const vinculosFuturos = (d: Dados, pid: string, tipo: Tipo, dia: string) =>
  vinculosDoTipo(d, pid, tipo).filter((l) => l.from > dia);
/** Quantas pessoas têm o cadastro hoje ou programado. */
export function quantosVinculados(d: Dados, tipo: Tipo, id: string, dia: string): number {
  const pessoas = new Set(d.links.filter((l) => l.kind === tipo && l.modelId === id).map((l) => l.personId));
  return [...pessoas].filter(
    (pid) =>
      vinculoNoDia(d, pid, tipo, dia)?.modelId === id ||
      vinculosFuturos(d, pid, tipo, dia).some((l) => l.modelId === id),
  ).length;
}

/** Com o que a pessoa trabalha no dia: o cadastro vinculado, com o intervalo dela, se tiver. */
export function vigente(d: Dados, pid: string, dia: string): Vigente {
  const l = vinculoNoDia(d, pid, "jornada", dia);
  const j = l && jornadaPorId(d, l.modelId);
  if (j) {
    const h = horasNoDia(j, diaDaSemana(dia));
    const proprio = !!l.breakStart;
    const doCadastro = { breakStart: h.breakStart || "", breakEnd: h.breakEnd || "" };
    return {
      jornada: j,
      shiftLink: l,
      scaleLink: l,
      shift: { ...comNome(j), start: h.start, end: h.end, ...doCadastro },
      scale: { ...comNome(j), ...(j.type !== undefined && { type: j.type }), days: diasDeTrabalho(j) },
      breakStart: proprio ? l.breakStart! : doCadastro.breakStart,
      breakEnd: proprio ? l.breakEnd || "" : doCadastro.breakEnd,
      ownBreak: proprio,
      weekNet: horasNaSemana(j, proprio ? [l.breakStart!, l.breakEnd || ""] : null),
    };
  }
  // Sem Horário / Escala vinculado, valem os vínculos antigos (horário e escala separados).
  const ls = vinculoNoDia(d, pid, "shift", dia),
    lc = vinculoNoDia(d, pid, "scale", dia);
  const s = ls ? turnoPorId(d, ls.modelId) : undefined,
    c = lc ? escalaPorId(d, lc.modelId) : undefined;
  const proprio = !!ls?.breakStart;
  const breakStart = (proprio ? ls.breakStart : s?.breakStart) || "",
    breakEnd = (proprio ? ls.breakEnd : s?.breakEnd) || "";
  const net = s ? calcular(s.start, s.end, breakStart, breakEnd).net : null;
  return {
    jornada: null,
    shiftLink: ls,
    scaleLink: lc,
    shift: s,
    scale: c,
    breakStart,
    breakEnd,
    ownBreak: proprio,
    weekNet: net != null && c ? net * c.days.length : null,
  };
}
const comNome = (j: Modelo) => ({ id: j.id, name: j.name, ...(j.active !== undefined && { active: j.active }) });

/** O nome dos cadastros antigos (horário e escala separados) de quem não tem o novo; vazio: não tem nenhum. */
export const nomeDoAntigo = (v: Vigente) =>
  v.jornada ? "" : [v.shift?.name, v.scale?.name].filter(Boolean).join(" + ");

/** O cadastro como está agora, guardado no vínculo. */
export function retratoDe(tipo: Tipo, m: Modelo | Turno | EscalaAntiga): Retrato {
  if (tipo === "jornada") {
    const { name, type, padrao, dias, unitIds } = m as Modelo;
    return { name, type: type!, padrao: { ...padrao }, dias: structuredClone(dias), unitIds: [...(unitIds || [])] };
  }
  if (tipo === "shift") {
    const { name, start, end, breakStart, breakEnd } = m as Turno;
    return { name, start, end, breakStart: breakStart!, breakEnd: breakEnd! };
  }
  const { name, type, days } = m as EscalaAntiga;
  return { name, type: type!, days: [...days] };
}

/* ---------- Escala individual ---------- */
export const feriadoEm = (d: Dados, dia: string): Feriado | null =>
  d.holidays.find((h) => !h.cancelledAt && h.date === dia) || null;
/** Os horários alternativos que valem no dia (o último a começar). */
export const alternativosNoDia = (d: Dados, pid: string, dia: string): Alternativos | null =>
  d.sets
    .filter((s) => s.personId === pid && s.from <= dia)
    .sort(porData)
    .at(-1) ?? null;
/** O horário de uma vaga (principal, alternativo, domingo ou feriado) da pessoa no dia; null: não cadastrado. */
export function horarioDaVaga(d: Dados, pid: string, dia: string, vaga: Vaga): HorarioDoDia | null {
  if (vaga === "main") {
    const v = vigente(d, pid, dia);
    return v.shift ? { shift: v.shift, breakStart: v.breakStart, breakEnd: v.breakEnd } : null;
  }
  const id = alternativosNoDia(d, pid, dia)?.[vaga];
  if (!id) return null;
  const j = jornadaPorId(d, id);
  if (j) {
    const h = horasNoDia(j, diaDaSemana(dia));
    const intervalo = { breakStart: h.breakStart || "", breakEnd: h.breakEnd || "" };
    return { shift: { id: j.id, name: j.name, start: h.start, end: h.end, ...intervalo }, ...intervalo };
  }
  const s = turnoPorId(d, id);
  return s ? { shift: s, breakStart: s.breakStart || "", breakEnd: s.breakEnd || "" } : null;
}
export const minutosDoHorario = (x: HorarioDoDia | null) =>
  x ? calcular(x.shift.start, x.shift.end, x.breakStart, x.breakEnd).net : null;

/** O dia da pessoa: o que foi lançado ou, sem lançamento (explicit false), os dias do cadastro vinculado. */
export function infoDoDia(d: Dados, pid: string, dia: string): InfoDoDia {
  const holiday = feriadoEm(d, dia);
  const minutos = (vaga: Vaga) => minutosDoHorario(horarioDaVaga(d, pid, dia, vaga)) || 0;
  const e = d.days[pid]?.[dia];
  if (e) return { ...e, explicit: true, holiday, minutes: e.work ? minutos(e.slot) : 0 };
  const semana = diaDaSemana(dia);
  const escala = vigente(d, pid, dia).scale,
    alternativos = alternativosNoDia(d, pid, dia);
  const work = escala ? escala.days.includes(semana) : null;
  const slot: Vaga =
    holiday && alternativos?.holiday ? "holiday" : semana === 0 && alternativos?.sunday ? "sunday" : "main";
  return { work, slot, note: "", explicit: false, holiday, minutes: work ? minutos(slot) : 0 };
}
export const minutosNaSemana = (d: Dados, pid: string, dia: string) =>
  diasDaSemana(dia).reduce((t, x) => t + infoDoDia(d, pid, x).minutes, 0);

export type Contagem = Record<
  "work" | "off" | "none" | "sundayWork" | "sundayOff" | "holidayWork" | "holidayOff" | "minutes",
  number
>;
export const contagemVazia = (): Contagem => ({
  work: 0,
  off: 0,
  none: 0,
  sundayWork: 0,
  sundayOff: 0,
  holidayWork: 0,
  holidayOff: 0,
  minutes: 0,
});
/** Trabalho, folgas, domingos, feriados e horas de um período. */
export function contar(d: Dados, pid: string, dias: string[]): Contagem {
  const r = contagemVazia();
  for (const dia of dias) {
    const i = infoDoDia(d, pid, dia);
    if (i.work == null) {
      r.none++;
      continue;
    }
    r[i.work ? "work" : "off"]++;
    r.minutes += i.minutes;
    if (diaDaSemana(dia) === 0) r[i.work ? "sundayWork" : "sundayOff"]++;
    if (i.holiday) r[i.work ? "holidayWork" : "holidayOff"]++;
  }
  return r;
}
