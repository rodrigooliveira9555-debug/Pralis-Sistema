import {
  diaDaSemana,
  ROTULO_POSICAO,
  ROTULO_SITUACAO,
  type OrigemPonto,
  type PosicaoDoDia,
  type Posicao,
} from "@cicluz/shared/dp/ponto-encaixe.ts";
import type { ImportacaoPonto, PessoaNoDia } from "@cicluz/shared/dp/ponto-respostas.ts";

// Regras de tela do DES - Ponto Eletrônico Importação (DP bloco 10): textos, datas e o que cada linha mostra. Sem rede e sem DOM.

export const MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];
const SEMANA = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
export const SEMANA_CURTA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
export const POSICOES: Posicao[] = [1, 2, 3, 4];
export const ROTULOS_POSICAO = POSICOES.map((p) => ROTULO_POSICAO[p]);

const dois = (n: number) => String(n).padStart(2, "0");
export const dataBR = (iso: string) => iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(0, 4);
export const diaSemana = diaDaSemana;
export const rotuloDia = (iso: string) => SEMANA[diaSemana(iso)] + " " + dataBR(iso);
export const rotuloMes = (ym: string) => MESES[Number(ym.slice(5, 7)) - 1] + " " + ym.slice(0, 4);

export function andarDia(iso: string, n: number) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function andarMes(ym: string, n: number) {
  const d = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + n, 1));
  return d.getUTCFullYear() + "-" + dois(d.getUTCMonth() + 1);
}

export const ROTULO_ORIGEM: Record<OrigemPonto, string> = { relogio: "Relógio", exemplo: "Arquivo de exemplo" };

/** De onde vieram as batidas do dia, para o aviso no alto da tela. */
export function textoOrigens(origens: OrigemPonto[]): string {
  if (!origens.length) return "Nenhuma batida neste dia.";
  if (origens.length > 1) return "Origem: relógio e arquivo de exemplo (o exemplo é simulado e pode ser apagado).";
  return origens[0] === "exemplo"
    ? "Origem: arquivo de exemplo (simulado, só para testar; pode ser apagado em Importações)."
    : "Origem: relógio (arquivo AFD importado).";
}

/** Linha "Previsto": a hora de cada posição; fora do trabalho, o motivo numa só célula. */
export function linhaPrevista(p: PessoaNoDia): { horas: (string | null)[] } | { texto: string } {
  const pv = p.previsto;
  if (pv.tipo === "trabalho")
    return { horas: POSICOES.map((x) => pv.posicoes.find((y) => y.posicao === x)?.hora ?? null) };
  if (pv.tipo === "folga") return { texto: "Folga" };
  return { texto: pv.motivo };
}

/** Linha "Realizado": as batidas brutas do dia, na ordem, como vieram do arquivo (nunca mudam). Sem batida e sem arquivo que cubra o
 *  dia da pessoa (relógio do lugar dela, até a hora da geração): aguardando. */
export function textoRealizado(p: PessoaNoDia, coberto: boolean): string {
  if (p.batidas.length) return p.batidas.map((b) => b.hora).join(" · ");
  return coberto ? "Sem batida" : "Aguardando arquivo";
}
export const temExemplo = (p: PessoaNoDia) => p.batidas.some((b) => b.origem === "exemplo");

/** Célula da linha "Ajustado": a hora que vale na posição e se ela foge do previsto (para marcar). */
export function celulaAjustada(pos: PosicaoDoDia | undefined): { texto: string; alerta: boolean; dica: string } {
  if (!pos) return { texto: "—", alerta: false, dica: "" };
  const dica = pos.ajuste ? "Ajuste: " + pos.ajuste.motivo + " (" + pos.ajuste.porNome + ")" : "";
  switch (pos.estado) {
    case "ok":
      return { texto: pos.hora ?? "—", alerta: false, dica };
    case "fora":
      return {
        texto: pos.hora ?? "—",
        alerta: true,
        dica: "Fora da tolerância: " + sinal(pos.diferenca ?? 0) + " min",
      };
    case "sem_marcacao":
      return { texto: "Sem marcação", alerta: true, dica };
    case "ajuste_sem_marcacao":
      return { texto: "Sem marcação (ajuste)", alerta: false, dica };
    case "ajuste_batida":
    case "ajuste_informado":
      return { texto: (pos.hora ?? "—") + " (ajuste)", alerta: false, dica };
    case "aguardando":
      return {
        texto: "Aguardando arquivo",
        alerta: false,
        dica: "Depois da hora em que o arquivo do relógio foi gerado",
      };
  }
}
const sinal = (n: number) => (n > 0 ? "+" + n : String(n));

export const textoSituacao = (p: PessoaNoDia) => ROTULO_SITUACAO[p.dia.situacao];

/** Pendências do dia (10.6): só a lista; o prazo para justificar ainda não foi definido (R1, Rodrigo). */
export const pendencias = (pessoas: PessoaNoDia[]) => pessoas.filter((p) => p.dia.pendente);

export const quando = (iso: string) => {
  const d = new Date(iso);
  return isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("pt-BR") + " " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
};

/** Período do cabeçalho; quando o arquivo foi gerado no último dia, até a hora da geração. */
export const periodo = (i: ImportacaoPonto) => {
  if (!i.periodoDe || !i.periodoAte) return "—";
  const g = i.geradoEm ? new Date(i.geradoEm) : null;
  const ate = g && !isNaN(g.getTime()) ? g.toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" }) : "";
  const corte = ate.slice(0, 10) === i.periodoAte ? " até " + ate.slice(11, 16) : "";
  return dataBR(i.periodoDe) + " a " + dataBR(i.periodoAte) + corte;
};

/** Resumo de uma importação, em uma frase. */
export function resumoImportacao(i: ImportacaoPonto): string {
  const partes = [
    i.batidasLidas + (i.batidasLidas === 1 ? " batida lida" : " batidas lidas"),
    i.batidasNovas + (i.batidasNovas === 1 ? " nova" : " novas"),
  ];
  if (i.batidasRepetidas) partes.push(i.batidasRepetidas + " já estavam gravadas");
  if (i.batidasDivergentes)
    partes.push(i.batidasDivergentes + " com NSR já gravado e conteúdo diferente (não sobrescritas)");
  if (i.linhasComErro) partes.push(i.linhasComErro + (i.linhasComErro === 1 ? " linha com erro" : " linhas com erro"));
  if (i.avisosCrc) partes.push(i.avisosCrc + " aviso(s) de CRC");
  if (i.avisosHash) partes.push(i.avisosHash + " aviso(s) de hash do REP-P");
  return partes.join(" · ") + ".";
}
