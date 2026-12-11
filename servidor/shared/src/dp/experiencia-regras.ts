// Contrato de experiência (0073, P-85): regras puras, sem zod. O site usa a cópia gerada (dist/dp/experiencia-regras.js,
// window.CicluzExperienciaRegras, gerar-regras-dp.mjs) em DES - Contrato de Trabalho; a tela React de DES - Período de Teste importa
// daqui. Começa na admissão; 1ª etapa e uma prorrogação só, no máximo 90 dias somados (CLT art. 445, parágrafo único, e art. 451).
// As datas seguem a planilha de contratos do DP: a 1ª etapa termina no dia início + dias − 1 e a prorrogação começa no dia seguinte.

export const LIMITE_EXPERIENCIA_DIAS = 90;
/** Durações de referência que a tela oferece (a soma das etapas); "Outra duração" deixa o DP informar as duas. */
export const DURACOES_EXPERIENCIA = [
  { dias: 90, primeira: 45, texto: "45 + 45 dias" },
  { dias: 60, primeira: 30, texto: "30 + 30 dias" },
  { dias: 30, primeira: 30, texto: "30 dias, sem prorrogação" }
] as const;

export type DiasExperiencia = { inicio: string; primeiraEtapaDias: number; prorrogacaoDias: number };

const dia = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
/** Soma dias corridos a uma data (aaaa-mm-dd). */
export const somarDias = (data: string, dias: number) => iso(dia(data) + dias * 864e5);
/** Dias corridos de a até b (0 no mesmo dia; negativo se b vem antes). */
export const diasAte = (a: string, b: string) => Math.round((dia(b) - dia(a)) / 864e5);

export type PrazosExperiencia = {
  fimPrimeira: string;
  inicioProrrogacao: string | null;
  fimProrrogacao: string | null;
  /** Último dia da experiência (o fim da prorrogação, ou o da 1ª etapa sem prorrogação). */
  fim: string;
  totalDias: number;
};

export function prazosDaExperiencia(x: DiasExperiencia): PrazosExperiencia {
  const fimPrimeira = somarDias(x.inicio, x.primeiraEtapaDias - 1);
  const inicioProrrogacao = x.prorrogacaoDias > 0 ? somarDias(fimPrimeira, 1) : null;
  const fimProrrogacao = x.prorrogacaoDias > 0 ? somarDias(fimPrimeira, x.prorrogacaoDias) : null;
  return {
    fimPrimeira,
    inicioProrrogacao,
    fimProrrogacao,
    fim: fimProrrogacao ?? fimPrimeira,
    totalDias: x.primeiraEtapaDias + x.prorrogacaoDias
  };
}

/** Erros dos dias informados (vazio = pode gravar). Os mesmos limites do banco (0073). */
export function errosDaExperiencia(x: { primeiraEtapaDias: number; prorrogacaoDias: number }): string[] {
  const erros: string[] = [];
  if (!Number.isInteger(x.primeiraEtapaDias) || x.primeiraEtapaDias < 1) {
    erros.push("Informe a 1ª etapa em dias inteiros, a partir de 1.");
  }
  if (!Number.isInteger(x.prorrogacaoDias) || x.prorrogacaoDias < 0) {
    erros.push("A prorrogação precisa ser um número inteiro de dias (0 = sem prorrogação).");
  }
  if (!erros.length && x.primeiraEtapaDias + x.prorrogacaoDias > LIMITE_EXPERIENCIA_DIAS) {
    erros.push(
      `A soma das etapas (${x.primeiraEtapaDias + x.prorrogacaoDias} dias) passa do limite legal de ${LIMITE_EXPERIENCIA_DIAS} dias.`
    );
  }
  return erros;
}

export type EtapaExperiencia = "aguardando" | "primeira" | "prorrogacao" | "encerrada";

export type SituacaoExperiencia = PrazosExperiencia & {
  etapa: EtapaExperiencia;
  /** Último dia da etapa em curso (a 1ª etapa ou a prorrogação); null fora da experiência. */
  venceEm: string | null;
  /** Dias até o fim da etapa em curso (0 = vence hoje); null fora da experiência. */
  faltam: number | null;
  /** A etapa em curso vence dentro da antecedência do aviso (parâmetro do DP aviso_experiencia_dias), contando hoje. */
  aviso: boolean;
  texto: string;
};

const dataBR = (d: string) => d.slice(8, 10) + "/" + d.slice(5, 7) + "/" + d.slice(0, 4);
const emDias = (n: number) => (n === 0 ? "vence hoje" : n === 1 ? "falta 1 dia" : `faltam ${n} dias`);

/**
 * Onde a experiência está hoje. O aviso olha o fim da etapa em curso: na 1ª etapa é quando o DP decide se prorroga; na prorrogação, o
 * fim da experiência. O sistema não decide nada: só avisa.
 */
export function situacaoDaExperiencia(x: DiasExperiencia, hoje: string, avisoDias: number): SituacaoExperiencia {
  const p = prazosDaExperiencia(x);
  if (hoje < x.inicio) {
    return { ...p, etapa: "aguardando", venceEm: null, faltam: null, aviso: false, texto: "Começa em " + dataBR(x.inicio) + "." };
  }
  if (hoje <= p.fimPrimeira) {
    const faltam = diasAte(hoje, p.fimPrimeira);
    return {
      ...p,
      etapa: "primeira",
      venceEm: p.fimPrimeira,
      faltam,
      aviso: faltam < avisoDias,
      texto:
        "1ª etapa até " +
        dataBR(p.fimPrimeira) +
        " (" +
        emDias(faltam) +
        ")" +
        (p.fimProrrogacao ? "; prorrogação prevista até " + dataBR(p.fimProrrogacao) + "." : "; sem prorrogação.")
    };
  }
  if (p.fimProrrogacao && hoje <= p.fimProrrogacao) {
    const faltam = diasAte(hoje, p.fimProrrogacao);
    return {
      ...p,
      etapa: "prorrogacao",
      venceEm: p.fimProrrogacao,
      faltam,
      aviso: faltam < avisoDias,
      texto: "Prorrogação até " + dataBR(p.fimProrrogacao) + " (" + emDias(faltam) + ")."
    };
  }
  return { ...p, etapa: "encerrada", venceEm: null, faltam: null, aviso: false, texto: "Experiência encerrada em " + dataBR(p.fim) + "." };
}
