import { situacaoVencimento } from "@cicluz/shared/dp/exames-vencimento.ts";
import { dobrar } from "../../site/formato.ts";

// Vencimento do exame por pessoa (pedido do Marco, 10/12/2026: "mais rica, profissional"): o resumo e a seção "Vencimento por
// colaborador" de DES - Exames Ocupacionais e os quadros de vencimento do relatório. A conta é a mesma dos alertas do ASO
// (dist/exam-aso.js, "Exames periódicos a programar"): vale o último exame com vencimento (dueAt, gravado pelo servidor) de cada pessoa
// ativa ou em admissão; um periódico lançado depois dele já resolve. A antecedência é o parâmetro do DP do aviso de exames (Parâmetros da tela de Exames).

export type Situacao = "vencido" | "a_vencer" | "lancado" | "sem" | "em_dia";
export const ROTULO: Record<Situacao, string> = {
  vencido: "Vencido",
  a_vencer: "A vencer",
  lancado: "Periódico lançado",
  sem: "Sem vencimento",
  em_dia: "Em dia",
};
export const PILL: Record<Situacao, string> = {
  vencido: "p-red",
  a_vencer: "p-yellow",
  lancado: "p-yellow",
  sem: "",
  em_dia: "p-green",
};
/** A ordem da lista: o que pede ação primeiro. */
const ORDEM: Situacao[] = ["vencido", "a_vencer", "lancado", "sem", "em_dia"];

export type ExameDaPessoa = {
  id: string;
  personId?: string;
  type: string;
  date?: string;
  createdAt?: string;
  scheduleStatus: string;
  result: string;
  dueAt?: string;
};
export type PessoaDoExame = { id: string; name: string; status: string; jobName?: string };
export type Vencimento<E extends ExameDaPessoa = ExameDaPessoa> = {
  id: string;
  nome: string;
  cargo: string;
  /** "CANDIDATO" ou "ATIVO". */
  status: string;
  situacao: Situacao;
  /** Data em que vence o exame que vale (AAAA-MM-DD), ou null. */
  vence: string | null;
  /** O exame que deu o vencimento. */
  base: E | null;
};

/** Quem entra na conta: as pessoas ativas e as em admissão (como os alertas do ASO). */
const naConta = (p: PessoaDoExame) => p.status === "ATIVO" || p.status === "CANDIDATO";

export function vencimentoPorPessoa<E extends ExameDaPessoa>(
  pessoas: PessoaDoExame[],
  exames: E[],
  hoje: string,
  avisoDias: number,
): Vencimento<E>[] {
  const vivos = exames.filter((e) => e.scheduleStatus !== "Cancelado");
  const lista = pessoas.filter(naConta).map((p): Vencimento<E> => {
    const dela = vivos.filter((e) => e.personId === p.id);
    const base = dela.filter((e) => e.dueAt).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0] ?? null;
    const comum = { id: p.id, nome: p.name, cargo: p.jobName || "", status: p.status, base };
    if (!base?.dueAt) return { ...comum, situacao: "sem", vence: null };
    let situacao: Situacao = situacaoVencimento(base.dueAt, hoje, avisoDias);
    const periodicoDepois = dela.some(
      (e) => e.type === "PERIÓDICO" && e.date && e.date >= String(base.date) && e.id !== base.id,
    );
    if (situacao !== "em_dia" && periodicoDepois) situacao = "lancado";
    return { ...comum, situacao, vence: base.dueAt };
  });
  return lista.sort(
    (a, b) =>
      ORDEM.indexOf(a.situacao) - ORDEM.indexOf(b.situacao) ||
      String(a.vence ?? "").localeCompare(String(b.vence ?? "")) ||
      a.nome.localeCompare(b.nome, "pt-BR"),
  );
}

export type Resumo = Record<Situacao, number> & { pessoas: number };
export function resumo(lista: Vencimento[]): Resumo {
  const r: Resumo = { vencido: 0, a_vencer: 0, lancado: 0, sem: 0, em_dia: 0, pessoas: lista.length };
  for (const v of lista) r[v.situacao] += 1;
  return r;
}

/** Os primeiros nomes de uma lista, para a linha do resumo ("Ana, Bruno e mais 3"). */
export function algunsNomes(nomes: string[], quantos = 3) {
  if (!nomes.length) return "";
  const vistos = nomes.slice(0, quantos);
  const resto = nomes.length - vistos.length;
  return vistos.join(", ") + (resto > 0 ? " e mais " + resto : "");
}

/** Linha do tempo de uma pessoa: os exames dela do mais antigo ao mais novo (sem data, pela criação). */
export const linhaDoTempo = <E extends ExameDaPessoa>(exames: E[], pessoaId: string) =>
  exames
    .filter((e) => e.personId === pessoaId)
    .sort((a, b) => String(a.date || a.createdAt).localeCompare(String(b.date || b.createdAt)));

/** Filtro da seção "Vencimento por colaborador": situação e nome. */
export function filtrarVencimentos<E extends ExameDaPessoa>(
  lista: Vencimento<E>[],
  f: { situacao: string; busca: string },
) {
  const q = dobrar(f.busca.trim());
  return lista.filter(
    (v) => (!f.situacao || v.situacao === f.situacao) && (!q || dobrar(v.nome + " " + v.cargo).includes(q)),
  );
}

/** Filtro do histórico: colaborador, tipo e andamento (o texto do selo, de CicluzExamFlow.statusOf). */
export function filtrarHistorico<E extends ExameDaPessoa & { personName: string }>(
  exames: E[],
  f: { busca: string; tipo: string; andamento: string },
  andamentoDe: (e: E) => string,
) {
  const q = dobrar(f.busca.trim());
  return exames.filter(
    (e) =>
      (!q || dobrar(e.personName).includes(q)) &&
      (!f.tipo || e.type === f.tipo) &&
      (!f.andamento || andamentoDe(e) === f.andamento),
  );
}
