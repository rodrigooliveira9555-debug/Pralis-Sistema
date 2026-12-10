import { z } from "zod";
import { definicaoParametroDp, ehChaveParametroDp, type ChaveParametroDp } from "./parametros-definicoes.ts";

// Parâmetros do DP com vigência (bloco 02, GP-0 do plano). Cada valor vale a partir de uma data; mudar cria uma vigência nova
// e nunca reescreve o passado. Sem vigência gravada, vale o padrão (parametros-definicoes.ts).
export * from "./parametros-definicoes.ts";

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
