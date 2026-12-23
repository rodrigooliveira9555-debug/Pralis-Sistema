import { dobrar } from "../../site/formato.ts";

// Custo da folha de pagamento (19/11/2026, pedido do Rodrigo; em React desde 23/12/2026, antes dist/folha-custos.js). Nenhuma conta de
// folha é feita aqui: o Realizado vem da planilha da contabilidade e a única conta é Diferença = Realizado − Projetado, quando há os dois.
// O Projetado fica em branco até o Rodrigo definir as regras de cada reflexo.

/** Grupos de despesa de pessoal, pelo id fixo do cadastro: Folha, Premiação, Benefícios, Diárias e H. Extras, Encargos, Vale Transporte, 13º, Férias e Rescisões. */
export const COLUNAS_PADRAO = ["g8", "g9", "g10", "g11", "g12", "g13", "g14", "g15"];

export type Coluna = { id: string; nome: string };
export type PessoaDaFolha = { id: string; nome: string; cpf: string; cargo: string; ativo: boolean };
/** Centavos por colaborador e por reflexo. */
export type Valores = Record<string, Record<string, number>>;
export type MesImportado = { importadoEm: string; arquivo: string; valores: Valores };
export type DocumentoDaFolha = { version: number; meses: Record<string, MesImportado> };
export type Csv = { titulos: string[]; linhas: string[][] };
/** Qual coluna do arquivo é o quê (cpf, nome e o id de cada reflexo); null: não tem no arquivo. */
export type Mapa = Record<string, number | null>;

export const dinheiro = (centavos: number | null) =>
  centavos == null ? "—" : (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
/** Soma que respeita o "sem valor": null só vira número quando aparece o primeiro valor. */
export const somar = (a: number | null, b: number | null) => (b == null ? a : (a ?? 0) + b);
export const diferenca = (projetado: number | null, realizado: number | null) =>
  projetado != null && realizado != null ? realizado - projetado : null;
export const valorDe = (valores: Valores, pessoaId: string, colunaId: string) => {
  const v = valores[pessoaId]?.[colunaId];
  return Number.isInteger(v) ? v! : null;
};
export function situacaoDoValor(projetado: number | null, realizado: number | null) {
  if (projetado == null && realizado == null) return "Sem valores nesta competência";
  if (realizado == null) return "Sem realizado importado";
  if (projetado == null) return "Sem projetado (aguarda as regras da folha)";
  return realizado === projetado ? "Conciliado" : "Divergente";
}

/** O texto do arquivo: UTF-8 ou, pela marca do começo, o "Unicode" do Excel (UTF-16). */
export function textoDoArquivo(bytes: ArrayBuffer): string {
  const [a, b] = new Uint8Array(bytes);
  const tipo = a === 0xff && b === 0xfe ? "utf-16le" : a === 0xfe && b === 0xff ? "utf-16be" : "utf-8";
  return new TextDecoder(tipo).decode(bytes);
}

/** CSV simples: separador ; ou , (o que mais aparece na primeira linha), aspas duplas, primeira linha = títulos. */
export function lerCsv(texto: string): Csv {
  const limpo = texto.replace(/^\uFEFF/, "");
  const primeira = limpo.split(/\r?\n/)[0] ?? "";
  const sep = (primeira.match(/;/g) ?? []).length >= (primeira.match(/,/g) ?? []).length ? ";" : ",";
  const linhas: string[][] = [];
  let atual: string[] = [];
  let campo = "";
  let aspas = false;
  const fecharCampo = () => {
    atual.push(campo);
    campo = "";
  };
  const fecharLinha = () => {
    fecharCampo();
    linhas.push(atual);
    atual = [];
  };
  for (let i = 0; i < limpo.length; i++) {
    const c = limpo[i]!;
    if (aspas) {
      if (c !== '"') campo += c;
      else if (limpo[i + 1] === '"') {
        campo += '"';
        i++;
      } else aspas = false;
    } else if (c === '"') aspas = true;
    else if (c === sep) fecharCampo();
    else if (c === "\n") fecharLinha();
    else if (c !== "\r") campo += c;
  }
  if (campo !== "" || atual.length) fecharLinha();
  const uteis = linhas.filter((l) => l.some((c) => c.trim() !== ""));
  return { titulos: (uteis[0] ?? []).map((t) => t.trim()), linhas: uteis.slice(1) };
}

/** "1.234,56", "R$ 1.234,56", "1234.56" ou "1234,5" → centavos; vazio → null; inválido → NaN. */
export function centavosDe(texto: string | null | undefined): number | null {
  let s = String(texto ?? "").replace(/[R$\s]/g, "");
  if (s === "" || s === "-") return null;
  const negativo = /^-|^\(.*\)$/.test(s);
  s = s.replace(/[()-]/g, "");
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else if (/\.\d{3}(\.|$)/.test(s) && !/\.\d{1,2}$/.test(s)) s = s.replace(/\./g, "");
  else s = s.replace(/,/g, "");
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) * (negativo ? -1 : 1) : NaN;
}

