// Ocorrências (DP bloco 08a): tipos, situações e as regras que valem na tela e no servidor (fonte única; o site recebe a cópia gerada
// em dist/dp/ocorrencias-regras.js). A tela trabalha com os rótulos de antes ("ADVERTÊNCIA", "Aguardando análise do DP"); o
// servidor grava o código ("advertencia", "analise_dp"). Nenhuma penalidade, desconto ou desligamento é aplicado automaticamente.

// 08d (0054, SQL aprovado pelo Marco em 08/12/2026): os registros sem punição do grupo E da especificação 2.8 (férias, afastamento,
// retorno, licença, faltas legais do art. 473, reconhecimento). O motivo (maternidade, luto, INSS…) é a categoria do catálogo.
export const TIPOS = [
  "declaracao",
  "falta_injustificada",
  "falta_justificada",
  "advertencia",
  "suspensao",
  "justa_causa",
  "ferias",
  "afastamento",
  "retorno_afastamento",
  "licenca",
  "falta_legal",
  "reconhecimento"
] as const;
export type Tipo = (typeof TIPOS)[number];
export const TIPO_ROTULO: Record<Tipo, string> = {
  declaracao: "DECLARAÇÃO",
  falta_injustificada: "FALTA INJUSTIFICADA",
  falta_justificada: "FALTA JUSTIFICADA",
  advertencia: "ADVERTÊNCIA",
  suspensao: "SUSPENSÃO",
  justa_causa: "JUSTA CAUSA",
  ferias: "FÉRIAS",
  afastamento: "AFASTAMENTO",
  retorno_afastamento: "RETORNO DE AFASTAMENTO",
  licenca: "LICENÇA",
  falta_legal: "FALTA LEGAL",
  reconhecimento: "RECONHECIMENTO"
};
export const DISCIPLINARES: readonly Tipo[] = ["advertencia", "suspensao", "justa_causa"];
export const COM_DIAS: readonly Tipo[] = [
  "falta_injustificada",
  "falta_justificada",
  "suspensao",
  "ferias",
  "afastamento",
  "licenca",
  "falta_legal"
];
export const COM_DADOS_MEDICOS: readonly Tipo[] = ["declaracao", "falta_justificada", "afastamento"];
// Ausências que a pessoa tem direito de ter: falta ou medida lançada num dia coberto por elas recebe aviso.
export const AUSENCIAS_DE_DIREITO: readonly Tipo[] = ["ferias", "afastamento", "licenca"];

// Medidas disciplinares seguem o fluxo da matriz (DES - Tipos de Ocorrência); os outros tipos, as situações simples.
export const ROTULO_DISCIPLINAR = {
  rascunho: "Rascunho",
  registrado: "Registrado",
  analise_dp: "Aguardando análise do DP",
  analise_juridica: "Aguardando análise jurídica",
  aprovado: "Aprovado para formalização",
  documento_emitido: "Documento emitido",
  aguardando_ciencia: "Aguardando ciência ou assinatura",
  concluido: "Concluído",
  cancelado: "Cancelado"
} as const;
export const ROTULO_SIMPLES = {
  pendente: "Pendente",
  em_analise: "Em análise",
  justificada: "Justificada",
  nao_justificada: "Não justificada",
  concluido: "Concluída",
  cancelado: "Cancelada"
} as const;
export const SITUACOES = [
  "rascunho",
  "registrado",
  "analise_dp",
  "analise_juridica",
  "aprovado",
  "documento_emitido",
  "aguardando_ciencia",
  "concluido",
  "cancelado",
  "pendente",
  "em_analise",
  "justificada",
  "nao_justificada"
] as const;
export type Situacao = (typeof SITUACOES)[number];
// Formalização: antes dela, a medida passa pelo DP e, quando exigido, pelo jurídico (revisão humana obrigatória).
export const FINAIS: readonly Situacao[] = ["aprovado", "documento_emitido", "aguardando_ciencia", "concluido"];
// Decisão do Marco (08/12/2026): suspensão e justa causa, da formalização em diante, são sempre do DP. Quem formaliza é quem tem a
// permissão "Formalizar suspensão e justa causa" (dp_ocorrencias_confirmar); vale para levar a medida a uma situação de formalização e
// para mexer (editar ou cancelar) na medida já formalizada.
export const FORMALIZADAS_PELO_DP: readonly Tipo[] = ["suspensao", "justa_causa"];
export const ehFormalizacaoDoDp = (tipo: string, situacao: string) =>
  (FORMALIZADAS_PELO_DP as readonly string[]).includes(tipo) && (FINAIS as readonly string[]).includes(situacao);
