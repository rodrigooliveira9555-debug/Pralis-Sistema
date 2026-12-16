// Definições dos Parâmetros do DP, sem zod: o site usa a cópia gerada (dist/dp/parametros-regras.js, gerar-regras-dp.mjs).
// Números da especificação do Rodrigo, PDF §3. [CONTADOR] = confirmar com o contador antes de usar em desconto.
// Prazo de entregar atestado (09b): nasce com 48 h, a recomendação da D-06, até o Rodrigo definir. O prazo de justificar pendência de
// ponto nasce no bloco 10, com o ponto.

export const GRUPOS_PARAMETRO_DP = [
  ["ponto", "Ponto"],
  ["aviso", "Aviso de ausência"],
  ["reincidencia", "Reincidência de ocorrências"],
  ["uniforme", "Uniformes"],
  ["exames", "Exames ocupacionais"],
  ["experiencia", "Contrato de experiência"]
] as const;
export type GrupoParametroDp = (typeof GRUPOS_PARAMETRO_DP)[number][0];

export type UnidadeParametroDp = "min" | "h" | "meses" | "%" | "dias";

export type DefinicaoParametroDp = {
  chave: string;
  grupo: GrupoParametroDp;
  rotulo: string;
  ajuda: string;
  unidade: UnidadeParametroDp;
  padrao: number;
  minimo: number;
  maximo: number;
  fonte: string;
  contador?: true;
};

export const PARAMETROS_DP = [
  {
    chave: "tolerancia_marcacao_min",
    grupo: "ponto",
    rotulo: "Tolerância por marcação",
    ajuda: "Variação de cada batida que não conta como atraso ou hora extra.",
    unidade: "min",
    padrao: 5,
    minimo: 0,
    maximo: 5,
    fonte: "CLT art. 58 §1º"
  },
  {
    chave: "tolerancia_dia_min",
    grupo: "ponto",
    rotulo: "Tolerância por dia",
    ajuda: "Soma das variações do dia que ainda não conta.",
    unidade: "min",
    padrao: 10,
    minimo: 0,
    maximo: 10,
    fonte: "CLT art. 58 §1º"
  },
  {
    chave: "aviso_atraso_min",
    grupo: "aviso",
    rotulo: "Aviso de atraso",
    ajuda: "Até quantos minutos depois do horário de entrada o colaborador pode avisar que vai atrasar.",
    unidade: "min",
    padrao: 10,
    minimo: 0,
    maximo: 120,
    fonte: "Regimento interno"
  },
  {
    chave: "aviso_falta_min",
    grupo: "aviso",
    rotulo: "Aviso de falta",
    ajuda: "Até quantos minutos antes do horário de entrada o colaborador precisa avisar que vai faltar.",
    unidade: "min",
    padrao: 30,
    minimo: 0,
    maximo: 720,
    fonte: "Regimento interno"
  },
  {
    chave: "atestado_prazo_h",
    grupo: "aviso",
    rotulo: "Prazo para entregar atestado",
    ajuda: "Quantas horas o colaborador tem, a partir de quando é avisado, para entregar o atestado da falta.",
    unidade: "h",
    padrao: 48,
    minimo: 1,
    maximo: 168,
    fonte: "D-06: recomendado 48 h, a definir pelo Rodrigo"
  },
  {
    chave: "reincidencia_leve_meses",
    grupo: "reincidencia",
    rotulo: "Reincidência de falta leve",
    ajuda: "Período em que uma nova falta leve conta como reincidência.",
    unidade: "meses",
    padrao: 6,
    minimo: 1,
    maximo: 60,
    fonte: "Regimento interno"
  },
  {
    chave: "reincidencia_media_meses",
    grupo: "reincidencia",
    rotulo: "Reincidência de falta média",
    ajuda: "Período em que uma nova falta média conta como reincidência.",
    unidade: "meses",
    padrao: 12,
    minimo: 1,
    maximo: 60,
    fonte: "Regimento interno"
  },
  {
    chave: "reincidencia_grave_meses",
    grupo: "reincidencia",
    rotulo: "Reincidência de falta grave",
    ajuda: "Período em que uma nova falta grave conta como reincidência.",
    unidade: "meses",
    padrao: 12,
    minimo: 1,
    maximo: 60,
    fonte: "Regimento interno"
  },
  {
    // DP bloco 08c (Marco, 08/12/2026): nem a especificação nem a lei dão o número; 30 dias até o Rodrigo/jurídico confirmarem.
    chave: "imediatidade_dias",
    grupo: "reincidencia",
    rotulo: "Imediatidade da medida",
    ajuda: "Depois de quantos dias do fato a medida disciplinar lançada mostra o aviso de imediatidade (só avisa).",
    unidade: "dias",
    padrao: 30,
    minimo: 1,
    maximo: 180,
    fonte: "A confirmar com o Rodrigo e o jurídico"
  },
  {
    chave: "desconto_uniforme_danificado_pct",
    grupo: "uniforme",
    rotulo: "Desconto de uniforme danificado",
    ajuda: "Percentual do valor de venda da peça sugerido para desconto. Só com termo assinado.",
    unidade: "%",
    padrao: 50,
    minimo: 0,
    maximo: 100,
    fonte: "Termo de responsabilidade",
    contador: true
  },
  {
    chave: "desconto_uniforme_nao_devolvido_pct",
    grupo: "uniforme",
    rotulo: "Desconto de uniforme não devolvido",
    ajuda: "Percentual do valor de venda da peça sugerido para desconto. Só com termo assinado.",
    unidade: "%",
    padrao: 100,
    minimo: 0,
    maximo: 100,
    fonte: "Termo de responsabilidade",
    contador: true
  },
  {
    chave: "aviso_periodico_dias",
    grupo: "exames",
    rotulo: "Aviso do exame periódico",
    ajuda: "Quantos dias antes do vencimento o exame periódico aparece como a vencer em DES - Exames Ocupacionais.",
    unidade: "dias",
    padrao: 30,
    minimo: 1,
    maximo: 180,
    fonte: "Configuração da Gestão de Pessoas (antes só no aparelho)"
  },
  {
    chave: "aviso_experiencia_dias",
    grupo: "experiencia",
    rotulo: "Aviso do fim da experiência",
    ajuda:
      "Quantos dias antes do fim da etapa (1ª etapa ou prorrogação) o contrato de experiência aparece como vencendo em DES - Período de Teste.",
    unidade: "dias",
    padrao: 10,
    minimo: 1,
    maximo: 45,
    fonte: "Configuração da Gestão de Pessoas (antes só no aparelho, em DES - Contrato de Trabalho)"
  }
] as const satisfies readonly DefinicaoParametroDp[];

