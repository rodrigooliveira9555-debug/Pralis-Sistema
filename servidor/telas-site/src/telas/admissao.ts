import { ITENS } from "@cicluz/shared/dp/checklist-itens.ts";
import { site, type CicluzPeople, type Pessoa } from "../site/globais.ts";
import { itensDaTela, manualFeito, type Estado, type ItemTela, type Situacao } from "./checklist/regras.ts";
import type { ConfigChecklist } from "./checklist/tipos.ts";
import type { ItemChecklist } from "@cicluz/shared/dp/checklist.ts";
import { ResumoAdmissao, TopoAdmissao } from "./pessoas/Admissao.tsx";

// DES - Admissão / Contratação (DP bloco 05b): o checklist da admissão de cada pessoa. A situação de cada item sai da tela dele —
// Cadastro Simples, Exame, Período de Teste, Cadastro Completo e ativação (telas/cadastro/etapas.ts, com os dados do servidor); Documentos,
// Contrato e Uniformes (telas do site) — e nunca é copiada. O servidor guarda só o que é manual: responsável, prazo, observação e a
// situação da Capacitação (sem tela própria) e do "não aplicável" do uniforme. "Admissão regularizada" não trava a ativação.

/** Estado da etapa (P.stages) → estado da linha. */
const DA_ETAPA: Record<string, Estado> = {
  done: "feito",
  legacy: "na",
  progress: "andamento",
  pending: "pendente",
  attention: "atencao",
  failed: "bloqueado",
  blocked: "bloqueado",
};

const ITENS_ADMISSAO: ItemTela[] = itensDaTela(ITENS.admissao, {
  cadastro: { etapa: "simple" },
  exame: { etapa: "exam", abrir: (p) => site().showExams?.({ personId: p.id, type: "ADMISSIONAL" }) },
  periodo: { etapa: "trial", abrir: (p) => site().showTrial?.({ personId: p.id }) },
  completo: { etapa: "complete" },
  documentos: { abrir: () => site().CicluzDocuments?.show() },
  contrato: { abrir: (p) => site().CicluzDocuments?.show({ cat: "contrato", personId: p.id }) },
  uniforme: {
    segue: "Segue os lançamentos de uniforme",
    abrir: (p) => site().showUniforms?.("launch", { collaboratorId: p.id }),
  },
  ativacao: { etapa: "active" },
});

function documentos(p: Pessoa): Situacao {
  const D = site().CicluzDocuments;
  if (!D) return { estado: "pendente", texto: "Tela de Documentos indisponível" };
  const cats = D.CATS.filter((c) => c.id !== "contrato");
  let feito = 0,
    na = 0,
    rev = 0;
  for (const c of cats) {
    const s = D.catState(p.id, c.id);
    if (s === "done") feito++;
    else if (s === "na") na++;
    else if (s === "review") rev++;
  }
  const ap = cats.length - na;
  if (!ap) return { estado: "na", texto: "Nenhum se aplica" };
  const t = feito + " de " + ap + " conferidos";
  return feito === ap
    ? { estado: "feito", texto: t }
    : { estado: rev ? "andamento" : "pendente", texto: t + (rev ? " · " + rev + " aguardando conferência" : "") };
}
function contrato(p: Pessoa): Situacao {
  const s = site().CicluzDocuments?.catState(p.id, "contrato");
  return s === "done"
    ? { estado: "feito", texto: "Conferido pelo DP" }
    : s === "na"
      ? { estado: "na", texto: "Não aplicável" }
      : s === "review"
        ? { estado: "andamento", texto: "Aguardando conferência" }
        : { estado: "pendente", texto: "Pendente" };
}
function uniforme(p: Pessoa, m: ItemChecklist | null): Situacao {
  if (m?.situacao === "nao_aplicavel") return { estado: "na", texto: "Não aplicável" };
  const r = site().CicluzUniformStore?.previstoDoColaborador(p.id);
  if (!r?.referencia) return { estado: "pendente", texto: "Cargo sem referência de uniforme" };
  const t = r.entregue + " de " + r.previsto + " peça" + (r.previsto > 1 ? "s" : "");
  return r.entregue >= r.previsto
    ? { estado: "feito", texto: t }
    : { estado: r.entregue ? "andamento" : "pendente", texto: t };
}
function situacao(P: CicluzPeople, p: Pessoa, def: ItemTela, m: ItemChecklist | null): Situacao {
  if (def.id === "exame" && !P.podeVerSaude()) return { estado: "bloqueado", texto: "Sem acesso a dado de saúde" };
  if (def.etapa) {
    const s = P.stages(p).find((x) => x.key === def.etapa);
    return { estado: (s && DA_ETAPA[s.state]) || "pendente", texto: s?.text || "—" };
  }
  return def.id === "documentos"
    ? documentos(p)
    : def.id === "contrato"
      ? contrato(p)
      : def.id === "uniforme"
        ? uniforme(p, m)
        : manualFeito(m);
}

export const ADMISSAO: ConfigChecklist = {
  viewId: "admission-view",
  titulo: "DES - Admissão / Contratação",
  tituloCurto: "Admissão / Contratação",
  processo: "admissao",
  nota: "Checklist da admissão de cada pessoa. A situação de cada item vem da tela dele; aqui o DP define quem responde pela pendência, o prazo e a observação. Admissão regularizada é diferente de Cadastro Completo e não trava a ativação.",
  itens: ITENS_ADMISSAO,
  situacao,
  pessoas: (P) => P.get().people.filter((p) => !p.demo && (p.status === "CANDIDATO" || p.status === "ATIVO")),
  rotulo: (_P, p) => p.name + (p.status === "ATIVO" ? " (ativo)" : " (candidato)"),
  podeEditar: () => true,
  emAberto: (p, r) => p.status === "CANDIDATO" || !r.completo,
  tituloLista: "Admissões em aberto",
  vazio: "Nenhuma admissão em aberto.",
  textoCompleto: "Admissão regularizada: todos os itens feitos ou não aplicáveis.",
  rotuloCompleto: "Regularizada",
  rotuloProgresso: "Progresso da admissão",
  Topo: TopoAdmissao,
  Resumo: ResumoAdmissao,
};
