import { z } from "zod";
import type { ItemCodigo } from "./codigos.ts";

// Eventos variáveis do mês (registro E). O SEQ é gerado pelo servidor, por (empresa, período, contrato), e só cresce:
// apagar um lançamento não devolve o número (ele pode já ter ido para a ConPlus). Referência e valor são obrigatórios na
// planilha da ConPlus (03/12/2026): o que não se aplica vai 0,00.

const decimal = z
  .string()
  .trim()
  .regex(/^\d{1,9}(,\d{1,2})?$/, "Use vírgula e até 2 casas (ex.: 1,00)");

export const lancamentoNovoSchema = z
  .object({
    cnpj: z.string().regex(/^\d{14}$/, "CNPJ com 14 números"),
    periodo: z.coerce.number().int().positive("Escolha o período de cálculo"),
    contrato: z.coerce.number().int().positive("Escolha o contrato"),
    evento: z.coerce.number().int().positive("Escolha o evento"),
    referencia: decimal,
    valor: decimal,
  })
  .refine((x) => centesimos(x.referencia) > 0 || centesimos(x.valor) > 0, {
    message: "Informe a referência ou o valor",
    path: ["referencia"],
  });
export type LancamentoNovo = z.infer<typeof lancamentoNovoSchema>;

export type LancamentoConplus = {
  id: string;
  cnpj: string;
  periodo: number;
  contrato: number;
  seq: number;
  evento: number;
  referencia: string;
  valor: string;
  criadoEm: string;
};

/** "1,5" → 150 (centésimos). Referência e valor são guardados em inteiro. */
export function centesimos(texto: string): number {
  const m = /^(\d+)(?:,(\d{1,2}))?$/.exec(texto.trim());
  if (!m) return 0;
  return Number(m[1]) * 100 + Number((m[2] ?? "0").padEnd(2, "0"));
}
/** 150 → "1,50". */
export const deCentesimos = (n: number) => Math.floor(n / 100) + "," + String(n % 100).padStart(2, "0");

/**
 * Avisos (não bloqueiam) de um lançamento conferido com a tabela de eventos da empresa: o tipo H (horas) e R (referência)
 * vão na referência; V (valor), no valor. A ConPlus pede que o evento bata no código e na unidade configurada.
 */
export function avisosDoLancamento(
  d: Pick<LancamentoNovo, "evento" | "referencia" | "valor">,
  eventosDaEmpresa: readonly ItemCodigo[] | null,
): string[] {
  if (!eventosDaEmpresa) return [];
  const ev = eventosDaEmpresa.find((x) => x.codigo === String(d.evento));
  if (!ev) return ["O evento " + d.evento + " não está na tabela de eventos desta empresa na ConPlus."];
  const tipo = ev.dados["TIPOHRV"] ?? "";
  const nome = ev.codigo + " (" + ev.descricao + ")";
  const ref = centesimos(d.referencia) > 0;
  const val = centesimos(d.valor) > 0;
  if (tipo === "V")
    return [
      ...(!val ? ["O evento " + nome + " é em valor: informe o valor."] : []),
      ...(ref ? ["O evento " + nome + " é em valor: a referência costuma ficar 0,00."] : []),
    ];
  if (tipo === "H" || tipo === "R") {
    const unidade = tipo === "H" ? "horas" : "referência";
    return [
      ...(!ref ? ["O evento " + nome + " é em " + unidade + ": informe a quantidade na referência."] : []),
      ...(val ? ["O evento " + nome + " é em " + unidade + ": o valor costuma ficar 0,00."] : []),
    ];
  }
  return [];
}
