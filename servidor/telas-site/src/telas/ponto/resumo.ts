import type { SituacaoDia } from "@cicluz/shared/dp/ponto-encaixe.ts";
import type { PessoaNoDia } from "@cicluz/shared/dp/ponto-respostas.ts";

// Resumo do dia e filtro da lista do DES - Ponto Eletrônico (pedido do Marco, 10/12/2026: "resumo do dia e lista por pessoa mais
// clara"). Tudo sai do que o servidor já calculou para cada pessoa (previsto, batidas e o dia encaixado): nada é recalculado aqui e a
// batida original nunca muda.

/** A entrada (posição 1) ficou fora da tolerância para depois do previsto: chegou atrasado. */
export const atrasou = (p: PessoaNoDia) =>
  p.dia.posicoes.some((x) => x.posicao === 1 && x.estado === "fora" && (x.diferenca ?? 0) > 0);
const trabalha = (p: PessoaNoDia) => p.previsto.tipo === "trabalho";

export type ResumoDoDia = {
  escalados: number;
  presentes: number;
  atrasos: number;
  semMarcacao: number;
  aguardando: number;
  folga: number;
  pendentes: number;
};

export function resumoDoDia(pessoas: readonly PessoaNoDia[]): ResumoDoDia {
  return {
    escalados: pessoas.filter(trabalha).length,
    presentes: pessoas.filter((p) => trabalha(p) && p.batidas.length > 0).length,
    atrasos: pessoas.filter(atrasou).length,
    semMarcacao: pessoas.filter((p) => p.dia.situacao === "sem_marcacao").length,
    aguardando: pessoas.filter((p) => p.dia.situacao === "aguardando").length,
    folga: pessoas.filter((p) => !trabalha(p)).length,
    pendentes: pessoas.filter((p) => p.dia.pendente).length,
  };
}

export const FILTROS = [
  ["todos", "Todos"],
  ["pendentes", "Pendências"],
  ["atrasos", "Atrasos"],
  ["sem_marcacao", "Sem marcação"],
  ["presentes", "Presentes"],
] as const;
export type Filtro = (typeof FILTROS)[number][0];

const dobrar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("pt-BR");

export function filtrar(pessoas: readonly PessoaNoDia[], filtro: Filtro, busca: string): PessoaNoDia[] {
  const b = dobrar(busca.trim());
  return pessoas.filter((p) => {
    if (b && !dobrar(p.nome).includes(b) && !dobrar(p.posto ?? "").includes(b)) return false;
    if (filtro === "pendentes") return p.dia.pendente;
    if (filtro === "atrasos") return atrasou(p);
    if (filtro === "sem_marcacao") return p.dia.situacao === "sem_marcacao";
    if (filtro === "presentes") return trabalha(p) && p.batidas.length > 0;
    return true;
  });
}

/** Cor do selo da situação do dia: verde quando bateu certo (ou ajustado), vermelho sem marcação, amarelo o que pede conferência e
 *  sem cor o que não é do trabalho (folga, aguardando o arquivo). */
const COR: Record<SituacaoDia, string> = {
  ok: "p-green",
  ajustado: "p-green",
  fora_tolerancia: "p-yellow",
  ambiguo: "p-yellow",
  batida_na_folga: "p-yellow",
  sem_horario: "p-yellow",
  sem_marcacao: "p-red",
  folga: "",
  aguardando: "",
  nao_calculado: "",
};
export const corDaSituacao = (s: SituacaoDia) => COR[s];
