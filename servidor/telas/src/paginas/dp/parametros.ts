import type { UnidadeParametroDp } from "@cicluz/shared";

// Regras de tela dos Parâmetros do DP (sem React, testáveis): texto do valor e da data.

export function comUnidade(valor: number, unidade: UnidadeParametroDp): string {
  if (unidade === "%") return `${valor}%`;
  if (unidade === "meses") return `${valor} ${valor === 1 ? "mês" : "meses"}`;
  return `${valor} min`;
}

/** "2026-12-03" → "03/12/2026". */
export function dataBr(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
}

/** Situação de uma vigência em relação a hoje, para o texto do histórico. */
export function situacaoVigencia(vigenteDesde: string, hoje: string, valendoDesde: string | null): string {
  if (vigenteDesde > hoje) return `agendada para ${dataBr(vigenteDesde)}`;
  if (vigenteDesde === valendoDesde) return `valendo desde ${dataBr(vigenteDesde)}`;
  return `valeu desde ${dataBr(vigenteDesde)}`;
}
