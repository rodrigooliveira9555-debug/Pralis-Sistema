/*
 * Horário de funcionamento dos caixas PDV (01/12/2026, pedido do Washington) — regras puras, portadas iguais de
 * dist/compras/horarios-dos-caixas.js (migração para TypeScript, 22/12/2026). Para cada subgrupo de CAIXA PDV (1M, 1T, 2M…) o horário de
 * VND - Horário de Funcionamento ganha TRÊS faixas tiradas de Horários Empresa: segunda a sexta, sábado e feriado. O turno do subgrupo
 * escolhe a coluna (M = Manhã, T = Tarde). Domingo não entra (sem faixa de domingo vale a linha Domingo de Horários Empresa). O horário do
 * caixa é uma CÓPIA do que Horários Empresa tinha na hora: mudar lá depois não muda os horários dos caixas.
 */
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
export type FaixaDoCaixa = { nome: string; dias: string[]; abre: string; fecha: string };
type Quadro = { dias?: Record<string, Partial<Record<string, { abre?: string; fecha?: string }>> | undefined> } | null | undefined;

/** 'm' ou 't' do nome do subgrupo ("1M" → 'm', "3T" → 't'); '' se não for um caixa PDV. */
export const turnoDe = (nome: unknown) => {
  const m = /^[1-9]([MT])$/i.exec(String(nome || "").trim());
  return m ? m[1]!.toLowerCase() : "";
};
export const nomeDoHorario = (nome: string) => "Caixa " + String(nome).trim().toUpperCase();
/** Id fixo (hf-caixa-1m): rodar de novo, ou em outro aparelho sincronizado, não duplica nada. */
export const idDoHorario = (nome: string) => "hf-caixa-" + String(nome).trim().toLowerCase();
/** Nome da faixa pelos dias dela: feriado → Feriado; sábado → Sábado; o resto (segunda a sexta) → Normal. */
export const nomeDaFaixa = (f: { dias: string[] }) => (f.dias.includes("feriado") ? "Feriado" : f.dias.includes("6") ? "Sábado" : "Normal");

/**
 * As faixas do caixa a partir do quadro de Horários Empresa: segunda a sexta (dias com a mesma faixa ficam juntos), sábado e feriado, todas
 * do turno do caixa. Dia sem faixa válida não entra; sem nenhuma, devolve [].
 */
export function faixasDoCaixa(doc: Quadro, turno: unknown): FaixaDoCaixa[] {
  const t = String(turno || "").toLowerCase();
  if (!doc || !doc.dias || (t !== "m" && t !== "t")) return [];
  const faixa = (k: string) => {
    const x = doc.dias![k]?.[t];
    return x && HORA.test(String(x.abre || "")) && HORA.test(String(x.fecha || "")) && x.abre !== x.fecha ? { abre: x.abre!, fecha: x.fecha! } : null;
  };
  const grupos: FaixaDoCaixa[] = [];
  ["1", "2", "3", "4", "5"].forEach((k) => {
    const x = faixa(k);
    if (!x) return;
    const g = grupos.find((y) => y.abre === x.abre && y.fecha === x.fecha);
    if (g) g.dias.push(k);
    else grupos.push({ nome: "Normal", dias: [k], ...x });
  });
  grupos.forEach((g, i) => {
    if (i > 0) g.nome = "Normal " + (i + 1); // segunda a sexta diferentes: Normal, Normal 2…
  });
  for (const [k, nome] of [
    ["6", "Sábado"],
    ["feriado", "Feriado"],
  ] as const) {
    const x = faixa(k);
    if (x) grupos.push({ nome, dias: [k], ...x });
  }
  return grupos;
}

/** Segunda a sexta (os cinco dias), sábado e feriado, todos lá. Horários Empresa pela metade não vira horário de caixa: espera completar. */
export function completo(faixas: { dias: string[] }[] | null | undefined) {
  const dias = new Set((faixas || []).flatMap((f) => f.dias));
  return ["1", "2", "3", "4", "5", "6", "feriado"].every((d) => dias.has(d));
}

export type HorarioAntigo = { id: string; nome: string; grupoId: string; grupoNome: string; startTime?: string; endTime?: string };
export type CopiaDoHorario = {
  version: 1;
  movidoEm?: string;
  itens: { grupoId: string; grupoNome: string; subgrupoId: string; subgrupoNome: string; startTime: string; endTime: string; movidoEm: string }[];
};
/** A cópia do início e do fim antigos dos subgrupos: acrescenta ao que já está lá (sem repetir) e nunca perde o que já foi copiado. */
export function planoDaCopia(itens: HorarioAntigo[] | null | undefined, copiaAtual: unknown, agoraIso: string): CopiaDoHorario {
  const atual = copiaAtual as CopiaDoHorario | null;
  const base: CopiaDoHorario = atual && Array.isArray(atual.itens) ? atual : { version: 1, itens: [] };
  const ja = new Set(base.itens.map((x) => x.subgrupoId));
  const novos = (itens || [])
    .filter((x) => x && x.id && !ja.has(x.id))
    .map((x) => ({
      grupoId: x.grupoId,
      grupoNome: x.grupoNome,
      subgrupoId: x.id,
      subgrupoNome: x.nome,
      startTime: x.startTime || "",
      endTime: x.endTime || "",
      movidoEm: agoraIso,
    }));
  return { version: 1, movidoEm: base.movidoEm || agoraIso, itens: base.itens.concat(novos) };
}
