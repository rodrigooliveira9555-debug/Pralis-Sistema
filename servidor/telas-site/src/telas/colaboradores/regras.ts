import type {
  Avaliacao,
  CicluzPeople,
  Exame,
  LinhaDeExame,
  MovimentoUniforme,
  Ocorrencia,
  Pessoa,
  RegistroDocumento,
} from "../../site/globais.ts";
import { dataBR, dobrar } from "../../site/formato.ts";

// Regras de tela do DES - Cadastro Colaborador (antes em dist/collaborators.js), sem React e sem DOM: a ordem da lista, as frases e
// as linhas de cada tabela da ficha, com os mesmos textos da tela antiga. Os dados continuam sendo lidos das outras telas do site
// pelo id da pessoa (exames, ocorrências, uniformes, avaliações, documentos e contratos): nada é copiado.

export const SITUACAO: Record<string, [string, string]> = {
  ATIVO: ["Ativo", "p-green"],
  INATIVO: ["Inativo", "p-red"],
  CANDIDATO: ["Em admissão", "p-yellow"],
};
export const situacao = (p: Pessoa): [string, string] => SITUACAO[p.status] || [p.status, ""];
export const PILL_DA_ETAPA: Record<string, string> = {
  done: "p-green",
  pending: "p-yellow",
  progress: "p-yellow",
  attention: "p-red",
  failed: "p-red",
  blocked: "p-red",
};
const ORDEM: Record<string, number> = { ATIVO: 0, CANDIDATO: 1, INATIVO: 2 };

/** Candidato que passou por todas as etapas e só falta ativar. */
export const podeAtivar = (P: CicluzPeople, p: Pessoa) =>
  p.status === "CANDIDATO" && P.completeReady(p) && p.complete?.status === "concluido";

export const ultimaEtapaFeita = (P: CicluzPeople, p: Pessoa) =>
  [...P.stages(p)].reverse().find((s) => s.state === "done")?.label || "Nenhuma";

/** Lista: ativos, inativos e candidatos prontos para ativar (os em andamento ficam no Acompanhamento), filtrados pelo nome. */
export function lista(P: CicluzPeople, pessoas: Pessoa[], busca: string) {
  const q = dobrar(busca);
  const todos = pessoas.filter((p) => p.status !== "CANDIDATO" || podeAtivar(P, p));
  const linhas = todos
    .filter((p) => !q || dobrar(p.name).includes(q))
    .sort((a, b) => (ORDEM[a.status] ?? 0) - (ORDEM[b.status] ?? 0) || a.name.localeCompare(b.name, "pt-BR"));
  const n = (s: string) => todos.filter((p) => p.status === s).length;
  const frase =
    n("ATIVO") +
    " ativo(s) · " +
    n("INATIVO") +
    " inativo(s)" +
    (n("CANDIDATO") ? " · " + n("CANDIDATO") + " aguardando ativação" : "") +
    ". Ativos primeiro; candidatos em andamento ficam em Acompanhamento da admissão.";
  return { linhas, frase, vazio: q ? "Nenhum colaborador com esse nome." : "Nenhum colaborador cadastrado." };
}

/** Candidatos do seletor do Acompanhamento (o escolhido fica mesmo que já ativado). */
export function candidatos(pessoas: Pessoa[], escolhido: string, busca: string) {
  const q = dobrar(busca);
  return pessoas
    .filter((x) => !x.demo)
    .filter((p) => p.id === escolhido || (p.status === "CANDIDATO" && dobrar(p.name).includes(q)))
    .map((p) => ({ valor: p.id, texto: p.name + (p.status === "CANDIDATO" ? "" : " (já ativado)") }));
}

export const textoAtivar = (p: Pessoa) =>
  p.name +
  " concluiu o Exame Admissional (APTO), o Período de Teste (aprovado) e o Cadastro Completo. Ao ativar, passa a constar como colaborador ativo e fica disponível em Ocorrências e Uniformes.";
export const textoInativo = (p: Pessoa, inativo: boolean) =>
  inativo
    ? p.name + " continuará com todo o histórico, marcado como inativo. Nenhum desligamento é executado pelo sistema."
    : p.name + " voltará a constar como ativo.";

