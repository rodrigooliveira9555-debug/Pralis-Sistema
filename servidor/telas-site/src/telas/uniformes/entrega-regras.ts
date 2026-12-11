import { dobrar } from "../../site/formato.ts";

// Regras de tela de DES - Uniformes Entrega (-) Recebimento (+) (pedido do Marco, 10/12/2026): o resumo do mês, os termos pendentes,
// os filtros do histórico e o histórico de uma pessoa. Só leitura dos lançamentos que o site já tem (cancelado nunca conta).

export type Lancamento = {
  id: string;
  date: string;
  collaboratorId: string;
  collaboratorName?: string;
  jobName?: string;
  type: string;
  status: string;
  createdAt?: string;
  termoAssinadoEm?: string | null;
  items: { uniformId: string; quantity: number; unitPrice?: number | null }[];
};

export const TIPOS: [string, string][] = [
  ["ENTREGUE", "Entregas"],
  ["VENDIDO", "Vendas"],
  ["DEVOLVIDO", "Devoluções"],
  ["DESCARTADO", "Descartes"],
];
export const SITUACOES: [string, string][] = [
  ["ATIVO", "Registrado"],
  ["CORRIGIDO", "Corrigido"],
  ["CANCELADO", "Cancelado"],
];

const vale = (m: Lancamento) => m.status !== "CANCELADO";
/** A entrega pede o termo assinado (sem ele, nenhum desconto de uniforme vale). */
export const termoPendente = (m: Lancamento) => vale(m) && m.type === "ENTREGUE" && !m.termoAssinadoEm;

/** Do mais recente ao mais antigo, como a tela antiga. */
export const ordenar = <T extends Lancamento>(l: T[]) =>
  [...l].sort((a, b) => b.date.localeCompare(a.date) || String(b.createdAt).localeCompare(String(a.createdAt)));

export type ResumoDaEntrega = {
  termosPendentes: Lancamento[];
  /** Lançamentos do mês de hoje, por tipo (cancelados fora). */
  noMes: Record<string, number>;
  pecasNoMes: number;
};
export function resumoDaEntrega(movimentos: Lancamento[], hoje: string): ResumoDaEntrega {
  const mes = hoje.slice(0, 7);
  const noMes: Record<string, number> = { ENTREGUE: 0, VENDIDO: 0, DEVOLVIDO: 0, DESCARTADO: 0 };
  let pecasNoMes = 0;
  for (const m of movimentos) {
    if (!vale(m) || !m.date.startsWith(mes)) continue;
    noMes[m.type] = (noMes[m.type] ?? 0) + 1;
    if (m.type === "ENTREGUE") pecasNoMes += m.items.reduce((n, i) => n + i.quantity, 0);
  }
  return { termosPendentes: ordenar(movimentos.filter(termoPendente)), noMes, pecasNoMes };
}

export type FiltroDoHistorico = { busca: string; tipo: string; situacao: string; termo: "" | "pendente" | "assinado" };
export function filtrarHistorico<T extends Lancamento>(
  l: T[],
  f: FiltroDoHistorico,
  nomeDaPeca: (id: string) => string,
) {
  const q = dobrar(f.busca.trim());
  return l.filter((m) => {
    if (f.tipo && m.type !== f.tipo) return false;
    if (f.situacao && m.status !== f.situacao) return false;
    if (f.termo === "pendente" && !termoPendente(m)) return false;
    if (f.termo === "assinado" && !(m.type === "ENTREGUE" && m.termoAssinadoEm)) return false;
    if (!q) return true;
    return dobrar([m.collaboratorName, m.jobName, ...m.items.map((i) => nomeDaPeca(i.uniformId))].join(" ")).includes(
      q,
    );
  });
}

/** Os lançamentos de uma pessoa, do mais recente ao mais antigo (cancelados também: o histórico mostra marcados). */
export const daPessoa = <T extends Lancamento>(l: T[], pessoaId: string) =>
  ordenar(l.filter((m) => m.collaboratorId === pessoaId));
