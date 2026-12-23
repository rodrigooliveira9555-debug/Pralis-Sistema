import { validDate } from "@cicluz/shared/dp/uniformes-saldo.ts";

// Formatos das telas do site (dist/uniforms.js e dist/uniform-purchases.js), com o mesmo resultado: a tela React mostra
// exatamente o mesmo texto que a antiga.

/** AAAA-MM-DD → DD/MM/AAAA; fora do formato, "—". */
export const dataBR = (iso: string | null | undefined) =>
  /^\d{4}-\d{2}-\d{2}$/.test(iso || "") ? iso!.slice(8, 10) + "/" + iso!.slice(5, 7) + "/" + iso!.slice(0, 4) : "—";

/** Hoje no relógio do aparelho (dia local), em AAAA-MM-DD. */
export const hoje = () => {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
};

/** Texto para busca: sem acento e em minúsculas. */
export const dobrar = (s: string | null | undefined) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("pt-BR");

/** Máscara do campo DD/MM/AAAA enquanto digita. */
export const mascaraData = (v: string) => {
  const d = String(v || "")
    .replace(/\D/g, "")
    .slice(0, 8);
  return d.slice(0, 2) + (d.length > 2 ? "/" + d.slice(2, 4) : "") + (d.length > 4 ? "/" + d.slice(4) : "");
};

/** DD/MM/AAAA → AAAA-MM-DD; data impossível ou incompleta → "". */
export const lerData = (v: string) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v || "");
  if (!m) return "";
  const iso = m[3] + "-" + m[2] + "-" + m[1];
  return validDate(iso) ? iso : "";
};

/** Centavos do campo de dinheiro (data-money); vazio ou zero → null. */
export function centavos(texto: string): number | null {
  const d = texto.replace(/\D/g, "").slice(0, 15);
  return Number(d) > 0 ? Number(d) : null;
}
