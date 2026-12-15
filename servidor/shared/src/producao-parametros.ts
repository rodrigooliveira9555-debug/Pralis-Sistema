import { z } from "zod";
import type { ChavePermissao } from "./acessos.ts";
import { PERMISSAO_EDITAR_PRODUTOS, PERMISSAO_VER_PRODUTOS } from "./produtos.ts";

// MER - Parâmetros de Custo (migração para React, entrega 1; tabela producao_parametros_custo, 0052). Os números que as fórmulas C1–C5
// usam (aprovadas pelo Zé em 05/11/2026). Vazio = não preenchido: o custo da ficha sai parcial e diz o que falta (sem valor inventado).
// Quem vê: quem vê produtos ou a produção. Quem grava: quem edita produtos, como a Ficha do Produto e a Produção do Produto
// (aprovado pelo Zé em 08/12/2026; antes, no documento da Produção, qualquer conta ativa gravava).

export const PERMISSAO_VER_PARAMETROS_CUSTO: ChavePermissao[] = [...PERMISSAO_VER_PRODUTOS, "producao_visualizar", "producao_lancar"];
export const PERMISSAO_EDITAR_PARAMETROS_CUSTO: ChavePermissao[] = PERMISSAO_EDITAR_PRODUTOS;

/** Os números, na ordem da tela, com a unidade, quantas casas aceitam e o maior valor que a coluna guarda. */
export const CAMPOS_PARAMETROS_CUSTO = [
  { chave: "horasMes", rotulo: "Horas de trabalho por mês", unidade: "h", casas: 2, maximo: 9999.99, dica: "Divide o salário do cargo para achar o custo do minuto." },
  { chave: "encargosPct", rotulo: "Encargos sobre a folha", unidade: "%", casas: 2, maximo: 9999.99, dica: "Acrescentado ao salário (ex.: 0 se o salário do cargo já inclui)." },
  { chave: "precoKwh", rotulo: "Preço do kWh", unidade: "R$", casas: 4, maximo: 99999999.9999, dica: "Energia elétrica dos equipamentos." },
  { chave: "precoGasKg", rotulo: "Preço do kg de gás", unidade: "R$", casas: 4, maximo: 99999999.9999, dica: "Equipamentos a gás." },
  // P-97, entrega 1 (Zé, 15/12/2026; 0083): o período das compras que contam para o custo do ingrediente. Vazio = 90 dias.
  { chave: "janelaCompraDias", rotulo: "Compras recentes (dias)", unidade: "dias", casas: 0, maximo: 730, dica: "O custo do ingrediente é a compra mais barata deste período. Vazio = 90 dias." }
] as const;
export type ChaveParametroCusto = (typeof CAMPOS_PARAMETROS_CUSTO)[number]["chave"];

/** As fórmulas que usam os parâmetros (texto da tela; as contas moram em dist/producao/dominio.js, custoMinuto e custoDoPlano). */
export const FORMULAS_CUSTO = [
  "Ingredientes = quantidade de cada ingrediente na unidade do estoque × custo da compra recebida mais barata do nome comum nos dias de compras recentes (sem compra no período, a mais recente; sem compra nenhuma, o custo do cadastro).",
  "Mão de obra = tempo de equipe × salário vigente do cargo × (1 + encargos) ÷ (horas por mês × 60).",
  "Energia = tempo do equipamento (com os processos repetidos) × consumo por hora × preço do kWh ou do gás.",
  "Custo da ficha = ingredientes + mão de obra + energia; por unidade = custo ÷ quantidade-base.",
  "Valor sugerido = custo por unidade × (1 + margem) + R$ 0,01; margem do produto ou, se vazia, a do grupo."
] as const;

const temAte = (casas: number) => (v: number) => Math.abs(Math.round(v * 10 ** casas) - v * 10 ** casas) < 1e-6;
function campo(c: (typeof CAMPOS_PARAMETROS_CUSTO)[number]) {
  const base = z.number({ message: `${c.rotulo}: informe um número.` }).finite(`${c.rotulo}: informe um número.`);
  const minimo =
    c.chave === "horasMes"
      ? base.gt(0, "As horas por mês devem ser maiores que zero.")
      : c.chave === "janelaCompraDias"
        ? base.min(1, "As compras recentes valem de 1 a 730 dias.")
        : base.min(0, `${c.rotulo} não pode ser negativo.`);
  return minimo
    .max(c.maximo, `${c.rotulo}: número grande demais.`)
    .refine(temAte(c.casas), `${c.rotulo}: até ${c.casas} casas depois da vírgula.`)
    .nullable();
}
const [horas, encargos, kwh, gas, janela] = CAMPOS_PARAMETROS_CUSTO;
export const parametrosCustoSchema = z.object({
  horasMes: campo(horas),
  encargosPct: campo(encargos),
  precoKwh: campo(kwh),
  precoGasKg: campo(gas),
  // Campo novo (0083): quem grava pela tela de antes (sem ele) continua valendo; ausente = vazio.
  janelaCompraDias: campo(janela).optional().transform((v) => v ?? null)
});
/** Gravação: os números e a versão que a tela leu (0 = ainda não havia parâmetros na tabela). */
export const parametrosCustoEdicaoSchema = parametrosCustoSchema.extend({ versao: z.number().int().min(0) });
export type ParametrosCusto = z.infer<typeof parametrosCustoSchema>;
export type ParametrosCustoResposta = ParametrosCusto & {
  versao: number;
  atualizadoEm: string | null;
  atualizadoPor: string | null;
  podeEditar: boolean;
};

/**
 * Valor que veio do documento antigo (cicluz-producao-v1 › parametros): número válido e dentro da regra, senão vazio. A cópia não inventa:
 * texto, negativo, horas zeradas ou número grande demais ficam vazios (o documento continua guardado como estava).
 */
export function parametroDoDocumento(chave: ChaveParametroCusto, valor: unknown): number | null {
  const c = CAMPOS_PARAMETROS_CUSTO.find((x) => x.chave === chave)!;
  if (valor == null || valor === "" || typeof valor === "boolean") return null;
  const n = Number(valor);
  if (!Number.isFinite(n) || n < 0 || n > c.maximo || ((chave === "horasMes" || chave === "janelaCompraDias") && n === 0)) return null;
  const f = 10 ** c.casas;
  return Math.round(n * f) / f;
}