export const MENSAGEM_SO_DP =
  'Suspensão e justa causa, da formalização em diante, são do DP: peça a permissão "Formalizar suspensão e justa causa" em Configurações › Usuários.';
// Decisão do Marco (08/12/2026): a edição desfaz o cancelamento, mas o da suspensão ou justa causa que já foi formalizada só o DP desfaz.
export const foiFormalizadaPeloDp = (tipo: string, historico: readonly string[]) =>
  (FORMALIZADAS_PELO_DP as readonly string[]).includes(tipo) && historico.some((s) => (FINAIS as readonly string[]).includes(s));
export const MENSAGEM_DESFAZER_SO_DP =
  "Esta medida chegou a ser formalizada e foi cancelada: só o DP desfaz o cancelamento (permissão “Formalizar suspensão e justa causa”).";

// Quem recebe ocorrência (decisão do Marco, 08/12/2026: "Sim, libera"): ativo, inativo e o candidato em período de teste (Período
// de Teste registrado, sem cancelamento nem reprovação). Candidato antes do período de teste não recebe.
export type PessoaOcorrencia = { situacao: string; periodo: { cancelado: boolean; decisao: string | null } | null };
export const recebeOcorrencia = (p: PessoaOcorrencia) =>
  p.situacao === "ativo" ||
  p.situacao === "inativo" ||
  (p.situacao === "candidato" && !!p.periodo && !p.periodo.cancelado && p.periodo.decisao !== "reprovado");

export const DIAS_MAX = 366;
export const SUSPENSAO_MAX = 30;
export const TEXTO_MAX = 1000;

const tiposDoRotulo = new Map(TIPOS.map((t) => [TIPO_ROTULO[t], t] as const));
export const tipoDoRotulo = (rotulo: string): Tipo | null => tiposDoRotulo.get(rotulo) ?? null;
export const ehDisciplinar = (tipo: string) => (DISCIPLINARES as readonly string[]).includes(tipo);
export const temDias = (tipo: string) => (COM_DIAS as readonly string[]).includes(tipo);
export const temDadosMedicos = (tipo: string) => (COM_DADOS_MEDICOS as readonly string[]).includes(tipo);

// O rótulo segue o tipo ("Concluído" na medida, "Concluída" na falta); situação de antes que não é do fluxo do tipo fica como estava.
export function rotuloDaSituacao(tipo: string, situacao: string): string {
  const d = (ROTULO_DISCIPLINAR as Record<string, string>)[situacao];
  const s = (ROTULO_SIMPLES as Record<string, string>)[situacao];
  return (ehDisciplinar(tipo) ? (d ?? s) : (s ?? d)) ?? situacao;
}
const situacoesDoRotulo = new Map<string, Situacao>([
  ...Object.entries(ROTULO_DISCIPLINAR).map(([k, v]) => [v, k as Situacao] as const),
  ...Object.entries(ROTULO_SIMPLES).map(([k, v]) => [v, k as Situacao] as const)
]);
export const situacaoDoRotulo = (rotulo: string): Situacao | null => situacoesDoRotulo.get(rotulo) ?? null;
export const situacoesDoTipo = (tipo: string): readonly string[] =>
  Object.keys(ehDisciplinar(tipo) ? ROTULO_DISCIPLINAR : ROTULO_SIMPLES);

