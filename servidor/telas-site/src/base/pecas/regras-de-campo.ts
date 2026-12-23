// Regras de campo do site: máscara e conferência de CPF, CNPJ, dinheiro e data. Só contas, sem tela: a tela usa em validacao-de-campos.ts
// e o site por window.CicluzFieldRules (era dist/field-validation.js; migração para TypeScript, 23/12/2026).
type Texto = string | null | undefined;

export const digits = (v: unknown) => String(v || "").replace(/\D/g, "");
export function cpfMask(v: unknown) {
  const d = digits(v).slice(0, 11);
  return (
    d.slice(0, 3) +
    (d.length > 3 ? "." + d.slice(3, 6) : "") +
    (d.length > 6 ? "." + d.slice(6, 9) : "") +
    (d.length > 9 ? "-" + d.slice(9) : "")
  );
}
export function cpfValid(v: unknown) {
  const d = digits(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  for (let n = 9; n <= 10; n++) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += Number(d[i]) * (n + 1 - i);
    const check = ((sum * 10) % 11) % 10;
    if (check !== Number(d[n])) return false;
  }
  return true;
}
export function cnpjMask(v: unknown) {
  const d = digits(v).slice(0, 14);
  return (
    d.slice(0, 2) +
    (d.length > 2 ? "." + d.slice(2, 5) : "") +
    (d.length > 5 ? "." + d.slice(5, 8) : "") +
    (d.length > 8 ? "/" + d.slice(8, 12) : "") +
    (d.length > 12 ? "-" + d.slice(12) : "")
  );
}
export function cnpjValid(v: unknown) {
  const d = digits(v);
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  for (let n = 12; n <= 13; n++) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += Number(d[i]) * (((n - i - 1) % 8) + 2);
    const r = sum % 11,
      check = r < 2 ? 0 : 11 - r;
    if (check !== Number(d[n])) return false;
  }
  return true;
}
export function dateValid(v: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m || +m[1]! < 1 || +m[2]! < 1 || +m[2]! > 12) return false;
  const y = +m[1]!,
    month = +m[2]!,
    day = +m[3]!,
    leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  return day >= 1 && day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]!;
}
export function moneyMask(v: unknown) {
  const d = digits(v)
    .replace(/^0+(?=\d)/, "")
    .slice(0, 15);
  if (!d) return "";
  const n = d.padStart(3, "0");
  return "R$ " + n.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + n.slice(-2);
}
export function moneyNumber(v: Texto) {
  return v
    ? Number(
        String(v)
          .replace(/R\$|\s|\./g, "")
          .replace(",", "."),
      )
    : 0;
}
