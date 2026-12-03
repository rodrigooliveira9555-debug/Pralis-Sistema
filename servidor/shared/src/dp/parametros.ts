import { z } from "zod";

// Parâmetros do DP com vigência (bloco 02, GP-0 do plano; números da especificação do Rodrigo, PDF §3). Cada valor vale a
// partir de uma data; mudar cria uma vigência nova e nunca reescreve o passado. Sem vigência gravada, vale o padrão daqui.
// [CONTADOR] = confirmar com o contador antes de usar em desconto (docs/GESTAO_PESSOAS_PLANO.md §8).
// Prazos de pendência de ponto e de atestado ficam de fora até o Rodrigo definir (D-06).

export const GRUPOS_PARAMETRO_DP = [
  ["ponto", "Ponto"],
  ["aviso", "Aviso de ausência"],
  ["reincidencia", "Reincidência de ocorrências"],
  ["uniforme", "Uniformes"]
] as const;
export type GrupoParametroDp = (typeof GRUPOS_PARAMETRO_DP)[number][0];

export type UnidadeParametroDp = "min" | "meses" | "%";

type DefinicaoParametroDp = {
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
    chave: "desconto_uniforme_danificado_pct",
    grupo: "uniforme",
    rotulo: "Desconto de uniforme danificado",
    ajuda: "Percentual do custo da peça sugerido para desconto. Só com termo assinado.",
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
    ajuda: "Percentual do custo da peça sugerido para desconto. Só com termo assinado.",
    unidade: "%",
    padrao: 100,
    minimo: 0,
    maximo: 100,
    fonte: "Termo de responsabilidade",
    contador: true
  }
] as const satisfies readonly DefinicaoParametroDp[];

export type ChaveParametroDp = (typeof PARAMETROS_DP)[number]["chave"];
const porChave = new Map<string, DefinicaoParametroDp>(PARAMETROS_DP.map((item) => [item.chave, item]));
export const ehChaveParametroDp = (valor: string): valor is ChaveParametroDp => porChave.has(valor);
export const definicaoParametroDp = (chave: ChaveParametroDp): DefinicaoParametroDp => porChave.get(chave)!;

const dataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data no formato aaaa-mm-dd");

export const novaVigenciaParametroSchema = z
  .object({
    chave: z.string().refine(ehChaveParametroDp, "Parâmetro desconhecido"),
    valor: z.number().int("Use um número inteiro"),
    vigenteDesde: dataIso,
    motivo: z.string().trim().min(3, "Diga o motivo da mudança").max(300)
  })
  .superRefine((envio, contexto) => {
    if (!ehChaveParametroDp(envio.chave)) return;
    const def = definicaoParametroDp(envio.chave);
    if (envio.valor < def.minimo || envio.valor > def.maximo) {
      contexto.addIssue({ code: "custom", path: ["valor"], message: `Use um valor de ${def.minimo} a ${def.maximo} ${def.unidade}` });
    }
  });
export type NovaVigenciaParametro = z.infer<typeof novaVigenciaParametroSchema>;

export type VigenciaParametroDp = {
  valor: number;
  vigenteDesde: string;
  motivo: string | null;
  // Nome de quem gravou.
  criadoPor: string;
  criadoEm: string;
};

export type ParametroDpResposta = {
  chave: ChaveParametroDp;
  // O valor de antes da primeira vigência gravada (o padrão da especificação).
  padrao: number;
  // O que vale hoje: a vigência mais recente já começada, ou o padrão (vigenteDesde null).
  atual: { valor: number; vigenteDesde: string | null };
  // A próxima mudança já agendada (começa depois de hoje), se houver.
  proxima: VigenciaParametroDp | null;
  // Todas as vigências gravadas, da mais nova para a mais antiga.
  historico: VigenciaParametroDp[];
};

export type ParametrosDpResposta = { hoje: string; podeEditar: boolean; parametros: ParametroDpResposta[] };

// Valor de um parâmetro numa data: a vigência mais recente que já começou nessa data; sem nenhuma, o padrão.
export function valorNaData(chave: ChaveParametroDp, vigencias: readonly { valor: number; vigenteDesde: string }[], data: string) {
  let escolhida: { valor: number; vigenteDesde: string } | null = null;
  for (const vigencia of vigencias) {
    if (vigencia.vigenteDesde > data) continue;
    if (!escolhida || vigencia.vigenteDesde > escolhida.vigenteDesde) escolhida = vigencia;
  }
  return escolhida
    ? { valor: escolhida.valor, vigenteDesde: escolhida.vigenteDesde as string | null }
    : { valor: definicaoParametroDp(chave).padrao, vigenteDesde: null };
}