export type Conferencia = {
  tipo: string;
  dias: number | null;
  situacao: string;
  motivo: string | null;
  comDadosMedicos?: boolean;
};
export type Contexto = {
  // Situações por onde a ocorrência já passou (histórico + a gravada agora). Vazio na ocorrência nova.
  historico?: readonly string[];
  // A situação gravada: pode continuar mesmo que não seja do fluxo do tipo (registro de antes).
  situacaoAtual?: string | null;
  // Exigências da linha do catálogo (08c: o servidor usa as da linha gravada; as da tela só antes da transferência do catálogo).
  exigeDp?: boolean;
  exigeJuridico?: boolean;
};

const rotuloDoTipo = (tipo: string) => (TIPO_ROTULO as Record<string, string>)[tipo] ?? tipo;

// O que o banco também recusa (CHECKs da 0050): dias, limite da suspensão, fundamento da justa causa, dado médico fora do tipo.
// A transferência do aparelho confere só isto: o registro antigo fica com a situação em que estava.
export function errosDoRegistro(v: Conferencia): string[] {
  const erros: string[] = [];
  const rotulo = rotuloDoTipo(v.tipo);
  const n = v.dias;
  if (n !== null && !(Number.isInteger(n) && n >= 1 && n <= DIAS_MAX)) {
    erros.push(`Quantidade de dias deve ser um número inteiro de 1 a ${DIAS_MAX}.`);
  }
  if (temDias(v.tipo) && n === null) erros.push(`Informe a quantidade de dias para ${rotulo}.`);
  if (v.tipo === "suspensao" && n !== null && n > SUSPENSAO_MAX) {
    erros.push("A suspensão não pode passar de 30 dias consecutivos (limite do art. 474 da CLT, a confirmar com o jurídico).");
  }
  if (v.tipo === "justa_causa" && !(v.motivo ?? "").trim()) erros.push("Registre a fundamentação informada para a análise.");
  if (v.comDadosMedicos && !temDadosMedicos(v.tipo)) {
    erros.push("Dados médicos só na declaração, na falta justificada e no afastamento.");
  }
  return erros;
}

// Situação: a do fluxo do tipo (ou a que já estava gravada) e, antes da formalização da medida, a passagem pelo DP e pelo jurídico.
export function errosDaSituacao(v: Conferencia, ctx: Contexto = {}): string[] {
  const erros: string[] = [];
  if (!situacoesDoTipo(v.tipo).includes(v.situacao) && v.situacao !== ctx.situacaoAtual) {
    erros.push(`A situação escolhida não vale para ${rotuloDoTipo(v.tipo)}.`);
  }
  if (ehDisciplinar(v.tipo) && (FINAIS as readonly string[]).includes(v.situacao)) {
    const visto = new Set([...(ctx.historico ?? []), ...(ctx.situacaoAtual ? [ctx.situacaoAtual] : [])]);
    const falta: string[] = [];
    const pedeDp = ctx.exigeDp || v.tipo === "justa_causa" || v.tipo === "suspensao";
    if (pedeDp && !visto.has("analise_dp") && !visto.has("aprovado")) falta.push("análise do DP");
    if ((ctx.exigeJuridico || v.tipo === "justa_causa") && !visto.has("analise_juridica")) falta.push("análise jurídica");
    if (falta.length) {
      erros.push(
        `Antes de ${rotuloDaSituacao(v.tipo, v.situacao).toLowerCase()}, registre a passagem pela ${falta.join(" e pela ")} (revisão humana obrigatória).`
      );
    }
  }
  return erros;
}

// Tudo o que vale ao gravar pela tela, na ordem em que a tela mostra. Lista vazia = pode gravar.
export const errosDaOcorrencia = (v: Conferencia, ctx: Contexto = {}) => [...errosDoRegistro(v), ...errosDaSituacao(v, ctx)];
