import type { Etapa, InfoPeriodo, Periodo, Pessoa } from "../../site/globais.ts";

// Regras puras dos resumos das telas de pessoas do DP (sem React e sem DOM, testadas em regras.test.ts). Só contam e ordenam o que o
// site já calcula (etapas e prazo do período em telas/cadastro/etapas.ts, checklist do servidor): nenhuma regra de negócio nova.

/** Dias de a até b (AAAA-MM-DD), pelo calendário (sem fuso). */
export const diasEntre = (a: string, b: string) =>
  Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);

const plural = (n: number, um: string, varios: string) => n + " " + (n === 1 ? um : varios);
export { plural };

/** Os primeiros nomes de uma lista, para a explicação da linha ("Ana, Bruno e mais 2"). */
export function algunsNomes(nomes: string[], max = 3) {
  if (!nomes.length) return "";
  const primeiros = nomes.slice(0, max);
  const resto = nomes.length - primeiros.length;
  if (resto > 0) return primeiros.join(", ") + " e mais " + resto;
  return primeiros.length > 1 ? primeiros.slice(0, -1).join(", ") + " e " + primeiros.at(-1) : primeiros[0]!;
}

// ---------- Etapas da admissão (Simples, Completo) ----------

export const ETAPAS = [
  { key: "simple", label: "Cadastro Simples" },
  { key: "exam", label: "Exame Admissional" },
  { key: "trial", label: "Período de Teste" },
  { key: "complete", label: "Cadastro Completo" },
  { key: "active", label: "Ativação" },
] as const;
export type ChaveEtapa = (typeof ETAPAS)[number]["key"];

const ATENCAO = new Set(["attention", "failed"]);

/** A etapa em que a pessoa está: a primeira que não foi feita (o mesmo "Etapa atual" da lista do Simples). */
export const etapaAtual = (etapas: Etapa[]) =>
  etapas.find((s) => s.state !== "done" && s.state !== "legacy") ?? etapas[etapas.length - 1];

export type Funil = { key: ChaveEtapa; label: string; pessoas: Pessoa[]; atencao: Pessoa[] }[];

/** Quantos candidatos estão parados em cada etapa da admissão; atenção = prazo vencido ou resultado que pede o DP. */
export function funilDaAdmissao(candidatos: Pessoa[], etapas: (p: Pessoa) => Etapa[]): Funil {
  const funil: Funil = ETAPAS.map((e) => ({ key: e.key, label: e.label, pessoas: [], atencao: [] }));
  for (const p of candidatos) {
    const atual = etapaAtual(etapas(p));
    const f = funil.find((x) => x.key === atual?.key);
    if (!f) continue;
    f.pessoas.push(p);
    if (atual && ATENCAO.has(atual.state)) f.atencao.push(p);
  }
  return funil;
}

// ---------- Período de teste ----------

export type ResumoPeriodo = {
  aguardando: Pessoa[];
  andamento: Pessoa[];
  /** Em andamento terminando em até 7 dias (vence hoje incluso). */
  terminando: Pessoa[];
  /** Prazo encerrado (ou vence hoje) e sem decisão do DP. */
  decidir: Pessoa[];
  aprovados: Pessoa[];
  reprovados: Pessoa[];
  cancelados: Pessoa[];
};
export const PERTO = 7;

export function resumoDoPeriodo(
  comPeriodo: Pessoa[],
  info: (p: Pessoa) => InfoPeriodo | null,
  dia: string,
): ResumoPeriodo {
  const r: ResumoPeriodo = {
    aguardando: [],
    andamento: [],
    terminando: [],
    decidir: [],
    aprovados: [],
    reprovados: [],
    cancelados: [],
  };
  for (const p of comPeriodo) {
    const k = info(p)?.kind;
    if (k === "waiting") r.aguardando.push(p);
    else if (k === "running") {
      r.andamento.push(p);
      if (diasEntre(dia, p.trial!.end) <= PERTO) r.terminando.push(p);
    } else if (k === "today" || k === "ended") {
      r.decidir.push(p);
      if (k === "today") r.terminando.push(p);
    } else if (k === "approved") r.aprovados.push(p);
    else if (k === "rejected") r.reprovados.push(p);
    else if (k === "cancelled") r.cancelados.push(p);
  }
  return r;
}

