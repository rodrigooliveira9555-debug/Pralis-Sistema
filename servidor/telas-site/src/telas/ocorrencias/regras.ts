import {
  errosDaSituacao,
  errosDoRegistro,
  ehFormalizacaoDoDp,
  foiFormalizadaPeloDp,
  MENSAGEM_DESFAZER_SO_DP,
  MENSAGEM_SO_DP,
  situacaoDoRotulo,
  tipoDoRotulo,
} from "@cicluz/shared/dp/ocorrencias-regras.ts";
import { dataBR, dobrar } from "../../site/formato.ts";
import type { ErroDaEtapa } from "../../site/etapas.ts";
import type { Ocorrencia } from "./tipos.ts";

// Regras da tela DES - Ocorrências (antes dist/occurrences.js), sem DOM: os tipos com as orientações, as situações com a cor da
// pílula, o período, a lista e as conferências do lançamento em etapas. As regras de negócio (dias, suspensão, formalização, situação)
// são as do servidor (@cicluz/shared/dp/ocorrencias-regras.ts); aqui só se diz em qual etapa está cada uma.

type ConfigDoTipo = { medical?: boolean; days?: boolean; period?: boolean; hint: string };
export const TIPOS: readonly [string, ConfigDoTipo][] = [
  [
    "DECLARAÇÃO",
    { medical: true, hint: "Priorize data, documento, clínica e identificação do profissional, quando aplicável." },
  ],
  [
    "FALTA INJUSTIFICADA",
    { days: true, hint: "Registre dias, motivo declarado, comunicação e status. Documento médico não é exigido." },
  ],
  [
    "FALTA JUSTIFICADA",
    {
      days: true,
      medical: true,
      hint: "Anexe o documento comprobatório e informe motivo, dias e dados médicos quando houver.",
    },
  ],
  ["ADVERTÊNCIA", { hint: "Registre a ocorrência, o motivo, a comunicação e anexe a documentação." }],
  [
    "SUSPENSÃO",
    { days: true, period: true, hint: "A quantidade de dias e o período correspondente ficam em destaque." },
  ],
  ["JUSTA CAUSA", { hint: "Registre o motivo e anexe os documentos relacionados." }],
  // Grupo E, registros sem punição (bloco 08d): o motivo (maternidade, luto, INSS…) é a categoria do tipo.
  ["FÉRIAS", { days: true, hint: "Registre o primeiro dia e a quantidade de dias de férias." }],
  [
    "AFASTAMENTO",
    {
      days: true,
      medical: true,
      hint: "Registre o primeiro dia, os dias de afastamento e, quando houver, os dados médicos e o documento.",
    },
  ],
  [
    "RETORNO DE AFASTAMENTO",
    { hint: "Registre o dia da volta ao trabalho; o exame de retorno é lançado em DES - Emissão da Guia." },
  ],
  [
    "LICENÇA",
    {
      days: true,
      hint: "Escolha a categoria da licença (maternidade, paternidade…), o primeiro dia e a quantidade de dias.",
    },
  ],
  [
    "FALTA LEGAL",
    {
      days: true,
      hint: "Ausência prevista em lei (CLT art. 473): escolha o motivo na categoria e anexe o comprovante.",
    },
  ],
  ["RECONHECIMENTO", { hint: "Registre o reconhecimento e o motivo." }],
];
export const configDoTipo = (t: string): Partial<ConfigDoTipo> => TIPOS.find((x) => x[0] === t)?.[1] ?? {};
export const DISCIPLINARES = ["ADVERTÊNCIA", "SUSPENSÃO", "JUSTA CAUSA"];
export const ehDisciplinar = (t: string) => DISCIPLINARES.includes(t);
export const ehCancelada = (s: string | undefined) => /^Cancelad/.test(s || "");