export type ChaveParametroDp = (typeof PARAMETROS_DP)[number]["chave"];
const porChave = new Map<string, DefinicaoParametroDp>(PARAMETROS_DP.map((item) => [item.chave, item]));
export const ehChaveParametroDp = (valor: string): valor is ChaveParametroDp => porChave.has(valor);
export const definicaoParametroDp = (chave: ChaveParametroDp): DefinicaoParametroDp => porChave.get(chave)!;

// Textos da tela (Parâmetros do DP no site).
export function comUnidade(valor: number, unidade: UnidadeParametroDp): string {
  if (unidade === "%") return `${valor}%`;
  if (unidade === "meses") return `${valor} ${valor === 1 ? "mês" : "meses"}`;
  if (unidade === "dias") return `${valor} ${valor === 1 ? "dia" : "dias"}`;
  if (unidade === "h") return `${valor} h`;
  return `${valor} min`;
}

/** "2026-12-03" → "03/12/2026". */
export function dataBr(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
}

/** Situação de uma vigência em relação a hoje, para o texto do histórico. */
export function situacaoVigencia(vigenteDesde: string, hoje: string, valendoDesde: string | null): string {
  if (vigenteDesde > hoje) return `agendada para ${dataBr(vigenteDesde)}`;
  if (vigenteDesde === valendoDesde) return `valendo desde ${dataBr(vigenteDesde)}`;
  return `valeu desde ${dataBr(vigenteDesde)}`;
}

// ---------- Onde vale cada grupo (15/12/2026: cada grupo fica na tela onde vale, a tela "DES - Parâmetros do DP" saiu do menu) ----------

/** Tela onde cada grupo é mostrado e mudado (dist/dp/parametros-dp.js, CicluzParametrosDp.montar). */
export const TELA_DO_GRUPO: Record<GrupoParametroDp, string> = {
  ponto: "DES - Ponto Eletrônico Importação",
  aviso: "DES - Tipos de Ocorrência",
  reincidencia: "DES - Tipos de Ocorrência",
  uniforme: "DES - Tipos de Uniforme",
  exames: "DES - Exames Ocupacionais",
  experiencia: "DES - Período de Teste"
};

/** O que cada grupo muda (a nota embaixo do título do grupo, na tela onde ele fica). */
export const ONDE_VALE_GRUPO: Record<GrupoParametroDp, string> = {
  ponto: "Contam nas marcações de cada dia desta tela: o que passa da tolerância aparece em destaque.",
  aviso: "Valem no lançamento de DES - Ocorrências: quando o atraso ou a falta viram aviso, e o prazo do atestado.",
  reincidencia: "A escada por reincidência desta tela conta só as medidas dentro destes prazos.",
  uniforme: "Valem em DES - Uniformes Entrega (-) Recebimento (+), no desconto sugerido na devolução.",
  exames: "Com quantos dias de antecedência o exame periódico aparece como a vencer nesta tela e no relatório.",
  experiencia: "Com quantos dias de antecedência o contrato de experiência aparece como vencendo nesta tela."
};

/** "Parâmetros de DES - Tipos de Ocorrência": onde o DP muda o valor, para os textos das outras telas. */
export const ondeMudaParametro = (grupo: GrupoParametroDp): string => `Parâmetros de ${TELA_DO_GRUPO[grupo]}`;

/** O parâmetro ainda pede confirmação: está no padrão e a fonte diz "a definir" / "a confirmar", ou é do contador. */
export function pedeConfirmacao(chave: ChaveParametroDp, vigenteDesde: string | null): boolean {
  if (vigenteDesde) return false;
  const def = definicaoParametroDp(chave);
  return !!def.contador || /a definir|a confirmar/i.test(def.fonte);
}
