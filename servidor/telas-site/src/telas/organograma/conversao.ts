import type { Conversao, HorarioNovo } from "../horarios/dados.ts";
import type { Horas, Modelo } from "../horarios/tipos.ts";
import {
  CARGA_MAX,
  cargaCalculada,
  conferirJornada,
  diaLongo,
  doDia,
  duracaoTexto,
  ESCALA_FORA,
  ESCALAS,
  horaMais,
  nomeMontado,
  ORDEM,
  vao,
  type Horario,
  type Jornada,
} from "./horario-regras.ts";

// Horário / Escala entre os dois formatos (Rodrigo, 28/11/2026: "tornar o novo o real"): o do organograma (campo `modelo`) e os campos antigos
// que o Ponto, a Escala Individual, o Lançamento, o Contrato e os Cargos leem. A conversão dos já gravados roda uma vez (horarios/dados.ts,
// adotarHorarioNovo, que faz a cópia de segurança antes).

const SEMANA = "Dias fixos da semana";

/** Do organograma para os campos antigos. No 12x36 os 7 dias valem como possíveis: quem trabalha em cada dia o DP marca na Escala Individual. */
export function paraJornada(m: Horario): Pick<Modelo, "name" | "type" | "padrao" | "dias"> {
  const horas = (x: Jornada): Horas => {
    const min = x.intervaloInicio ? Number(x.intervaloMin) : 0;
    return {
      start: x.entrada,
      end: x.saida,
      breakStart: min ? x.intervaloInicio : "",
      breakEnd: min ? horaMais(x.intervaloInicio, min) : "",
    };
  };
  const doze = m.escala === "12x36";
  const dias = Object.fromEntries((doze ? ORDEM : m.dias).map((d) => [d, horas(doDia(m, d))]));
  return { name: m.nome, type: doze ? "Revezamento" : SEMANA, padrao: horas(m), dias };
}

/** O que não cabe nas regras novas: o horário é convertido e fica marcado para revisar. */
export function motivosParaRevisar(m: Omit<Horario, "id" | "nome">, tipoAntigo?: string): string[] {
  const r: string[] = [];
  const fora = ESCALA_FORA[m.escala];
  if (tipoAntigo && tipoAntigo !== SEMANA)
    r.push('No cadastro antigo o tipo era "' + tipoAntigo + '": escolha a escala.');
  else if (fora) r.push(fora);
  else if (!m.escala) r.push("São " + m.dias.length + " dias de trabalho: escolha a escala (5x2, 4x3 ou 12x36).");
  if (m.cargaSemanal > CARGA_MAX)
    r.push(
      "A carga é de " +
        duracaoTexto(Math.round(m.cargaSemanal * 60)) +
        " por semana: o máximo é " +
        CARGA_MAX +
        " horas.",
    );
  const e = conferirJornada(m, "Horário de todos os dias: ");
  if (e) r.push(e);
  for (const [d, x] of Object.entries(m.porDia || {})) {
    const erro = conferirJornada(x, diaLongo(d) + ": ");
    if (erro) r.push(erro);
  }
  return r;
}
/** A escala pela quantidade de dias; seis dias é a 6x1, que saiu da lei e fica marcada para revisar. */
const escalaPelosDias = (n: number) => ESCALAS.find((e) => e[1] === n)?.[0] ?? (n === 6 ? "6x1" : "");
const cargaEmHoras = (h: Parameters<typeof cargaCalculada>[0]) => Math.round(cargaCalculada(h) / 6) / 10;

