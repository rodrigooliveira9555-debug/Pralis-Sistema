import type { CicluzPeople, InfoPeriodo, Pessoa } from "../../site/globais.ts";
import { dataBR, dobrar } from "../../site/formato.ts";

// Regras de tela do Período de Teste (antes em dist/trial.js), sem React e sem DOM. O prazo e a decisão continuam calculados pelo
// site (people.js: trialInfo, trialAlerts, trialDays) e gravados no servidor; aqui só o que a tela decide e os textos dela.

export const SITUACOES = [
  "Aguardando início",
  "Em andamento",
  "Prazo encerrado",
  "Aprovado para continuidade",
  "Não aprovado",
  "Cancelado",
] as const;
/** Situações que só a decisão do DP põe (aparecem desabilitadas no seletor). */
export const DA_DECISAO = new Set(["Aprovado para continuidade", "Não aprovado"]);
/** Situações que as datas calculam enquanto não há decisão. */
export const DAS_DATAS = new Set(["Aguardando início", "Em andamento", "Prazo encerrado"]);
export const PILL: Record<string, string> = {
  "Aguardando início": "p-yellow",
  "Em andamento": "p-yellow",
  "Prazo encerrado": "p-red",
  "Aprovado para continuidade": "p-green",
  "Não aprovado": "p-red",
  Cancelado: "p-red",
};
export const PILL_DO_PRAZO: Record<string, string> = {
  waiting: "p-yellow",
  running: "p-yellow",
  today: "p-red",
  ended: "p-red",
  approved: "p-green",
  rejected: "p-red",
  cancelled: "p-red",
};

export const funcaoETurno = (p: Pessoa | undefined) =>
  p ? [p.jobName, p.shift && "Turno " + p.shift].filter(Boolean).join(" · ") : "";

/** Quem pode começar o período: candidato com Cadastro Simples e exame admissional APTO, ainda sem decisão. */
export const elegivel = (P: CicluzPeople, p: Pessoa) =>
  p.status === "CANDIDATO" && P.isFlow2(p) && P.trialReady(p) && !p.trial?.decision;

export const situacaoDasDatas = (inicio: string, fim: string, dia: string) =>
  dia < inicio ? "Aguardando início" : dia > fim ? "Prazo encerrado" : "Em andamento";

export const textoDosDias = (n: number | null) =>
  n ? n + " dia" + (n > 1 ? "s" : "") + " corrido" + (n > 1 ? "s" : "") : "";

/** Histórico: os que aguardam decisão primeiro (prazo mais perto em cima), depois os decididos. */
export const ordenar = (lista: Pessoa[]) =>
  [...lista].sort(
    (a, b) => (a.trial!.decision ? 1 : 0) - (b.trial!.decision ? 1 : 0) || a.trial!.end.localeCompare(b.trial!.end),
  );

export const fraseDoHistorico = (n: number) =>
  n ? n + " período(s) de teste · aguardando decisão primeiro." : "Nenhum período de teste registrado.";

/** Referência de pagamento do setor do candidato (só informação: nada é calculado nem marcado como pago aqui). */
export function referenciaDePagamento(
  p: Pessoa | undefined,
  ref: { valueCents: number; from: string; source: string } | null | undefined,
  dinheiro: (c: number) => string,
) {
  if (!p) return "";
  if (!p.sector) return "Referência de pagamento: setor do candidato não informado.";
  return ref
    ? "Referência de pagamento do setor " +
        p.sector +
        ": " +
        dinheiro(ref.valueCents) +
        " por dia, vigente desde " +
        dataBR(ref.from) +
        " (" +
        ref.source +
        "). O cálculo e o status Pendente/Pago aguardam a confirmação da regra."
    : "Referência de pagamento do setor " +
        p.sector +
        ": aguardando a tabela oficial (Cadastros Geral Colaboradores → DES - Referências de Pagamento).";
}

/**
 * As etapas do lançamento (Marco, 16/12/2026: "trabalhar por etapa"; o molde de DES - Exames Ocupacionais): quem, as datas e a
 * revisão. Os campos e o que cada um grava são os do formulário de uma página só.
 */
export const ETAPAS = ["Candidato", "Datas e situação", "Revisar e salvar"] as const;
export const ETAPA = { candidato: 0, datas: 1, revisao: 2 } as const;

/** O que impede gravar, cada mensagem com a etapa em que se corrige (as mesmas mensagens da tela antiga). */
export function errosPorEtapa(P: CicluzPeople, p: Pessoa | undefined, inicio: string, fim: string) {
  const erros: { etapa: number; texto: string }[] = [];
  const em = (etapa: number, texto: string) => erros.push({ etapa, texto });
  if (!p) em(ETAPA.candidato, "Selecione o candidato.");
  else if (!elegivel(P, p) && !p.trial)
    em(ETAPA.candidato, "Somente candidatos com exame admissional APTO podem iniciar o Período de Teste.");
  if (!inicio) em(ETAPA.datas, "Informe a data de início (DD/MM/AAAA).");
  if (!fim) em(ETAPA.datas, "Informe a data final (DD/MM/AAAA).");
  if (inicio && fim && fim < inicio) em(ETAPA.datas, "A data final não pode ser anterior à inicial.");
  return erros;
}

/** As mensagens de uma etapa numa frase ("" = a etapa está certa). */
export const errosDaEtapa = (erros: { etapa: number; texto: string }[], etapa: number) =>
  erros
    .filter((x) => x.etapa === etapa)
    .map((x) => x.texto)
    .join(" ");

