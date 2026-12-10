// Vencimento do exame ocupacional (DP bloco 06), sem zod: o site usa a cópia gerada (dist/dp/exames-vencimento-regras.js,
// gerar-regras-dp.mjs). O sistema não decide prazo legal: a periodicidade vem do cargo (o DP cadastra conforme o PCMSO) ou da data que o
// médico escreveu no ASO. Sem nenhuma das duas, não há vencimento e não há alerta.

export type ExameParaVencer = {
  tipo: string;
  resultado: string;
  data: string | null;
  // "Próximo exame periódico previsto" escrito no ASO (vazio = não informado).
  proximoPeriodico: string;
};

// Soma meses a uma data AAAA-MM-DD; dia que não existe no mês de destino cai no último dia (31/01 + 1 mês = 28 ou 29/02).
export function somarMeses(iso: string, meses: number): string {
  const [a, m, d] = iso.split("-").map(Number) as [number, number, number];
  const total = a * 12 + (m - 1) + meses;
  const ano = Math.floor(total / 12);
  const mes = (total % 12) + 1;
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  return `${ano}-${String(mes).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
}

// Quando vence: só exame APTO que não é demissional. Vale a data do ASO; sem ela, a data do exame + a periodicidade do cargo.
export function venceEm(exame: ExameParaVencer, periodicidadeMeses: number | null): string | null {
  if (exame.tipo === "demissional" || exame.resultado !== "apto") return null;
  if (exame.proximoPeriodico) return exame.proximoPeriodico;
  if (!exame.data || !periodicidadeMeses) return null;
  return somarMeses(exame.data, periodicidadeMeses);
}

export type SituacaoVencimento = "vencido" | "a_vencer" | "em_dia";

// "A vencer" = vence dentro da antecedência do aviso (parâmetro do DP aviso_periodico_dias), contando hoje.
export function situacaoVencimento(vence: string, hoje: string, antecedenciaDias: number): SituacaoVencimento {
  if (vence < hoje) return "vencido";
  const [a, m, d] = hoje.split("-").map(Number) as [number, number, number];
  const limite = new Date(Date.UTC(a, m - 1, d + antecedenciaDias)).toISOString().slice(0, 10);
  return vence <= limite ? "a_vencer" : "em_dia";
}

export const ROTULO_VENCIMENTO: Record<SituacaoVencimento, string> = {
  vencido: "Vencido",
  a_vencer: "A vencer",
  em_dia: "Em dia"
};

/**
 * Os exames que valem para quem está numa vaga (ficha da vaga, 0071; P-81 D3): os da vaga substituem os do cargo, enquanto o posto
 * for do cargo para o qual foram gravados. Aqui (sem zod) porque a guia de exames do site também usa.
 */
export function examesQueValem<T extends { cargoChave: string }>(
  doCargo: T | null | undefined,
  daVaga: T | null | undefined,
  cargoDoPosto: string | null | undefined
): T | null {
  return daVaga && cargoDoPosto && daVaga.cargoChave === cargoDoPosto ? daVaga : (doCargo ?? null);
}
