// Datas na tela em DD/MM/AA (regra do sistema; o site antigo faz o mesmo em base/pecas/campos-de-data.ts). Guardadas em AAAA-MM-DD.
// Ano de dois dígitos (DESIGN_SYSTEM.md, a mesma regra do site): 00 a 49 é 2000 a 2049 e 50 a 99 é 1950 a 1999; a data que já existe
// fica com o século dela (referencia).

/** Máscara enquanto se digita: só números, as barras entram sozinhas ("221226" → "22/12/26"). */
export function mascaraData(texto: string): string {
  const n = texto.replace(/\D/g, "").slice(0, 6);
  return [n.slice(0, 2), n.slice(2, 4), n.slice(4, 6)].filter(Boolean).join("/");
}

/** "22/12/26" → "2026-12-22"; data que não existe (31/02, 00/01) → null. referencia: a data que já estava no campo. */
export function isoDeDDMMAA(texto: string, referencia = ""): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{2})$/.exec(texto.trim());
  if (!m) return null;
  const dia = Number(m[1]);
  const mes = Number(m[2]);
  const curto = Number(m[3]);
  const antes = Number(/^(\d{4})-/.exec(referencia)?.[1] ?? 0);
  const ano = antes && antes % 100 === curto ? antes : (curto < 50 ? 2000 : 1900) + curto;
  const d = new Date(ano, mes - 1, dia);
  if (d.getFullYear() !== ano || d.getMonth() !== mes - 1 || d.getDate() !== dia) return null;
  return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

/** "2026-12-22" → "22/12/26"; vazio ou fora do formato → "". */
export function ddmmaaDeIso(iso: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  return m ? `${m[3]}/${m[2]}/${(m[1] ?? "").slice(2)}` : "";
}

/** Hora na tela em HH:MM (24 h): a máscara só põe os dois-pontos ("0930" → "09:30"). */
export function mascaraHora(texto: string): string {
  const n = texto.replace(/\D/g, "").slice(0, 4);
  return n.length > 2 ? n.slice(0, 2) + ":" + n.slice(2) : n;
}

/** "09:30" certa (00:00 a 23:59) → a mesma; senão null. */
export function horaValida(texto: string): string | null {
  const m = /^(\d{2}):(\d{2})$/.exec(texto.trim());
  if (!m) return null;
  return Number(m[1]) <= 23 && Number(m[2]) <= 59 ? texto.trim() : null;
}
