// DES - Horários e Escalas de trabalho (DP bloco 03a): o modelo de horário/escala como o servidor o devolve em GET /api/dp/horarios.
// A tela grava o documento cicluz-horarios-v1; o servidor monta a tabela horarios a cada gravação (projeção "horarios").

export type HorarioDp = {
  id: string;
  nome: string;
  sigla: string | null;
  // "5x2", "4x3", "12x36" (ou "6x1"/vazio nos convertidos que pedem revisão).
  escala: string | null;
  // 0 = domingo … 6 = sábado, em ordem crescente.
  diasSemana: number[];
  // "HH:MM" ou null.
  entrada: string | null;
  saida: string | null;
  intervaloInicio: string | null;
  intervaloMin: number | null;
  cargaSemanalMin: number | null;
  // Horário diferente em algum dia: { "6": { entrada, saida, intervaloInicio, intervaloMin } }.
  porDia: Record<string, unknown>;
  ativo: boolean;
};

export type SituacaoProjecaoDp = { assunto: string; situacao: string; mensagem: string | null };

export type HorariosDpResposta = { horarios: HorarioDp[]; situacao: SituacaoProjecaoDp };
