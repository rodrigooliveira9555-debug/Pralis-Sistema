import { z } from "zod";
import { cpfValido } from "../convites.ts";
import { dataValida } from "./arquivo.ts";
import { linhasDoCsv } from "./codigos.ts";
import { ACENTOS } from "./windows1252.ts";

// Contratos da ConPlus: os colaboradores ativos da planilha "Colaboradores ativos" (resposta de 03/12/2026: 82 pessoas das
// 4 empresas) e o vínculo CPF ↔ contrato feito à mão. É o que liga o relatório da folha ("Func:" = CODIGOFUNCCONTR) ao
// cadastro. Nome e CPF vão cifrados para o banco (cifra do DP). Nada aqui grava no cadastro de pessoas.

const digitos = (v: string) => v.replace(/\D/g, "");
const cabecalho = (h: string) =>
  h
    .normalize("NFD")
    .replace(ACENTOS, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");

export const formatarCpf = (v: string) => {
  const d = digitos(v);
  return d.length === 11 ? d.slice(0, 3) + "." + d.slice(3, 6) + "." + d.slice(6, 9) + "-" + d.slice(9) : v.trim();
};
export const mascararCpf = (cpf: string) => {
  const d = digitos(cpf);
  return d.length === 11 ? "***." + d.slice(3, 6) + "." + d.slice(6, 9) + "-**" : "";
};

const dataBr = z.union([z.literal(""), z.string().refine(dataValida, "Data inválida (dd/mm/aaaa)")]);

export const contratoNovoSchema = z.object({
  cnpj: z.string().regex(/^\d{14}$/, "CNPJ com 14 números"),
  contrato: z.coerce.number().int().positive("O contrato (CODIGOFUNCCONTR) leva só números"),
  nome: z.string().trim().min(2, "Informe o nome").max(70),
  cpf: z.string().refine(cpfValido, "CPF inválido"),
  dataAdmissao: dataBr.default(""),
  dataDemissao: dataBr.default(""),
  codigoEstab: z.string().trim().max(10).default(""),
  codigoTipoContrato: z.string().trim().max(10).default(""),
  descrTipoContrato: z.string().trim().max(80).default(""),
});
export type ContratoNovo = z.infer<typeof contratoNovoSchema>;

export const importacaoContratosSchema = z.object({
  itens: z.array(contratoNovoSchema).min(1).max(5000),
});
export const vinculoManualSchema = contratoNovoSchema.pick({
  cnpj: true,
  contrato: true,
  nome: true,
  cpf: true,
});

export type ContratoConplus = {
  id: string;
  cnpj: string;
  contrato: number;
  nome: string;
  cpf: string;
  dataAdmissao: string;
  dataDemissao: string;
  codigoEstab: string;
  codigoTipoContrato: string;
  descrTipoContrato: string;
  origem: "conplus" | "manual";
  atualizadoEm: string;
};
export type ResultadoImportacaoContratos = {
  novos: number;
  atualizados: number;
  iguais: number;
};

const COLUNAS = {
  cnpj: ["CNPJ"],
  contrato: ["CODIGOFUNCCONTR", "CONTRATO"],
  nome: ["NOMEFUNC", "NOME"],
  cpf: ["CPFFUNC", "CPF"],
  dataAdmissao: ["DATAADM", "ADMISSAO"],
  dataDemissao: ["DATADEM", "DEMISSAO"],
  codigoEstab: ["CODIGOESTAB"],
  codigoTipoContrato: ["CODIGOTIPOCONTR"],
  descrTipoContrato: ["DESCRTIPOCONTR"],
} as const;

/** A planilha "Colaboradores ativos" da ConPlus (ou um CSV com CPF e CONTRATO) → contratos. */
export function contratosDoCsv(texto: string, cnpjPadrao = ""): { itens: ContratoNovo[]; erros: string[] } {
  const linhas = linhasDoCsv(texto);
  const cab = (linhas[0] ?? []).map(cabecalho);
  if (linhas.length < 2)
    return {
      itens: [],
      erros: ["O arquivo precisa de cabeçalho e ao menos uma linha."],
    };
  const idx = Object.fromEntries(
    Object.entries(COLUNAS).map(([k, nomes]) => [k, cab.findIndex((h) => (nomes as readonly string[]).includes(h))]),
  ) as Record<keyof typeof COLUNAS, number>;
  const faltam = (["contrato", "nome", "cpf"] as const).filter((k) => idx[k] < 0);
  if (faltam.length)
    return {
      itens: [],
      erros: ["Faltam as colunas: " + faltam.map((k) => COLUNAS[k][0]).join(", ") + "."],
    };
  const itens: ContratoNovo[] = [];
  const erros: string[] = [];
  const vistos = new Set<string>();
  linhas.slice(1).forEach((l, k) => {
    const v = (c: keyof typeof COLUNAS) => (idx[c] >= 0 ? (l[idx[c]] ?? "").trim() : "");
    const r = contratoNovoSchema.safeParse({
      cnpj: digitos(v("cnpj") || cnpjPadrao),
      contrato: v("contrato"),
      nome: v("nome").replace(/\s+/g, " "),
      cpf: formatarCpf(v("cpf")),
      dataAdmissao: v("dataAdmissao"),
      dataDemissao: v("dataDemissao"),
      codigoEstab: v("codigoEstab"),
      codigoTipoContrato: v("codigoTipoContrato"),
      descrTipoContrato: v("descrTipoContrato"),
    });
    if (!r.success) {
      erros.push("Linha " + (k + 2) + ": " + (r.error.issues[0]?.message ?? "dado inválido"));
      return;
    }
    const chave = r.data.cnpj + "|" + r.data.contrato;
    if (vistos.has(chave)) {
      erros.push("Linha " + (k + 2) + ": contrato " + r.data.contrato + " repetido no arquivo.");
      return;
    }
    vistos.add(chave);
    itens.push(r.data);
  });
  return { itens, erros };
}

/** Situação no cadastro de pessoas (só leitura): fora, no cadastro ou CPF repetido no cadastro. */
export function situacaoNoCadastro(
  cpf: string,
  cpfsDoCadastro: readonly string[],
): "fora" | "no-cadastro" | "duplicado" {
  const d = digitos(cpf);
  const n = cpfsDoCadastro.filter((x) => digitos(x) === d).length;
  return n === 0 ? "fora" : n === 1 ? "no-cadastro" : "duplicado";
}

/** O CPF ligado a um contrato. Com CNPJ, só nessa empresa; sem, só se o contrato for de uma empresa só. */
export function cpfDoContrato(
  lista: readonly Pick<ContratoConplus, "cnpj" | "contrato" | "cpf">[],
  contrato: string | number,
  cnpj = "",
): string {
  const c = Number(String(contrato).trim());
  if (!Number.isInteger(c) || c <= 0) return "";
  const achados = lista.filter((x) => x.contrato === c && (!cnpj || x.cnpj === digitos(cnpj)));
  return achados.length === 1 ? (achados[0]?.cpf ?? "") : "";
}
