import { z } from "zod";
import type { TabelaCodigosQuestor } from "./colunas-questor.ts";
import { ACENTOS, BOM } from "./windows1252.ts";

// Tabelas de códigos do Questor que a ConPlus manda em planilha (resposta de 03/12/2026, pasta "Tabelas de codigos" e
// "Eventos variaveis"). Cada planilha é reconhecida pelo cabeçalho: dá para importar todas de uma vez. Reimportar uma
// tabela troca o conteúdo dela (das empresas que vieram no arquivo): a planilha da ConPlus é a verdade.

export type TabelaCodigos = TabelaCodigosQuestor | "empresas" | "causas_demissao";

type Definicao = {
  titulo: string;
  porEmpresa: boolean;
  /** Colunas que identificam a planilha (todas presentes no cabeçalho). */
  assinatura: readonly string[];
  codigo: string;
  descricao: string;
  /** Outras colunas guardadas (as que a conferência ou a tela usam). */
  guardar: readonly string[];
};

export const TABELAS_CODIGOS: Record<TabelaCodigos, Definicao> = {
  empresas: {
    titulo: "Empresas",
    porEmpresa: false,
    assinatura: ["CNPJ", "CODIGOEMPRESA", "RAZAOSOCIAL"],
    codigo: "CODIGOEMPRESA",
    descricao: "RAZAOSOCIAL",
    guardar: ["CNPJ"],
  },
  cargos: {
    titulo: "Cargos",
    porEmpresa: true,
    assinatura: ["CNPJ", "CODIGOCARGO", "DESCRCARGO"],
    codigo: "CODIGOCARGO",
    descricao: "DESCRCARGO",
    guardar: ["STATUS"],
  },
  escalas: {
    titulo: "Escalas",
    porEmpresa: true,
    assinatura: ["CNPJ", "CODIGOESCALA", "DESCRESCALA"],
    codigo: "CODIGOESCALA",
    descricao: "DESCRESCALA",
    guardar: [],
  },
  filiais: {
    titulo: "Filiais",
    porEmpresa: true,
    assinatura: ["CNPJ", "CODIGOESTAB", "NOMEESTAB"],
    codigo: "CODIGOESTAB",
    descricao: "NOMEESTAB",
    guardar: ["SIGLAESTADO"],
  },
  organograma: {
    titulo: "Organograma",
    porEmpresa: true,
    assinatura: ["CNPJ", "DESCRORGAN", "CLASSIFORGAN"],
    codigo: "CLASSIFORGAN",
    descricao: "DESCRORGAN",
    guardar: ["CODIGOESTAB", "TIPOCONTA"],
  },
  local_contabil: {
    titulo: "Local contábil",
    porEmpresa: true,
    assinatura: ["CNPJ", "CODIGOLOCALCTB", "DESCRLOCALCTB"],
    codigo: "CODIGOLOCALCTB",
    descricao: "DESCRLOCALCTB",
    guardar: [],
  },
  periodos_calculo: {
    titulo: "Períodos de cálculo",
    porEmpresa: true,
    assinatura: ["CNPJ", "CODIGOPERCALCULO", "COMPET"],
    codigo: "CODIGOPERCALCULO",
    descricao: "COMPETDESCRTIPOCALC",
    guardar: ["COMPET", "CODIGOTIPOCALC", "DESCRTIPOCALC", "DATAINICIALFOLHA", "DATAFINALFOLHA"],
  },
  eventos: {
    titulo: "Eventos variáveis",
    porEmpresa: true,
    assinatura: ["EVENTO", "DESCRICAO", "SEQUENCIA", "FILIAL"],
    codigo: "EVENTO",
    descricao: "DESCRICAO",
    guardar: ["TIPOHRV", "NATUREZA"],
  },
  sindicatos: {
    titulo: "Sindicatos",
    porEmpresa: false,
    assinatura: ["CODIGOSIND", "NOMESIND"],
    codigo: "CODIGOSIND",
    descricao: "NOMESIND",
    guardar: ["SIGLASIND", "INSCRFEDERAL"],
  },
  municipios: {
    titulo: "Municípios",
    porEmpresa: false,
    assinatura: ["SIGLAESTADO", "CODIGOMUNIC", "NOMEMUNIC"],
    codigo: "CODIGOMUNIC",
    descricao: "NOMEMUNIC",
    guardar: ["SIGLAESTADO", "CODIGORAIS"],
  },
  estados: {
    titulo: "Estados",
    porEmpresa: false,
    assinatura: ["SIGLAESTADO", "NOMEESTADO", "ESTADOBRASIL"],
    codigo: "SIGLAESTADO",
    descricao: "NOMEESTADO",
    guardar: [],
  },
  paises: {
    titulo: "Países",
    porEmpresa: false,
    assinatura: ["CODIGOPAIS", "NOMEPAIS"],
    codigo: "CODIGOPAIS",
    descricao: "NOMEPAIS",
    guardar: [],
  },
  bancos: {
    titulo: "Bancos",
    porEmpresa: false,
    assinatura: ["CODIGOBANCO", "NOMEBANCO", "CODIGOISPB"],
    codigo: "CODIGOBANCO",
    descricao: "NOMEBANCO",
    guardar: [],
  },
  agencias: {
    titulo: "Agências",
    porEmpresa: false,
    assinatura: ["CODIGOAGENCIABANC", "CODIGOBANCO", "NUMEROAGENCIA"],
    codigo: "CODIGOAGENCIABANC",
    descricao: "NOMEAGENCIA",
    guardar: ["CODIGOBANCO", "NUMEROAGENCIA", "DIGITOAGENCIA"],
  },
  tipos_logradouro: {
    titulo: "Tipos de logradouro",
    porEmpresa: false,
    assinatura: ["CODIGOTIPOLOGRAD", "DESCRTIPOLOGRAD"],
    codigo: "CODIGOTIPOLOGRAD",
    descricao: "DESCRTIPOLOGRAD",
    guardar: ["SIGLA"],
  },
  orgaos_emissores: {
    titulo: "Órgãos emissores",
    porEmpresa: false,
    assinatura: ["CODIGOORGAOEMISSOR", "SIGLAORGAOEMISSOR"],
    codigo: "CODIGOORGAOEMISSOR",
    descricao: "DESCRORGAOEMISSOR",
    guardar: ["SIGLAORGAOEMISSOR"],
  },
  conselhos: {
    titulo: "Conselhos profissionais",
    porEmpresa: false,
    assinatura: ["CODIGOCONSELHO", "NOMECONSELHO"],
    codigo: "CODIGOCONSELHO",
    descricao: "NOMECONSELHO",
    guardar: ["SIGLACONSELHO"],
  },
  tipos_contrato: {
    titulo: "Tipos de contrato",
    porEmpresa: false,
    assinatura: ["CODIGOTIPOCONTR", "DESCRTIPOCONTR", "CATEGESOCIAL"],
    codigo: "CODIGOTIPOCONTR",
    descricao: "DESCRTIPOCONTR",
    guardar: ["CATEGORIA", "CATEGESOCIAL"],
  },
  tipos_fato_prazo: {
    titulo: "Fatos de prazo determinado",
    porEmpresa: false,
    assinatura: ["CODIGOTIPOFATO", "DESCRICAOFATO"],
    codigo: "CODIGOTIPOFATO",
    descricao: "DESCRICAOFATO",
    guardar: [],
  },
  causas_demissao: {
    titulo: "Causas de demissão",
    porEmpresa: false,
    assinatura: ["CODIGOCAUSA", "DESCRCAUSA"],
    codigo: "CODIGOCAUSA",
    descricao: "DESCRCAUSA",
    guardar: [],
  },
};

