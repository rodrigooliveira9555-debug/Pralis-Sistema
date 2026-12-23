// Datas do site: a tela mostra DD/MM/AA (ou DD/MM/AAAA no nascimento) e o dado guarda AAAA-MM-DD. Só contas, sem tela: a tela usa em
// campos-de-data.ts e o site por window.CicluzDateFields (era dist/date-fields.js; migração para TypeScript, 23/12/2026).
type Texto = string | null | undefined;

export const isoPattern = /^(\d{4})-(\d{2})-(\d{2})$/;
export function valid(value: Texto) {
  const m = isoPattern.exec(value || "");
  if (!m || +m[1]! < 1) return false;
  const y = +m[1]!,
    month = +m[2]!,
    day = +m[3]!,
    leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  return (
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]!
  );
}
export function display(value: Texto, full?: boolean) {
  const m = isoPattern.exec(value || "");
  return m ? m[3] + "/" + m[2] + "/" + (full ? m[1] : m[1]!.slice(-2)) : "";
}
export function mask(value: Texto, full?: boolean) {
  const d = String(value || "")
    .replace(/\D/g, "")
    .slice(0, full ? 8 : 6);
  return (
    d.slice(0, 2) + (d.length > 2 ? "/" + d.slice(2, 4) : "") + (d.length > 4 ? "/" + d.slice(4, full ? 8 : 6) : "")
  );
}
export function parse(value: Texto, reference = "", full?: boolean) {
  const f = full && /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value || "");
  if (f) {
    const iso4 = f[3] + "-" + f[2] + "-" + f[1];
    return valid(iso4) ? iso4 : "";
  }
  const m = /^(\d{2})\/(\d{2})\/(\d{2})$/.exec(value || "");
  if (!m) return "";
  const prior = isoPattern.exec(reference),
    short = +m[3]!,
    year = prior && +prior[1]! % 100 === short ? +prior[1]! : (short < 50 ? 2000 : 1900) + short;
  const iso = String(year).padStart(4, "0") + "-" + m[2] + "-" + m[1];
  return valid(iso) ? iso : "";
}
/* Mês e ano (15/11/2026): a tela mostra MM/AAAA e o dado guarda AAAA-MM. monthDisplay aceita também uma data ISO completa (mostra só mês/ano). */
export function monthValid(value: Texto) {
  const m = /^(\d{4})-(\d{2})$/.exec(value || "");
  return !!m && +m[1]! >= 1900 && +m[1]! <= 2100 && +m[2]! >= 1 && +m[2]! <= 12;
}
export function monthDisplay(value: Texto) {
  const m = /^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(value || "");
  return m ? m[2] + "/" + m[1] : "";
}
export function monthMask(value: Texto) {
  const d = String(value || "")
    .replace(/\D/g, "")
    .slice(0, 6);
  return d.slice(0, 2) + (d.length > 2 ? "/" + d.slice(2) : "");
}
export function monthParse(value: Texto) {
  const m = /^(\d{2})\/(\d{4})$/.exec(value || "");
  if (!m) return "";
  const iso = m[2] + "-" + m[1];
  return monthValid(iso) ? iso : "";
}
