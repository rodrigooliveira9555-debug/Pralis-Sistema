import { hoje } from "../../site/formato.ts";
import { novoId } from "../../site/documento.ts";
import type { Exame, Pessoa } from "../../site/globais.ts";
import type { ExameDaTela } from "./conversao.ts";
import * as E from "./etapas.ts";
import * as R from "./registro.ts";

// window.CicluzPeople: o que as outras telas usam do cadastro de pessoas, com os nomes de sempre. As regras são de etapas.ts; os dados e as
// gravações, de registro.ts.

const exames = () => R.lidos().exams;
/** •••.982.247-••; o que já veio mascarado do servidor fica como está. */
export const cpfMascarado = (cpf: string | undefined) => {
  const texto = String(cpf || "");
  if (texto.includes("•")) return texto;
  const d = texto.replace(/\D/g, "");
  return d.length === 11 ? "•••." + d.slice(3, 6) + "." + d.slice(6, 9) + "-••" : "—";
};

const foiAdmitido = (p: Pessoa) => p.status === "ATIVO" || p.status === "INATIVO";
/** Quem aparece nas listas de escolha: os colaboradores, não os candidatos (os Uniformes passam a regra deles). */
function selecionaveis(aceita: (p: Pessoa) => boolean = foiAdmitido) {
  R.carregar();
  return R.lidos()
    .people.filter(aceita)
    .map((p) => ({
      id: p.id,
      name: p.name,
      jobName: p.jobName || "",
      jobKey: p.jobKey || "",
      orgUnitIds: p.orgUnitIds || [],
      postoId: p.postoId || "",
      active: p.status === "ATIVO",
      status: p.status,
      trial: p.trial,
    }));
}

const NOME_DA_SITUACAO: Record<string, string> = {
  pending: "Pendente",
  progress: "Em andamento",
  done: "Concluída",
  blocked: "Bloqueada",
  failed: "Não aprovado",
  attention: "Atenção",
  legacy: "Anterior",
};
type LinhaDoTempo = {
  create(o: {
    layout: string;
    label: string;
    steps: { label: string; state: string; status: string | undefined; text: string }[];
    current: number;
  }): { el: HTMLElement };
};
/** A linha do tempo das etapas (base/pecas/etapas.ts), um nó pronto do site. */
function linhaDoTempo(p: Pessoa) {
  const etapas = E.etapasDe(p, exames(), hoje());
  const S = (window as unknown as { CicluzStepper: LinhaDoTempo }).CicluzStepper;
  return S.create({
    layout: "timeline",
    label: "Etapas de admissão",
    steps: etapas.map((e) => ({ label: e.label, state: e.state, status: NOME_DA_SITUACAO[e.state], text: e.text })),
    current: E.posicaoAtual(etapas),
  }).el;
}
/** Os candidatos cujo período de teste pede o DP hoje: vence hoje ou já encerrou. */
const avisosDePeriodo = () =>
  R.lidos()
    .people.filter((p) => p.status === "CANDIDATO" && E.passaPeloTeste(p))
    .flatMap((p) => {
      const info = E.prazoDoPeriodo(p, hoje());
      return info?.kind === "ended" || info?.kind === "today" ? [{ p, info }] : [];
    });

async function copiarLink(id: string) {
  const link = R.linkDe(R.porId(id));
  if (!link) return false;
  try {
    await navigator.clipboard.writeText(link);
    return true;
  } catch {
    // Sem a permissão da área de transferência: copia pela seleção, como antes.
    const caixa = document.createElement("textarea");
    caixa.value = link;
    document.body.append(caixa);
    caixa.select();
    const ok = document.execCommand("copy");
    caixa.remove();
    return ok;
  }
}

export const criarPonte = (telas: { editarSimples(id: string | null): void; abrirCompleto(codigo: string): void }) => ({
  load: R.carregar,
  transact: R.transacao,
  get: R.lidos,
  failed: R.falhou,
  byId: R.porId,
  selectable: selecionaveis,
  sincronizar: R.sincronizar,
  anotar: R.anotar,
  podeEditar: R.podeEditar,
  podeVerSaude: R.podeVerSaude,
  maskCpf: cpfMascarado,
  vincularPosto: R.vincularPosto,

  stages: (p: Pessoa) => E.etapasDe(p, exames(), hoje()),
  nextStep: (p: Pessoa) => E.proximoPasso(p, exames(), hoje()),
  stepper: linhaDoTempo,
  isApto: (p: Pessoa) => E.estaApto(p, exames()),
  isFlow2: E.passaPeloTeste,
  inAdmission: E.emAdmissao,
  examReady: E.prontoParaExame,
  trialReady: (p: Pessoa) => E.prontoParaTeste(p, exames()),
  completeReady: (p: Pessoa) => E.prontoParaCompleto(p, exames()),
  trialInfo: (p: Pessoa) => E.prazoDoPeriodo(p, hoje()),
  trialDays: E.diasDoTeste,
  trialAlerts: avisosDePeriodo,
  salvarExame: (e: object) => R.salvarExame(e as ExameDaTela),
  excluirExame: (e: object) => R.excluirExame(e as Exame & { versao?: number }),
  salvarPeriodo: R.salvarPeriodo,
  decidirPeriodo: R.decidirPeriodo,
  salvarExperiencia: R.salvarExperiencia,
  avisoExperiencia: R.avisoExperiencia,

  generateLink: (id: string) => R.gerarLink(id, novoId),
  copyLink: copiarLink,
  openComplete: (id: string) => {
    const codigo = R.porId(id)?.complete?.token;
    if (codigo) telas.abrirCompleto(codigo);
    return !!codigo;
  },
  editSimple: telas.editarSimples,

  activate: R.ativar,
  setInactive: R.mudarInativo,
  inDismissal: E.emDesligamento,
  dismissalExams: (p: Pessoa) => E.examesDemissionais(p, exames()),
  startDismissal: R.iniciarDesligamento,
  concludeDismissal: R.concluirDesligamento,
  cancelDismissal: R.cancelarDesligamento,
});