export const NOMES_TABELAS = Object.keys(TABELAS_CODIGOS) as TabelaCodigos[];

const cabecalho = (h: string) =>
  h
    .normalize("NFD")
    .replace(ACENTOS, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
const digitos = (v: string) => v.replace(/\D/g, "");
const semMatriz = (razao: string) =>
  razao
    .replace(/-\s*matriz\s*$/i, "")
    .trim()
    .toUpperCase();

/** Separa um CSV com ";" (aspas opcionais, "" dentro das aspas). Linhas vazias ficam de fora. */
export function linhasDoCsv(texto: string): string[][] {
  const linhas: string[][] = [];
  let campo = "";
  let linha: string[] = [];
  let aspas = false;
  const t = texto.replace(BOM, "");
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (aspas) {
      if (ch === '"' && t[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (ch === '"') aspas = false;
      else campo += ch;
    } else if (ch === '"' && campo === "") aspas = true;
    else if (ch === ";") {
      linha.push(campo);
      campo = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && t[i + 1] === "\n") i++;
      linha.push(campo);
      if (linha.some((x) => x.trim() !== "")) linhas.push(linha);
      linha = [];
      campo = "";
    } else campo += ch;
  }
  linha.push(campo);
  if (linha.some((x) => x.trim() !== "")) linhas.push(linha);
  return linhas;
}

export const itemCodigoSchema = z.object({
  cnpj: z.union([z.literal(""), z.string().regex(/^\d{14}$/)]),
  codigo: z.string().trim().min(1).max(40),
  descricao: z.string().trim().max(300),
  dados: z.record(z.string(), z.string().max(300)).default({}),
});
export type ItemCodigo = z.infer<typeof itemCodigoSchema>;

export const importacaoCodigosSchema = z.object({
  tabela: z.enum(NOMES_TABELAS as [TabelaCodigos, ...TabelaCodigos[]]),
  itens: z.array(itemCodigoSchema).min(1).max(10_000),
});
export type ImportacaoCodigos = z.infer<typeof importacaoCodigosSchema>;

export type TabelaLida =
  { tabela: TabelaCodigos; itens: ItemCodigo[]; erros: string[] } | { tabela: null; itens: []; erros: string[] };

/** Qual tabela é esta planilha, pelo cabeçalho. */
export function tabelaPeloCabecalho(cab: readonly string[]): TabelaCodigos | null {
  const tem = new Set(cab.map(cabecalho));
  if (tem.has("CODIGOFUNCCONTR")) return null; // a lista de colaboradores ativos (aba Colaboradores), não uma tabela de códigos
  const achadas = NOMES_TABELAS.filter((t) => TABELAS_CODIGOS[t].assinatura.every((c) => tem.has(c)));
  // Empresas e outras planilhas têm CNPJ e CODIGOEMPRESA; a mais específica (mais colunas na assinatura) ganha.
  achadas.sort((a, b) => TABELAS_CODIGOS[b].assinatura.length - TABELAS_CODIGOS[a].assinatura.length);
  return achadas[0] ?? null;
}

/**
 * Uma planilha da ConPlus → itens. A planilha de eventos traz o nome da empresa (Razão Social ou Empresa), não o CNPJ:
 * o CNPJ sai da tabela Empresas (cnpjDaRazao), que precisa ter sido importada antes.
 */
export function lerTabelaDaConplus(
  texto: string,
  cnpjDaRazao: (razao: string) => string | null = () => null,
): TabelaLida {
  const linhas = linhasDoCsv(texto);
  const cab = linhas[0];
  if (!cab || linhas.length < 2)
    return {
      tabela: null,
      itens: [],
      erros: ["A planilha precisa de cabeçalho e ao menos uma linha."],
    };
  const tabela = tabelaPeloCabecalho(cab);
  if (!tabela)
    return {
      tabela: null,
      itens: [],
      erros: ["Não reconheci esta planilha pelo cabeçalho (" + cab.slice(0, 4).join(", ") + "…)."],
    };
  const T = TABELAS_CODIGOS[tabela];
  const nomes = cab.map(cabecalho);
  const idx = (nome: string) => nomes.indexOf(nome);
  // A planilha de eventos chama o tipo de "Tipo (H/R/V)" e a empresa de "Razão Social" (por empresa) ou "Empresa" (todas juntas).
  const iTipo = nomes.findIndex((n) => n.startsWith("TIPO"));
  const iEmpresa = nomes.findIndex((n) => n === "RAZAOSOCIAL" || n === "EMPRESA");
  const itens: ItemCodigo[] = [];
  const erros: string[] = [];
  const vistos = new Set<string>();
  linhas.slice(1).forEach((l, k) => {
    const v = (nome: string) => {
      const i = idx(nome);
      return i >= 0 ? (l[i] ?? "").trim() : "";
    };
    const numero = k + 2;
    let cnpj = "";
    if (T.porEmpresa) {
      if (tabela === "eventos") {
        const razao = iEmpresa >= 0 ? (l[iEmpresa] ?? "").trim() : "";
        cnpj = cnpjDaRazao(semMatriz(razao)) ?? "";
        if (!cnpj) {
          erros.push(
            "Linha " +
              numero +
              ': a empresa "' +
              razao +
              '" não está na tabela Empresas (importe a planilha Empresas antes).',
          );
          return;
        }
      } else cnpj = digitos(v("CNPJ"));
      if (!/^\d{14}$/.test(cnpj)) {
        erros.push("Linha " + numero + ": CNPJ inválido.");
        return;
      }
    }
    const codigo = v(T.codigo);
    if (!codigo) {
      erros.push("Linha " + numero + ": sem " + T.codigo + ".");
      return;
    }
    const chave = cnpj + "|" + codigo;
    if (vistos.has(chave)) {
      erros.push("Linha " + numero + ": código " + codigo + " repetido.");
      return;
    }
    vistos.add(chave);
    const dados: Record<string, string> = {};
    for (const g of T.guardar) {
      const valor =
        g === "TIPOHRV" ? (iTipo >= 0 ? (l[iTipo] ?? "").trim() : "") : g === "CNPJ" ? digitos(v("CNPJ")) : v(g);
      if (valor) dados[g] = valor;
    }
    itens.push({
      cnpj,
      codigo,
      descricao: v(T.descricao).replace(/\s+/g, " "),
      dados,
    });
  });
  return { tabela, itens, erros };
}

/** O CNPJ (14 dígitos) de uma razão social, pela tabela Empresas importada. */
export function cnpjPelaRazao(empresas: readonly ItemCodigo[]) {
  const mapa = new Map(empresas.map((e) => [semMatriz(e.descricao), e.dados["CNPJ"] ?? ""]));
  return (razao: string) => mapa.get(semMatriz(razao)) || null;
}

/** O código da empresa no Questor (coluna 2 do registro E) de um CNPJ, pela tabela Empresas. */
export function codigoDaEmpresa(empresas: readonly ItemCodigo[], cnpj: string): string | null {
  return empresas.find((e) => e.dados["CNPJ"] === digitos(cnpj))?.codigo ?? null;
}