/** Linhas de termo e valor (dl da ficha). O valor vazio vira "—". */
export type Linhas = [string, string | undefined][];

export const situacaoDoExame = (e: Exame | undefined) =>
  !e
    ? "Nenhum exame demissional registrado"
    : e.type +
      " · " +
      e.scheduleStatus +
      (e.date ? " em " + dataBR(e.date) + (e.time ? " " + e.time : "") : "") +
      " · resultado: " +
      e.result;

export function entrevista(p: Pessoa): Linhas {
  const iv = p.interview!;
  return [
    ["Data e horário", dataBR(iv.date) + (iv.time ? " às " + iv.time : "")],
    ["Status", iv.status],
    ["Continuidade", iv.continuedAt ? "Em " + dataBR(iv.continuedAt.slice(0, 10)) : "Não"],
    ["Observações", iv.notes],
  ];
}

export function periodoDeTeste(p: Pessoa, prazo: string | undefined): Linhas {
  const tr = p.trial!;
  return [
    ["Período", dataBR(tr.start) + " a " + dataBR(tr.end) + " (" + tr.days + " dias corridos)"],
    ["Status", tr.status],
    ["Prazo", prazo],
    [
      "Decisão do DP",
      tr.decision
        ? (tr.decision === "aprovado" ? "Aprovado para continuidade" : "Não aprovado") +
          " em " +
          dataBR(tr.decidedAt!.slice(0, 10))
        : "Pendente",
    ],
    ["Observações", tr.notes],
  ];
}

/** Desligamento (o atual ou o último), com o exame demissional ligado a ele. */
export function desligamento(p: Pessoa, exame: Exame | undefined): Linhas {
  const dm = p.dismissal!;
  return [
    ["Situação", dm.status === "concluido" ? "Concluído — colaborador inativo" : "Em andamento"],
    ["Iniciado em", dataBR(dm.startedDay)],
    ["Data do desligamento", dm.date ? dataBR(dm.date) : "Aguardando conclusão pelo DP"],
    [
      "Exame demissional",
      dm.status === "concluido" && !exame && dm.examId
        ? "Registro removido do histórico de exames"
        : situacaoDoExame(exame),
    ],
    ["Observações", dm.notes],
  ];
}

export function dadosPessoais(
  p: Pessoa,
  cpf: ((v: string) => string) | undefined,
  telefone: ((v: string) => string) | undefined,
): Linhas {
  const [st] = situacao(p);
  return [
    ["Nome completo", p.name],
    ["CPF", p.cpf && cpf ? cpf(p.cpf) : ""],
    ["Data de nascimento", dataBR(p.birthDate)],
    ["RG", p.rg],
    ["Função / cargo", p.jobName],
    ["Setor", p.sector],
    ["Turno", p.shift],
    ["Data de admissão", dataBR(p.admissionDate)],
    ["WhatsApp", p.whatsapp && telefone ? telefone(p.whatsapp) : ""],
    [
      "Status",
      st +
        (p.status === "INATIVO" && p.dismissal?.status === "concluido"
          ? " desde " + dataBR(p.dismissal.date) + " (desligamento)"
          : p.activatedAt
            ? " desde " + dataBR(p.activatedAt.slice(0, 10))
            : ""),
    ],
  ];
}

/** Linha de tabela da ficha: células de texto ("" e nada viram "—") ou um botão (pelo índice). */
export type Linha = { cancelada?: boolean; celulas: (string | number | null | undefined | { botao: string })[] };

export const TIPO_DE_EXAME: Record<string, string> = { "MUDANÇA DE FUNÇÃO": "MUDANÇA DE RISCOS OCUPACIONAIS" };

export function examesDaFicha(linhas: LinhaDeExame[], exames: Exame[]): Linha[] {
  const porId = new Map(exames.map((e) => [e.id, e]));
  return linhas.map((x) => {
    const e = porId.get(x.id);
    return {
      cancelada: e?.scheduleStatus === "Cancelado",
      celulas: [
        x.date ? dataBR(x.date) + (e?.time ? " " + e.time : "") : "—",
        TIPO_DE_EXAME[x.type] || x.type,
        x.provider || "—",
        x.address || "—",
        x.status,
        x.result,
        x.aso,
        x.file ? { botao: "Ver ASO" } : "",
      ],
    };
  });
}