type Sigla = (nome: string) => string;
/** O gravado no formato antigo (padrão + horário de cada dia) no formato do organograma; o nome que tinha fica em nomeAntigo. */
export function deJornada(j: Pick<Modelo, "name" | "type" | "padrao" | "dias">, sigla: Sigla) {
  const base = (x: Horas | undefined): Jornada => {
    const tem = !!(x?.breakStart && x.breakEnd);
    return {
      entrada: x?.start || "",
      saida: x?.end || "",
      intervaloInicio: tem ? x!.breakStart! : "",
      intervaloMin: tem ? vao(x!.breakStart!, x!.breakEnd!) : 0,
    };
  };
  const dias = ORDEM.filter((d) => j.dias?.[d]);
  const fixo = !j.type || j.type === SEMANA;
  const padrao = base(j.padrao);
  const porDia: Record<string, Jornada> = {};
  for (const d of dias) {
    const x = base(j.dias[d]);
    if (JSON.stringify(x) !== JSON.stringify(padrao)) porDia[d] = x;
  }
  const m = { escala: fixo ? escalaPelosDias(dias.length) : "", dias, ...padrao, porDia, nomeModo: "montado" };
  const comCarga = { ...m, cargaSemanal: cargaEmHoras(m) };
  const nome = nomeMontado(comCarga);
  return {
    ...comCarga,
    nome,
    sigla: sigla(nome),
    nomeAntigo: j.name || "",
    revisar: motivosParaRevisar(comCarga, j.type),
  };
}

/** Horários do ambiente de teste antigo, com o fim do intervalo, sem escala ou sem o modo do nome, ganham os campos novos. */
function normalizarHorario(gravado: Horario & { intervaloFim?: string }): Horario {
  const { intervaloFim, ...h } = gravado;
  const x: Horario = { ...h };
  if (!x.escala) x.escala = escalaPelosDias((x.dias || []).length);
  if (x.intervaloInicio && !x.intervaloMin && intervaloFim) x.intervaloMin = vao(x.intervaloInicio, intervaloFim);
  if (!x.porDia) x.porDia = {};
  if (!x.nomeModo) x.nomeModo = "personalizado";
  if (!x.cargaSemanal) x.cargaSemanal = cargaEmHoras(x);
  return x;
}
/** Os três horários do exemplo (Manhã, Intermediário e Tarde), que viraram horários reais em 28/11/2026, com ids fixos. */
function horariosDeExemplo(sigla: Sigla): Horario[] {
  const horario = (id: string, entrada: string, saida: string, intervaloInicio: string): Horario => {
    const x: Horario = {
      id,
      nome: "",
      sigla: "",
      nomeModo: "montado",
      escala: "5x2",
      dias: ["1", "2", "3", "4", "5"],
      cargaSemanal: 42,
      entrada,
      saida,
      intervaloInicio,
      intervaloMin: 60,
      porDia: {},
    };
    x.nome = nomeMontado(x);
    x.sigla = sigla(x.nome);
    return x;
  };
  return [
    horario("hr-exemplo-manha", "06:00", "15:24", "10:00"),
    horario("hr-exemplo-intermediario", "10:00", "19:24", "14:00"),
    horario("hr-exemplo-tarde", "12:00", "21:24", "16:00"),
  ];
}
/** Os horários que entram na conversão: os que o ambiente de teste já tinha (os mesmos ids, que os cargos dele usam) ou os do exemplo. */
export function horariosParaImportar(doTeste: string | null, sigla: Sigla): Horario[] {
  try {
    const s = JSON.parse(doTeste || "null") as { horarios?: Horario[] } | null;
    if (Array.isArray(s?.horarios) && s.horarios.length)
      return s.horarios.map((h) => {
        const x = normalizarHorario(h);
        const nome = nomeMontado(x);
        if (nome !== x.nome) x.nomeAntigo = x.nome;
        Object.assign(x, { nome, nomeModo: "montado", sigla: sigla(nome) });
        x.revisar = motivosParaRevisar(x);
        return x;
      });
  } catch {
    /* teste ilegível: entram os do exemplo */
  }
  return horariosDeExemplo(sigla);
}
export const criarConversao = (doTeste: () => string | null, sigla: Sigla): Conversao => ({
  deJornada: (j) => deJornada(j, sigla),
  paraJornada: (x: HorarioNovo) => paraJornada(x as unknown as Horario),
  novos: () => horariosParaImportar(doTeste(), sigla) as unknown as HorarioNovo[],
});
