// Agenda › Desempenho (P-46 item 6): as contas da tela, escritas uma vez. Os números de cada pessoa vêm prontos do servidor
// (GET /api/agenda/desempenho, rotina.service.ts); aqui ficam só o período dos atalhos, o "% no prazo" e os textos.
// Era a parte de baixo de dist/agenda/rotina.js (migração para React, 22/12/2026), com os mesmos resultados.
import type { DesempenhoPessoa } from "./contratos.ts";
import { isoData, somarDias, somarMeses } from "./regras.ts";

export type Atalho = "mes" | "anterior" | "7";
export type Periodo = { de: string; ate: string };

/** Os atalhos do quadro "Período", na ordem da tela. */
export const ATALHOS: readonly (readonly [Atalho, string])[] = [
  ["mes", "Este mês"],
  ["anterior", "Mês passado"],
  ["7", "Últimos 7 dias"],
];

/** O período de cada atalho, contado a partir de hoje (data local do aparelho, como a Agenda). */
export function periodoDoAtalho(atalho: Atalho, hoje: string = isoData(new Date())): Periodo {
  const inicioDoMes = hoje.slice(0, 8) + "01";
  if (atalho === "anterior") return { de: somarMeses(inicioDoMes, -1), ate: somarDias(inicioDoMes, -1) };
  if (atalho === "7") return { de: somarDias(hoje, -6), ate: hoje };
  return { de: inicioDoMes, ate: somarDias(somarMeses(inicioDoMes, 1), -1) };
}

/** A conferência do período antes de pedir ao servidor (a mesma mensagem do servidor). "" = pode pedir. */
export const conferirPeriodo = (p: Periodo) =>
  !p.de || !p.ate
    ? "Informe as duas datas do período."
    : p.ate < p.de
      ? "O fim do período deve ser depois do início."
      : "";

/** % no prazo entre as concluídas (no prazo + fora do prazo), arredondado. null = nada concluído. */
export function percentualNoPrazo(p: Pick<DesempenhoPessoa, "noPrazo" | "foraDoPrazo">): number | null {
  const feitas = p.noPrazo + p.foraDoPrazo;
  return feitas ? Math.round((p.noPrazo / feitas) * 100) : null;
}

/** "45 min", "2 h", "1 h 30 min". */
export const minutosTexto = (m: number) =>
  m >= 60 ? Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : "") : m + " min";

/** As duas primeiras iniciais do nome (as palavras que começam por letra). */
export const iniciais = (nome: string) =>
  String(nome || "?")
    .split(/\s+/)
    .filter((p) => /^[A-Za-zÀ-ÿ]/.test(p))
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("") || "?";

/** As quatro partes do cartão (a barra e os indicadores), na ordem da tela. */
export type Parte = "no-prazo" | "fora-prazo" | "nao-feitas" | "em-aberto";
export const partes = (p: DesempenhoPessoa): readonly (readonly [Parte, string, number])[] => [
  ["no-prazo", "No prazo", p.noPrazo],
  ["fora-prazo", "Fora do prazo", p.foraDoPrazo],
  ["nao-feitas", "Não feitas", p.naoFeitas],
  ["em-aberto", "Em aberto", p.emAberto],
];

/** O texto da barra para o leitor de tela: "3 no prazo, 1 fora do prazo, 0 não feitas, 2 em aberto". */
export const descricaoDaBarra = (p: DesempenhoPessoa) =>
  partes(p)
    .map(([, t, n]) => n + " " + t.toLowerCase())
    .join(", ");

export const textoRecebidas = (n: number) => n + (n === 1 ? " compromisso recebido" : " compromissos recebidos");

export const textoRespostaMedia = (horas: number | null) =>
  horas === null ? "—" : String(horas).replace(".", ",") + " h";

export const textoForaDoExpediente = (p: Pick<DesempenhoPessoa, "minutosForaExpediente" | "diasForaSemExpediente">) =>
  minutosTexto(p.minutosForaExpediente) +
  (p.diasForaSemExpediente
    ? " + " + p.diasForaSemExpediente + (p.diasForaSemExpediente === 1 ? " dia de folga" : " dias de folga")
    : "");
