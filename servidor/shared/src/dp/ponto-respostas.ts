// Ponto (DP bloco 10): o que a API /api/dp/ponto devolve e o que a tela manda. Sem zod (a tela importa daqui); os esquemas ficam em
// ponto.ts. A tela nunca recebe CPF: batida sem cadastro vem com o CPF mascarado.
import type { AjusteDoDia, BatidaDoDia, DiaCalculado, OrigemPonto, Posicao, Previsto, Tolerancias } from "./ponto-encaixe.ts";

export type FontePonto = "arquivo" | "exemplo";

export type ImportacaoPonto = {
  id: string;
  origem: OrigemPonto;
  fonte: FontePonto;
  arquivoNome: string;
  leiaute: string;
  repNumero: string;
  periodoDe: string | null;
  periodoAte: string | null;
  linhas: number;
  batidasLidas: number;
  batidasNovas: number;
  batidasRepetidas: number;
  batidasDivergentes: number;
  linhasIgnoradas: number;
  linhasComErro: number;
  avisosCrc: number;
  avisosHash: number;
  importadoPorNome: string;
  importadoEm: string;
};

/** Resultado de uma importação: o registro e as primeiras linhas com erro (só número da linha e motivo). */
export type ImportacaoResultado = {
  importacao: ImportacaoPonto;
  erros: { linha: number; motivo: string }[];
  avisoTrailer: string | null;
};

export type PessoaNoDia = {
  colaboradorId: string;
  nome: string;
  posto: string | null;
  horario: string | null;
  previsto: Previsto;
  batidas: BatidaDoDia[];
  ajustes: AjusteDoDia[];
  dia: DiaCalculado;
};

export type BatidaSemCadastro = { cpfMascarado: string; horas: string[]; origem: OrigemPonto };

export type PontoDiaResposta = {
  data: string;
  hoje: string;
  tolerancias: Tolerancias;
  coberto: boolean;
  /** Origem das batidas do dia: "exemplo", "relogio", as duas ou nenhuma. */
  origens: OrigemPonto[];
  pessoas: PessoaNoDia[];
  semCadastro: BatidaSemCadastro[];
  podeImportar: boolean;
  podeAjustar: boolean;
};

export type PontoMesResposta = {
  colaboradorId: string;
  nome: string;
  mes: string;
  dias: (PessoaNoDia & { data: string; tolerancias: Tolerancias })[];
  podeAjustar: boolean;
};

export type ImportacoesResposta = { importacoes: ImportacaoPonto[]; temExemplo: boolean; podeImportar: boolean; hoje: string };

export type AjusteEnvio = {
  colaboradorId: string;
  dia: string;
  posicao: Posicao;
  tipo: AjusteDoDia["tipo"];
  batidaId: string | null;
  hora: string | null;
  motivo: string;
};

export const ARQUIVO_MAX_BYTES = 5 * 1024 * 1024;
export const MOTIVO_MIN = 3;
export const MOTIVO_MAX = 500;
export const EXEMPLO_MAX_DIAS = 31;