/** Situações do fluxo da análise disciplinar (advertência, suspensão e justa causa), com a cor da pílula. */
export const FLUXO: readonly [string, string][] = [
  ["Rascunho", ""],
  ["Registrado", "p-yellow"],
  ["Aguardando análise do DP", "p-yellow"],
  ["Aguardando análise jurídica", "p-yellow"],
  ["Aprovado para formalização", "p-yellow"],
  ["Documento emitido", "p-yellow"],
  ["Aguardando ciência ou assinatura", "p-yellow"],
  ["Concluído", "p-green"],
  ["Cancelado", "p-red"],
];
/** Situações dos tipos sem punição, com a cor da pílula. */
export const SITUACOES: readonly [string, string][] = [
  ["Pendente", "p-yellow"],
  ["Em análise", "p-yellow"],
  ["Justificada", "p-green"],
  ["Não justificada", "p-red"],
  ["Concluída", "p-green"],
  ["Cancelada", "p-red"],
];
export const situacoesDoTipo = (tipo: string) => (ehDisciplinar(tipo) ? FLUXO : SITUACOES);
export const pilulaDaSituacao = (s: string) => [...SITUACOES, ...FLUXO].find((x) => x[0] === s)?.[1] ?? "";

export const MEDICOS = [
  ["clinic", "Clínica / Posto / Hospital"],
  ["cid", "CID Nº"],
  ["doctor", "Nome Médico"],
  ["crm", "CRM"],
] as const;
export type CampoMedico = (typeof MEDICOS)[number][0];

const dois = (n: number) => String(n).padStart(2, "0");
export function somarDias(iso: string, n: number) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + n);
  return d.getFullYear() + "-" + dois(d.getMonth() + 1) + "-" + dois(d.getDate());
}
/** "01/12/2026 a 03/12/2026 (3 dias)". */
export const textoDoPeriodo = (iso: string, dias: number | null | undefined) =>
  iso && dias
    ? dataBR(iso) + " a " + dataBR(somarDias(iso, dias - 1)) + " (" + dias + " dia" + (dias > 1 ? "s" : "") + ")"
    : "";
export const tamanho = (n: number) =>
  n < 1024 * 1024 ? Math.max(1, Math.round(n / 1024)) + " KB" : (n / 1024 / 1024).toFixed(1).replace(".", ",") + " MB";
export const conta = (n: number, um: string, varios: string) => n + " " + (n === 1 ? um : varios);

/** Da mais recente à mais antiga (no mesmo dia, a criada por último primeiro). */
export const ordenar = (l: readonly Ocorrencia[]) =>
  [...l].sort((a, b) => b.date.localeCompare(a.date) || String(b.createdAt).localeCompare(String(a.createdAt)));
export type Filtro = { busca: string; tipo: string; situacao: string };
export const filtrar = (l: readonly Ocorrencia[], f: Filtro) => {
  const q = dobrar(f.busca.trim());
  return l.filter(
    (r) =>
      (!q || dobrar(r.collaboratorName).includes(q)) &&
      (!f.tipo || r.type === f.tipo) &&
      (!f.situacao || r.status === f.situacao),
  );
};
export const fraseDaLista = (n: number) =>
  n ? conta(n, "ocorrência", "ocorrências") + ", da mais recente à mais antiga." : "Nenhuma ocorrência registrada.";

/* ---------- Lançamento em etapas ---------- */
export const ETAPAS = [
  "Quem e o quê",
  "Categoria e dias",
  "Motivo e documentos",
  "Situação e aviso",
  "Revisar e salvar",
] as const;
export const ETAPA = { quem: 0, categoria: 1, motivo: 2, situacao: 3, revisao: 4 } as const;

/** O que a tela leu do formulário para conferir (as peças do site já deram os erros delas). */
export type Conferencia = {
  pessoa: string;
  tipo: string;
  /** Data AAAA-MM-DD válida, ou vazio. */
  data: string;
  dias: number | null;
  situacao: string;
  comunicado: string;
  motivo: string;
  /** A ocorrência gravada que se está editando. */
  propria: Ocorrencia | null;
  /** O tipo pede categoria e subcategoria (disciplinar, ou há linhas cadastradas para ele). */
  pedeCategoria: boolean;
  linhaEscolhida: string;
  /** A linha escolhida está inativa ou é de outro tipo (e não é a da ocorrência que se edita). */
  linhaInvalida: boolean;
  exigeDp: boolean;
  exigeJuridico: boolean;
  podeFormalizar: boolean;
  /** Erros das peças do aviso e do atestado (falta.ts) e do aviso pelas regras do servidor. */
  errosDoAviso: string[];
  errosDoAtestado: string[];
  /** A medida disciplinar ativa da mesma pessoa, data e subcategoria (não se aplica duas penalidades ao mesmo fato). */
  duplicada: Ocorrencia | null;
};

