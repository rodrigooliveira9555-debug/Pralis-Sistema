import type { Etapa, Exame, InfoPeriodo, Pessoa } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import { diasEntre } from "../pessoas/regras.ts";

// As etapas da admissão e os prazos, calculados dos registros a cada desenho (nunca guardados, para não discordarem deles):
// Cadastro Simples → Exame Admissional (APTO) → Período de Teste (aprovado) → Cadastro Completo → ativação. Antes em dist/people.js.

const plural = (n: number) => (n > 1 ? "s" : "");
/** Dias corridos do período, contando o primeiro e o último; sem datas ou com o fim antes do início, nada. */
export const diasDoTeste = (inicio: string, fim: string) =>
  inicio && fim && fim >= inicio ? diasEntre(inicio, fim) + 1 : null;

const VENCE_HOJE =
  "O período de teste deste candidato termina hoje. Prepare a decisão do Departamento Pessoal.";
const ENCERRADO =
  "O período de teste deste candidato foi encerrado. É necessário registrar a decisão do Departamento Pessoal.";

/** O prazo do período de teste: a situação e, quando pede o DP, o aviso. */
export function prazoDoPeriodo(p: Pessoa, hoje: string): InfoPeriodo | null {
  const t = p.trial;
  if (!t?.start || !t.end) return null;
  if (t.decision === "aprovado") return { kind: "approved", text: "Aprovado para continuidade" };
  if (t.decision === "reprovado") return { kind: "rejected", text: "Não aprovado" };
  if (t.status === "Cancelado") return { kind: "cancelled", text: "Cancelado" };
  if (hoje < t.start)
    return {
      kind: "waiting",
      text: "Aguardando início em " + dataBR(t.start) + " (faltam " + diasEntre(hoje, t.start) + " dia(s))",
    };
  if (hoje === t.end) return { kind: "today", text: "Vence hoje (" + dataBR(t.end) + ")", alert: VENCE_HOJE };
  if (hoje < t.end) {
    const n = diasEntre(hoje, t.end);
    return { kind: "running", text: "Em andamento · " + n + " dia" + plural(n) + " restante" + plural(n) };
  }
  return {
    kind: "ended",
    text: "Prazo encerrado em " + dataBR(t.end) + " · aguardando decisão do DP",
    alert: ENCERRADO,
  };
}

/* Os exames de uma pessoa, do mais novo para o mais antigo. */
const doTipo = (p: Pessoa, exames: Exame[], tipo: string) =>
  exames
    .filter((e) => e.personId === p.id && e.type === tipo && e.scheduleStatus !== "Cancelado")
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
export const examesAdmissionais = (p: Pessoa, exames: Exame[]) => doTipo(p, exames, "ADMISSIONAL");
/** Os demissionais do desligamento em andamento (os de um desligamento anterior não contam). */
export const examesDemissionais = (p: Pessoa, exames: Exame[]) => {
  const desde = p.dismissal?.startedAt;
  return doTipo(p, exames, "DEMISSIONAL").filter((e) => !desde || String(e.createdAt) >= desde);
};
export const estaApto = (p: Pessoa, exames: Exame[]) => examesAdmissionais(p, exames).some((e) => e.result === "APTO");

/** Quem foi criado pelo fluxo de hoje passa pelo Período de Teste; os cadastros de antes seguem sem ele. */
export const passaPeloTeste = (p: Pessoa) => p.flow === 2;
export const prontoParaExame = (p: Pessoa) => p.simple?.status === "ok";
export const prontoParaTeste = (p: Pessoa, exames: Exame[]) =>
  passaPeloTeste(p) && prontoParaExame(p) && estaApto(p, exames);
export const prontoParaCompleto = (p: Pessoa, exames: Exame[]) =>
  estaApto(p, exames) && (!passaPeloTeste(p) || p.trial?.decision === "aprovado");
/** Quem parou na antiga aba Entrevista, sem aprovação, fica no histórico e fora das listas da admissão. */
export const emAdmissao = (p: Pessoa) =>
  !p.demo &&
  p.status === "CANDIDATO" &&
  !(p.interview && p.interview.status !== "Aprovado para continuidade" && !p.simple);
export const emDesligamento = (p: Pessoa | undefined) =>
  p?.status === "ATIVO" && p.dismissal?.status === "andamento";

type Situacao = Pick<Etapa, "state" | "text">;
const ROTULOS = [
  ["simple", "Cadastro Simples"],
  ["exam", "Exame Admissional"],
  ["trial", "Período de Teste"],
  ["complete", "Cadastro Completo"],
  ["active", "Colaborador Cadastrado"],
] as const;
const comRotulo = (situacoes: Situacao[]): Etapa[] =>
  ROTULOS.map(([key, label], i) => ({ key, label, ...situacoes[i]! }));

const SEM_APTO = "Bloqueada: exame admissional sem resultado APTO";