const chave = (t: string | undefined) => dobrar(t).trim();
/** Sugere a coluna do arquivo para cada campo, pelo título parecido; o usuário confere e ajusta. */
export function sugerir(titulos: string[], colunas: Coluna[]): Mapa {
  const t = titulos.map(chave);
  const achar = (...pistas: string[]) => {
    const i = t.findIndex((x) => pistas.some((p) => x.includes(p)));
    return i < 0 ? null : i;
  };
  const mapa: Mapa = { cpf: achar("cpf"), nome: achar("nome", "colaborador", "funcionario") };
  for (const c of colunas) mapa[c.id] = achar(chave(c.nome));
  return mapa;
}

export type Conferencia = {
  valores: Valores;
  achados: number;
  /** Número da linha no arquivo (a primeira de dados é a 2) de quem não está no cadastro. */
  semPessoa: number[];
  invalidos: number;
  total: number;
  temIdentificacao: boolean;
  temValor: boolean;
};
/** Liga cada linha do arquivo a um colaborador (CPF; sem CPF, o nome igual) e soma o que será importado. Nada é gravado aqui. */
export function conferir(linhas: string[][], mapa: Mapa, colunas: Coluna[], pessoas: PessoaDaFolha[]): Conferencia {
  const porCpf = new Map(pessoas.filter((p) => p.cpf).map((p) => [p.cpf, p]));
  const porNome = new Map(pessoas.map((p) => [chave(p.nome), p]));
  const usadas = colunas.filter((c) => mapa[c.id] != null);
  const cpfEm = mapa["cpf"] ?? null;
  const nomeEm = mapa["nome"] ?? null;
  const valores: Valores = {};
  const semPessoa: number[] = [];
  let invalidos = 0;
  let total = 0;
  linhas.forEach((l, i) => {
    const cpf = cpfEm != null ? (l[cpfEm] ?? "").replace(/\D/g, "") : "";
    const nome = nomeEm != null ? chave(l[nomeEm]) : "";
    const p = (cpf && porCpf.get(cpf)) || (nome && porNome.get(nome));
    if (!p) return void semPessoa.push(i + 2);
    for (const c of usadas) {
      const v = centavosDe(l[mapa[c.id]!]);
      if (v == null) continue;
      if (Number.isNaN(v)) {
        invalidos++;
        continue;
      }
      (valores[p.id] ??= {})[c.id] = v;
      total += v;
    }
  });
  return {
    valores,
    achados: Object.keys(valores).length,
    semPessoa,
    invalidos,
    total,
    temIdentificacao: cpfEm != null || nomeEm != null,
    temValor: usadas.length > 0,
  };
}

/** Quantos colaboradores e quanto foi importado no mês (a linha de "Meses importados"). */
export function resumoDoMes(m: MesImportado) {
  const linhas = Object.values(m.valores ?? {});
  return {
    pessoas: linhas.length,
    total: linhas.reduce((t, v) => t + Object.values(v).reduce((a, b) => a + b, 0), 0),
  };
}
