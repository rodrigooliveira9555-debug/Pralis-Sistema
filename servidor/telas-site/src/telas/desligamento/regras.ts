import type { ItemChecklist } from "@cicluz/shared/dp/checklist.ts";
import { situacaoDoChecklist, type ItemDevolucao } from "@cicluz/shared/dp/devolucoes-regras.ts";
import type { CicluzPeople, Exame, Pessoa } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import { manualFeito, type ItemTela, type Linha, type Situacao } from "../checklist/regras.ts";

// Desligamento: qual desligamento vale, de onde vem a situação dos itens da demissão e os avisos antes de concluir. Sem React.

/** O desligamento que vale aqui: em andamento, ou concluído de quem segue inativo (reativado depois, começa outro). */
export const atual = (p: Pessoa) =>
  p.dismissal && (p.dismissal.status === "andamento" || p.status === "INATIVO") ? p.dismissal : null;

export const situacaoDoExame = (e: Exame | undefined) =>
  !e
    ? "Nenhum exame demissional registrado"
    : e.type +
      " · " +
      e.scheduleStatus +
      (e.date ? " em " + dataBR(e.date) + (e.time ? " " + e.time : "") : "") +
      " · resultado: " +
      e.result;

export const exameDo = (P: CicluzPeople, p: Pessoa) =>
  atual(p)?.status === "concluido" ? P.get().exams.find((e) => e.id === p.dismissal!.examId) : P.dismissalExams(p)[0];

function exame(P: CicluzPeople, p: Pessoa): Situacao {
  if (!atual(p)) return { estado: "bloqueado", texto: "Inicie o desligamento" };
  const e = exameDo(P, p);
  if (!e) return { estado: "pendente", texto: "Sem exame demissional" };
  return e.result === "APTO"
    ? { estado: "feito", texto: "APTO" }
    : e.result === "NÃO APTO"
      ? { estado: "atencao", texto: "NÃO APTO · análise do DP" }
      : { estado: "andamento", texto: e.scheduleStatus + (e.date ? " · " + dataBR(e.date) : "") };
}
function uniforme(n: number, m: ItemChecklist | null): Situacao {
  if (m?.situacao === "nao_aplicavel") return { estado: "na", texto: "Não aplicável" };
  return n
    ? { estado: "pendente", texto: n + " peça" + (n > 1 ? "s" : "") + " com o colaborador" }
    : { estado: "feito", texto: "Nenhuma peça com o colaborador" };
}
function conclusao(p: Pessoa): Situacao {
  const d = atual(p);
  return d?.status === "concluido"
    ? { estado: "feito", texto: "Concluído em " + dataBR(d.date) }
    : d
      ? { estado: "pendente", texto: "Em andamento" }
      : { estado: "bloqueado", texto: "Não iniciado" };
}

export function situacao(
  P: CicluzPeople,
  p: Pessoa,
  def: ItemTela,
  m: ItemChecklist | null,
  pecasComColaborador: (id: string) => number,
  devolucoes: readonly ItemDevolucao[] = [],
): Situacao {
  if (def.id === "exame")
    return P.podeVerSaude() ? exame(P, p) : { estado: "bloqueado", texto: "Sem acesso a dado de saúde" };
  if (def.id === "uniforme") return uniforme(pecasComColaborador(p.id), m);
  if (def.id === "conclusao") return conclusao(p);
  // Crachá, chave e EPI fora do Uniformes (0075, P-90): da lista de devolução da pessoa; sem nada lançado, o DP pode marcar não aplicável.
  if (def.id === "devolucao") {
    if (!atual(p)) return { estado: "bloqueado", texto: "Inicie o desligamento" };
    return situacaoDoChecklist(
      devolucoes.filter((d) => d.colaboradorId === p.id),
      m?.situacao === "nao_aplicavel",
    );
  }
  return manualFeito(m);
}

/** O sistema aponta o que precisa de análise antes de concluir; concluir continua sendo decisão do DP. */
export function avisosDaConclusao(e: Exame | undefined, abertos: Linha[]) {
  const itens = abertos.filter((l) => l.def.id !== "conclusao" && l.def.id !== "exame");
  return [
    !e
      ? "Não há exame demissional registrado para este desligamento."
      : e.result === "NÃO APTO"
        ? "O exame demissional teve resultado NÃO APTO (inapto)."
        : e.result !== "APTO"
          ? "O exame demissional ainda está pendente (" + e.scheduleStatus + ", " + e.result.toLowerCase() + ")."
          : "",
    itens.length ? "Checklist em aberto: " + itens.map((l) => l.def.nome).join(", ") + "." : "",
  ].filter(Boolean);
}