export const ocorrenciasDaFicha = (lista: Ocorrencia[]): Linha[] =>
  [...lista]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((r) => ({
      cancelada: /^Cancelad/.test(r.status),
      celulas: [
        dataBR(r.date),
        r.type,
        r.matrixLabel || "—",
        r.days || "—",
        r.status,
        r.communicated,
        (r.reason || "").slice(0, 120),
      ],
    }));

const CATEGORIA: Record<string, string> = { produto: "Produto", ambiente: "Ambiente", servico: "Serviço" };
const pct = (v: number | null) => (v == null ? "—" : String(v).replace(".", ",") + "%");
export const avaliacoesDaFicha = (lista: Avaliacao[]): Linha[] =>
  [...lista]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((e) => ({
      celulas: [
        dataBR(e.createdAt.slice(0, 10)),
        e.mode === "individual" ? "Individual" : "Equipe · " + (CATEGORIA[e.category || ""] || ""),
        pct(e.pct),
        e.bad + " critério(s)",
      ],
    }));

export const assinaturasDaFicha = (lista: { nome: string; r: RegistroDocumento }[]): Linha[] =>
  lista.map(({ nome, r }) => ({
    celulas: [
      nome + (r.label ? " — " + r.label : ""),
      r.signMode || "Física",
      r.printedAt ? dataBR(r.printedAt.slice(0, 10)) : "—",
      r.esign?.signedAt
        ? dataBR(r.esign.signedAt) + " (externa)"
        : r.signedCollectedAt
          ? dataBR(r.signedCollectedAt) + " (física)"
          : "—",
      r.state === "done" ? "Concluído" : r.state === "review" ? "Aguardando conferência" : "Pendente",
    ],
  }));

const SITUACAO_DO_MOVIMENTO: Record<string, string> = {
  ATIVO: "Registrado",
  CORRIGIDO: "Corrigido",
  CANCELADO: "Cancelado",
};
export function uniformesDaFicha(
  movimentos: MovimentoUniforme[],
  nomeDoUniforme: (id: string) => string,
  dinheiro: (c: number) => string,
): Linha[] {
  const linhas: Linha[] = [];
  for (const m of [...movimentos].sort((a, b) => b.date.localeCompare(a.date)))
    for (const i of m.items)
      linhas.push({
        cancelada: m.status === "CANCELADO",
        celulas: [
          dataBR(m.date),
          m.type,
          nomeDoUniforme(i.uniformId),
          i.quantity,
          m.type === "VENDIDO" && Number.isInteger(i.unitPrice) ? dinheiro(i.unitPrice! * i.quantity) : "—",
          SITUACAO_DO_MOVIMENTO[m.status] || m.status,
        ],
      });
  return linhas;
}

/** Histórico geral: eventos do cadastro mais os registros das outras telas, do mais novo para o mais antigo. */
export function historicoGeral(
  p: Pessoa,
  ocorrencias: Ocorrencia[],
  avaliacoes: Avaliacao[],
  movimentos: MovimentoUniforme[],
  nomeDoUniforme: (id: string) => string,
): Linha[] {
  const eventos = [
    ...(p.history || []).map((h) => ({ at: h.at, text: h.text })),
    ...ocorrencias.map((r) => ({
      at: r.createdAt,
      text: "Ocorrência " + r.type + " de " + dataBR(r.date) + " · " + r.status,
    })),
    ...avaliacoes.map((e) => ({
      at: e.createdAt,
      text: "Avaliação " + (e.mode === "individual" ? "individual" : "em equipe") + " · " + pct(e.pct),
    })),
    ...movimentos.map((m) => ({
      at: m.createdAt,
      text:
        "Uniforme " +
        m.type +
        " em " +
        dataBR(m.date) +
        ": " +
        m.items.map((i) => nomeDoUniforme(i.uniformId) + " ×" + i.quantity).join(", ") +
        (m.status === "CANCELADO" ? " · cancelado" : m.status === "CORRIGIDO" ? " · corrigido" : ""),
    })),
  ]
    .filter((e) => e.at)
    .sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return eventos.map((e) => ({ celulas: [new Date(e.at!).toLocaleString("pt-BR"), e.text] }));
}