/** A primeira etapa com erro (-1 = nenhuma). */
export const primeiraEtapaComErro = (erros: { etapa: number }[]) =>
  erros.length ? Math.min(...erros.map((x) => x.etapa)) : -1;

/** O que impede gravar (as mesmas mensagens da tela antiga, juntas numa frase). */
export const errosDaGravacao = (P: CicluzPeople, p: Pessoa | undefined, inicio: string, fim: string) =>
  errosPorEtapa(P, p, inicio, fim)
    .map((x) => x.texto)
    .join(" ");

/** O texto da linha de cada período na lista: o cargo e as datas. */
export const textoDaLinha = (p: Pessoa) =>
  [p.jobName || "Sem cargo", dataBR(p.trial!.start) + " a " + dataBR(p.trial!.end)].join(" · ");

/** O nome da linha para o leitor de tela (a linha inteira abre o período). */
export const rotuloDaLinha = (p: Pessoa, prazo: string) =>
  "Abrir período de teste de " + p.name + ": " + p.trial!.status + (prazo ? ", " + prazo : "");

/** Candidatos do seletor: quem é elegível (mais o escolhido), filtrados pela busca. Sem nenhum elegível, a linha de aviso. */
export function opcoesDeCandidato(P: CicluzPeople, pessoas: Pessoa[], escolhido: string, busca: string) {
  const q = dobrar(busca);
  const lista = pessoas.filter((p) => elegivel(P, p) || p.id === escolhido);
  const opcoes = [{ valor: "", texto: "Selecione o candidato" }];
  if (!lista.length)
    opcoes.push({ valor: "", texto: "Nenhum candidato com exame admissional APTO aguardando o período" });
  for (const p of lista)
    if (p.id === escolhido || dobrar(p.name).includes(q))
      opcoes.push({
        valor: p.id,
        texto: p.name + (p.jobName ? " · " + p.jobName : "") + (p.trial?.decision ? " (decidido)" : ""),
      });
  return opcoes;
}

export const tituloDoFormulario = (p: Pessoa | undefined) =>
  !p ? "Registrar período de teste" : (p.trial ? "Período de teste de " : "Registrar período de teste de ") + p.name;

/**
 * As datas dão a quantidade de dias, o prazo e (enquanto não há decisão) a situação pelas datas. Devolve a situação que o seletor
 * deve mostrar e o aviso do prazo com a classe dele ("" | "is-emphasis" | "is-alert").
 */
export function prazoDoFormulario(
  P: CicluzPeople,
  p: Pessoa | undefined,
  inicio: string,
  fim: string,
  situacao: string,
  dia: string,
) {
  const dias = P.trialDays(inicio, fim);
  if (inicio && fim && fim < inicio)
    return { situacao, dias, aviso: "A data final não pode ser anterior à inicial.", classe: "is-alert" };
  if (!dias)
    return { situacao, dias, aviso: "Informe início e fim para calcular a quantidade de dias e o prazo.", classe: "" };
  if (!p?.trial?.decision && situacao !== "Cancelado" && DAS_DATAS.has(situacao))
    situacao = situacaoDasDatas(inicio, fim, dia);
  const info = P.trialInfo({
    ...p,
    trial: { ...(p?.trial || {}), start: inicio, end: fim, status: situacao },
  } as Pessoa)!;
  const classe = info.alert ? "is-alert" : info.kind === "running" || info.kind === "waiting" ? "is-emphasis" : "";
  return { situacao, dias, aviso: info.alert || "Prazo: " + info.text, classe };
}

export const textoDaDecisaoRegistrada = (p: Pessoa) =>
  (p.trial!.decision === "aprovado" ? "Continuidade aprovada" : "Continuidade não aprovada") +
  " em " +
  dataBR(p.trial!.decidedAt!.slice(0, 10)) +
  ".";

export const rotuloDoLink = (p: Pessoa) =>
  p.complete?.token ? "Ver link do Cadastro Completo" : "Gerar Link de Cadastro Completo";

/** Linhas da janela de detalhes (termo, valor). */
export function detalhes(p: Pessoa, info: InfoPeriodo | null): [string, string][] {
  const t = p.trial!;
  return [
    ["Candidato", p.name],
    ["Cargo", p.jobName || "Não informado"],
    ["Início", dataBR(t.start)],
    ["Fim", dataBR(t.end)],
    ["Quantidade de dias", t.days + " dias corridos"],
    ["Status", t.status],
    ["Prazo", info?.text || "—"],
    [
      "Decisão do DP",
      t.decision
        ? (t.decision === "aprovado" ? "Aprovado para continuidade" : "Não aprovado") +
          " em " +
          dataBR(t.decidedAt!.slice(0, 10))
        : "Pendente",
    ],
    ["Observações", t.notes || "Nenhuma"],
  ];
}

export const textoDaDecisao = (aprovado: boolean, p: Pessoa, cedo: string | null) =>
  (aprovado
    ? p.name + " será liberado(a) para o Cadastro Completo com Dependente."
    : p.name + " não seguirá para o Cadastro Completo. O histórico é mantido.") +
  (cedo ? " Atenção: o período ainda não terminou (" + cedo + ")." : "");

export const anotacaoDaDecisao = (aprovado: boolean) =>
  "Decisão do DP no Período de Teste: " +
  (aprovado
    ? "aprovado para continuidade; liberado para o Cadastro Completo com Dependente."
    : "não aprovado; Cadastro Completo não liberado.");

export const avisoDepoisDaDecisao = (aprovado: boolean, p: Pessoa) =>
  aprovado
    ? p.name + " aprovado(a) para continuidade. Gere o link do Cadastro Completo com Dependente."
    : "Decisão registrada: " + p.name + " não aprovado(a).";