/** Na etapa Motivo e documentos: a fundamentação da justa causa e o dado médico; o resto do registro (dias) em Categoria e dias. */
const etapaDoRegistro = (texto: string) => (/fundamentação|Dados médicos/.test(texto) ? ETAPA.motivo : ETAPA.categoria);

/** As conferências do lançamento, na ordem da tela antiga, cada uma com a etapa do campo dela. */
export function errosPorEtapa(c: Conferencia): ErroDaEtapa[] {
  const erros: ErroDaEtapa[] = [];
  const erro = (etapa: number, texto: string) => erros.push({ etapa, texto });
  if (!c.pessoa) erro(ETAPA.quem, "Selecione o colaborador.");
  if (!c.tipo) erro(ETAPA.quem, "Selecione o tipo de ocorrência.");
  if (!c.data) erro(ETAPA.quem, "Informe uma data da ocorrência válida (DD/MM/AAAA).");
  if (!c.comunicado) erro(ETAPA.situacao, "Indique se a ocorrência foi comunicada.");
  if (c.pedeCategoria && !c.linhaEscolhida)
    erro(
      ETAPA.categoria,
      "Selecione a categoria e a subcategoria cadastradas para este tipo (Cadastros Geral Colaboradores → DES - Tipos de Ocorrência).",
    );
  if (c.linhaInvalida)
    erro(
      ETAPA.categoria,
      "A combinação escolhida está inativa ou não pertence a este tipo: corrija em DES - Tipos de Ocorrência.",
    );
  const tipo = tipoDoRotulo(c.tipo),
    sit = situacaoDoRotulo(c.situacao),
    p = c.propria;
  const tipoP = p ? tipoDoRotulo(p.type) || "" : "",
    sitP = p ? situacaoDoRotulo(p.status) || "" : "";
  const historico = (p?.decisions || [])
    .map((d) => situacaoDoRotulo(d.to))
    .filter((x): x is NonNullable<typeof x> => !!x);
  if (!c.podeFormalizar && ((tipo && sit && ehFormalizacaoDoDp(tipo, sit)) || (p && ehFormalizacaoDoDp(tipoP, sitP))))
    erro(ETAPA.situacao, MENSAGEM_SO_DP);
  if (
    !c.podeFormalizar &&
    p &&
    sitP === "cancelado" &&
    sit &&
    sit !== "cancelado" &&
    foiFormalizadaPeloDp(tipoP, historico)
  )
    erro(ETAPA.situacao, MENSAGEM_DESFAZER_SO_DP);
  if (!tipo || !sit) {
    if (c.tipo && c.situacao)
      erro(ETAPA.situacao, "Tipo ou situação fora da lista: atualize a página e escolha de novo.");
  } else {
    const v = { tipo, dias: c.dias, situacao: sit, motivo: c.motivo };
    for (const t of errosDoRegistro(v)) erro(etapaDoRegistro(t), t);
    for (const t of errosDaSituacao(v, {
      historico,
      situacaoAtual: p ? situacaoDoRotulo(p.status) : null,
      exigeDp: c.exigeDp,
      exigeJuridico: c.exigeJuridico,
    }))
      erro(ETAPA.situacao, t);
  }
  for (const t of c.errosDoAtestado) erro(ETAPA.situacao, t);
  for (const t of c.errosDoAviso) erro(ETAPA.situacao, t);
  if (c.duplicada)
    erro(
      ETAPA.categoria,
      "Já existe " +
        c.duplicada.type.toLowerCase() +
        " ativa para este colaborador, nesta data e subcategoria: não se aplica duas penalidades ao mesmo fato. Cancele a anterior se for corrigir.",
    );
  return erros;
}

/** A mensagem depois de gravar. */
export const mensagemDeGravado = (
  editando: boolean,
  tipo: string,
  nome: string,
  data: string,
  dias: number | null,
  anexos: number,
) =>
  (editando ? "Ocorrência atualizada" : "Ocorrência salva") +
  ": " +
  tipo +
  " · " +
  nome +
  " · " +
  dataBR(data) +
  (dias ? " · " + textoDoPeriodo(data, dias) : "") +
  "." +
  (anexos ? " Anexos não vão ao servidor: ficam só até atualizar a página." : "");