/** Dias corridos do período já passados (0 antes de começar; o total depois do fim), para a barra da linha. */
export function diasPassados(t: Periodo, dia: string) {
  const total = Math.max(t.days || 0, 0);
  if (dia < t.start) return 0;
  return Math.min(total, diasEntre(t.start, dia) + 1);
}

export type FiltroPeriodo = "todos" | "decidir" | "terminando" | "andamento" | "decididos";
export function filtrarPeriodo(lista: Pessoa[], filtro: FiltroPeriodo, r: ResumoPeriodo) {
  if (filtro === "todos") return lista;
  const em =
    filtro === "decidir"
      ? r.decidir
      : filtro === "terminando"
        ? r.terminando
        : filtro === "andamento"
          ? [...r.aguardando, ...r.andamento]
          : [...r.aprovados, ...r.reprovados, ...r.cancelados];
  const ids = new Set(em.map((p) => p.id));
  return lista.filter((p) => ids.has(p.id));
}

// ---------- Checklists (Admissão e Demissão) ----------

/** O mínimo do resumo de checklist que as contas usam (o Resumo de checklist/regras.ts). */
export type ResumoItens = {
  linhas: unknown[];
  abertos: unknown[];
  semDono: unknown[];
  vencidos: unknown[];
  completo: boolean;
};

export type ResumoChecklist = {
  abertas: number;
  itensAbertos: number;
  semDono: number;
  vencidos: number;
  comVencido: Pessoa[];
  semDonoPessoas: Pessoa[];
};

export function resumoDoChecklist(abertas: { p: Pessoa; r: ResumoItens }[]): ResumoChecklist {
  return {
    abertas: abertas.length,
    itensAbertos: abertas.reduce((a, x) => a + x.r.abertos.length, 0),
    semDono: abertas.reduce((a, x) => a + x.r.semDono.length, 0),
    vencidos: abertas.reduce((a, x) => a + x.r.vencidos.length, 0),
    comVencido: abertas.filter((x) => x.r.vencidos.length).map((x) => x.p),
    semDonoPessoas: abertas.filter((x) => x.r.semDono.length).map((x) => x.p),
  };
}

/** Itens feitos (ou não aplicáveis) de uma pessoa, para a barra. */
export const feitos = (r: ResumoItens) => r.linhas.length - r.abertos.length;

export type FiltroChecklist = "todos" | "vencidos" | "semDono";
export function filtrarChecklist<T extends { r: ResumoItens }>(lista: T[], filtro: FiltroChecklist) {
  if (filtro === "vencidos") return lista.filter((x) => x.r.vencidos.length);
  if (filtro === "semDono") return lista.filter((x) => x.r.semDono.length);
  return lista;
}

// ---------- Uniforme a devolver (Demissão) ----------

/** Peças que estão com a pessoa, por nome (saldo positivo de cada peça), da mais numerosa para a menos. */
export function pecasADevolver(
  pecas: { id: string; name: string }[],
  saldo: (pecaId: string) => number,
): { nome: string; quantidade: number }[] {
  return pecas
    .map((u) => ({ nome: u.name, quantidade: Math.max(saldo(u.id), 0) }))
    .filter((x) => x.quantidade > 0)
    .sort((a, b) => b.quantidade - a.quantidade || a.nome.localeCompare(b.nome, "pt-BR"));
}

export const textoDasPecas = (lista: { nome: string; quantidade: number }[]) =>
  lista.map((x) => x.nome + " ×" + x.quantidade).join(" · ");
