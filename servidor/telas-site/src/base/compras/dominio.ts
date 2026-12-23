// Datas, números e textos do Compras que o resto do site lê por window.CicluzComprasDominio. Era dist/compras/dominio.js; migração para
// TypeScript, 23/12/2026, mesma conta. Saíram as partes que ninguém mais usava (a repetição da agenda de pedidos, que mora em
// servidor/shared/src/producao/agenda-producao.ts) e as que já existem no shared (aniversário, endereço, ranking, listas do fornecedor).
import { aniversarioPartes, aniversarioTexto } from "@cicluz/shared/fornecedores.ts";
import { vinculosComProdutos } from "./migracoes.ts";
import { site } from "./site.ts";

const doisDigitos = (n: number) => String(n).padStart(2, "0");
/** "AAAA-MM-DD" no fuso do aparelho. */
export const isoData = (d: Date) =>
  d.getFullYear() + "-" + doisDigitos(d.getMonth() + 1) + "-" + doisDigitos(d.getDate());
export const lerData = (iso: unknown) => {
  const [a, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return new Date(a!, m! - 1, d);
};
export const somarDias = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export const digitos = (s: unknown) => String(s || "").replace(/\D/g, "");

/** Lê número digitado em formato brasileiro ("R$ 1.234,56", "12,5") ou ponto decimal ("12.5"). Vazio → null. */
export function lerNumero(v: unknown): number | null {
  if (v == null) return null;
  let s = String(v)
    .replace(/[^\d,.-]/g, "")
    .trim();
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
export const moeda = (v: unknown, casas = 2) =>
  v == null || v === "" || Number.isNaN(Number(v))
    ? "—"
    : Number(v).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
        minimumFractionDigits: casas,
        maximumFractionDigits: casas,
      });

/** O dia e o mês do aniversário; legado = estava gravado num formato antigo, com ano ("AAAA-MM-DD" ou só "AAAA-MM"). */
export const partesDoAniversario = (v: unknown) => ({
  ...aniversarioPartes(v),
  legado: /^\d{4}-\d{2}(-\d{2})?$/.test(String(v || "")),
});

export function ligarDominio() {
  site()["CicluzComprasDominio"] = {
    isoData,
    lerData,
    somarDias,
    digitos,
    lerNumero,
    moeda,
    aniversarioTexto,
    vinculosComProdutos,
  };
}