function doExame(p: Pessoa, exames: Exame[]): Situacao {
  if (!prontoParaExame(p)) return { state: "blocked", text: "Bloqueada: Cadastro Simples não está OK" };
  if (estaApto(p, exames)) return { state: "done", text: "APTO" };
  const e = examesAdmissionais(p, exames)[0];
  if (!e) return { state: "pending", text: "Pendente: agendar exame" };
  if (e.result === "NÃO APTO") return { state: "failed", text: "NÃO APTO · acompanhamento do DP" };
  const quando = e.date ? " · " + dataBR(e.date) + (e.time ? " " + e.time : "") : "";
  return { state: "progress", text: e.scheduleStatus + quando + " · aguardando resultado" };
}
function doTeste(p: Pessoa, exames: Exame[], hoje: string): Situacao {
  if (!passaPeloTeste(p)) return { state: "legacy", text: "Não registrado (cadastro anterior)" };
  const prazo = prazoDoPeriodo(p, hoje);
  if (prazo?.kind === "approved") return { state: "done", text: prazo.text };
  if (!prontoParaTeste(p, exames)) return { state: "blocked", text: SEM_APTO };
  if (!prazo) return { state: "pending", text: "Pendente: registrar início e fim" };
  const estados: Record<string, string> = {
    rejected: "failed",
    cancelled: "failed",
    ended: "attention",
    today: "attention",
  };
  return { state: estados[prazo.kind] ?? "progress", text: prazo.text };
}
function doCompleto(p: Pessoa, exames: Exame[]): Situacao {
  if (!prontoParaCompleto(p, exames))
    return {
      state: "blocked",
      text: estaApto(p, exames) ? "Bloqueada: Período de Teste sem aprovação" : SEM_APTO,
    };
  if (p.complete?.status === "concluido")
    return { state: "done", text: "Concluído em " + dataBR(p.complete.savedAt?.slice(0, 10)) };
  return p.complete?.token
    ? { state: "progress", text: "Link gerado · aguardando preenchimento" }
    : { state: "pending", text: "Pendente: gerar link" };
}
function daAtivacao(p: Pessoa): Situacao {
  if (p.status === "ATIVO") return { state: "done", text: "Ativo desde " + dataBR(p.activatedAt?.slice(0, 10)) };
  if (p.status === "INATIVO") return { state: "done", text: "Inativo" };
  return p.complete?.status === "concluido"
    ? { state: "pending", text: "Aguardando ativação pelo DP" }
    : { state: "blocked", text: "Ainda não ativado" };
}

export function etapasDe(p: Pessoa, exames: Exame[], hoje: string): Etapa[] {
  if (p.demo) {
    const antiga = { state: "legacy", text: "Cadastro anterior (demonstração)" };
    return comRotulo([
      antiga,
      antiga,
      antiga,
      antiga,
      { state: "done", text: p.status === "ATIVO" ? "Ativo" : "Inativo" },
    ]);
  }
  const simples: Situacao = !p.simple
    ? { state: "pending", text: "Cadastro pendente" }
    : prontoParaExame(p)
      ? { state: "done", text: "Cadastro OK" }
      : { state: "progress", text: "Cadastro em andamento" };
  return comRotulo([simples, doExame(p, exames), doTeste(p, exames, hoje), doCompleto(p, exames), daAtivacao(p)]);
}

/** A posição da etapa em que a pessoa está; -1 com tudo feito. */
export const posicaoAtual = (etapas: Etapa[]) => etapas.findIndex((e) => e.state !== "done" && e.state !== "legacy");
/** "Etapa: situação" da etapa de agora (com tudo feito, a última). */
export function etapaAtual(etapas: Etapa[]) {
  const e = etapas[posicaoAtual(etapas)] ?? etapas[etapas.length - 1]!;
  return e.label + ": " + e.text;
}

export function proximoPasso(p: Pessoa, exames: Exame[], hoje: string): string {
  const etapas = etapasDe(p, exames, hoje);
  const atual = etapas[posicaoAtual(etapas)];
  if (!atual) return "Fluxo de admissão concluído.";
  const prazo = prazoDoPeriodo(p, hoje);
  switch (atual.key) {
    case "simple":
      return p.simple ? "Revise o Cadastro Simples e marque como OK." : "Preencha e salve o Cadastro Simples.";
    case "exam":
      if (atual.state === "failed")
        return "Resultado NÃO APTO registrado: o DP decide o acompanhamento; o fluxo não avança automaticamente.";
      return atual.state === "progress"
        ? "Registre o resultado do exame quando recebido; com APTO, o candidato segue para o Período de Teste."
        : "Agende o Exame Admissional.";
    case "trial":
      if (atual.state === "failed")
        return (
          "Período de Teste " +
          (prazo?.text ?? "").toLowerCase() +
          ": registro mantido, sem liberar o Cadastro Completo."
        );
      if (atual.state === "attention") return prazo?.alert ?? "";
      return prazo
        ? "Acompanhe o Período de Teste e registre a decisão do DP ao final."
        : "Registre o Período de Teste.";
    case "complete":
      return p.complete?.token ? "Abra o link e conclua o Cadastro Completo." : "Gere o link do Cadastro Completo.";
    default:
      return "Confira os dados e ative o colaborador.";
  }
}
