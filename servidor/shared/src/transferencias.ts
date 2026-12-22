import { z } from "zod";

// CNT - Transferências (Transferências · Contas / Locais › Lançamentos). Até 22/12/2026 a "Nova Transferência" era um esboço que só
// conferia o preenchimento (dist/transferencias/transferencias.js, P-48). Na migração para TypeScript ela passou a GRAVAR no servidor,
// com as regras que o esboço já conferia (decisões em docs/migracao-typescript/decisoes-cnt-lancamentos.md, D4 a D9):
//  - valor em CENTAVOS (inteiro), fechado na calculadora; a soma de Notas e a de Moedas guardadas à parte (P-48 h);
//  - data, conta de origem e uma ou várias contas de destino (Múltiplo destino), pelo NOME da conta (é a chave do cadastro de contas);
//    a origem nunca é destino;
//  - lacre do destino (com lacre: o número) e as transferências de retorno (cada uma com ou sem lacre), os lacres diferentes entre si;
//  - tempo de aceite (dias, horas ou dias e horas) e a observação, só guardados (o que o sistema faz com eles é a P-51).
// O que o esboço não tinha continua fora: anexos, confirmação de recebimento e saldo da conta (P-48 c, d).

export const TRANSF_MAX_DIAS_ACEITE = 365;
// O mesmo teto da calculadora (R$ 999 milhões).
export const TRANSF_MAX_CENTAVOS = 99_999_999_999;
const hora24 = /^([01]\d|2[0-3]):[0-5]\d$/;
const conta = z.string().trim().min(1, "Escolha a conta").max(120);
const lacre = z.string().trim().min(1, "Informe o número do lacre").max(100);
const centavos = z.number().int("Centavos inteiros").min(-TRANSF_MAX_CENTAVOS).max(TRANSF_MAX_CENTAVOS);

export const retornoSchema = z
  .object({ comLacre: z.boolean(), lacreNumero: lacre.nullable() })
  .refine((r) => (r.comLacre ? Boolean(r.lacreNumero) : r.lacreNumero === null), {
    message: "Informe o número do lacre de cada transferência de retorno com lacre."
  });

export const aceiteSchema = z
  .object({
    modo: z.enum(["dias", "horas", "ambos"]),
    dias: z.number().int().min(1).max(TRANSF_MAX_DIAS_ACEITE).nullable(),
    horas: z.string().regex(hora24, "Informe as horas do tempo de aceite (hh:mm).").nullable()
  })
  .refine((a) => (a.modo === "horas" ? a.dias === null : a.dias !== null), {
    message: `Informe os dias do tempo de aceite (de 1 a ${TRANSF_MAX_DIAS_ACEITE}).`
  })
  .refine((a) => (a.modo === "dias" ? a.horas === null : a.horas !== null), { message: "Informe as horas do tempo de aceite (hh:mm)." });

export const transferenciaSchema = z
  .object({
    data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use AAAA-MM-DD"),
    valorCentavos: z.number().int().min(1, "Informe o valor da transferência.").max(TRANSF_MAX_CENTAVOS),
    notasCentavos: centavos,
    moedasCentavos: centavos,
    origem: conta,
    destinos: z.array(conta).min(1, "Escolha a origem e o destino.").max(50),
    lacreDestino: z.object({ comLacre: z.boolean(), lacreNumero: lacre.nullable() }),
    retornos: z.array(retornoSchema).max(100),
    aceite: aceiteSchema.nullable(),
    observacao: z.string().trim().max(500)
  })
  .superRefine((t, ctx) => {
    const erro = conferirTransferencia(t);
    if (erro) ctx.addIssue({ code: "custom", message: erro });
  });
export type TransferenciaEntrada = z.infer<typeof transferenciaSchema>;

const chave = (s: string) => s.trim().toLocaleLowerCase("pt-BR");

/** As conferências que o esboço já fazia (e as que a gravação pede). Devolve o erro, ou "" quando está certo. */
export function conferirTransferencia(t: Omit<TransferenciaEntrada, "data" | "observacao" | "aceite">): string {
  if (t.notasCentavos + t.moedasCentavos !== t.valorCentavos) return "A soma de notas e moedas não bate com o valor.";
  if (t.destinos.some((d) => chave(d) === chave(t.origem))) return "A conta de origem não pode ser destino.";
  if (new Set(t.destinos.map(chave)).size !== t.destinos.length) return "A mesma conta de destino foi escolhida duas vezes.";
  if (t.lacreDestino.comLacre !== Boolean(t.lacreDestino.lacreNumero)) return "Informe o número do lacre da transferência.";
  const lacres = [...(t.lacreDestino.lacreNumero ? [t.lacreDestino.lacreNumero] : []), ...t.retornos.map((r) => r.lacreNumero ?? "").filter(Boolean)].map(chave);
  if (new Set(lacres).size !== lacres.length) return "Os lacres precisam ser diferentes entre si.";
  return "";
}

/** "Aceite em 1 dia e 04:30." — o resumo da tela (só diz QUANTO tempo; P-51). */
export function resumoDoAceite(a: { modo: "dias" | "horas" | "ambos" | ""; dias: number; horas: string }) {
  const partes: string[] = [];
  if (a.modo !== "horas") partes.push(a.dias ? a.dias + (a.dias === 1 ? " dia" : " dias") : "informe os dias");
  if (a.modo !== "dias") partes.push(hora24.test(a.horas) ? a.horas : "informe as horas");
  return "Aceite em " + partes.join(" e ") + ".";
}

/** O nome de cada retorno (Rodrigo, 16/12/2026): o número da posição; o último leva "último". */
export const nomeDoRetorno = (k: number, n: number) => "Retorno " + (k + 1) + (k === n - 1 ? " último" : "") + " (-)";

export type TransferenciaResposta = {
  id: string;
  data: string;
  valorCentavos: number;
  notasCentavos: number;
  moedasCentavos: number;
  origem: string;
  destinos: string[];
  lacreDestino: { comLacre: boolean; lacreNumero: string | null };
  retornos: { comLacre: boolean; lacreNumero: string | null }[];
  aceite: { modo: "dias" | "horas" | "ambos"; dias: number | null; horas: string | null } | null;
  observacao: string;
  criadoPorNome: string | null;
  criadoEm: string;
};
export type TransferenciasResposta = { transferencias: TransferenciaResposta[]; podeLancar: boolean };
