import { Conplus } from "@cicluz/shared";
import type { EmpresaArquivo } from "./dados";

// Regras da aba Admissão sem tela: o formulário (A, B, C e os dependentes D), o arquivo que ele gera e a conferência
// apontada de volta para cada bloco do formulário.

export type Formulario = { a: Conplus.Valores; b: Conplus.Valores; c: Conplus.Valores; d: Conplus.Valores[] };

export const formularioVazio = (): Formulario => ({ a: {}, b: {}, c: {}, d: [] });

export const formularioDoModelo = (): Formulario => ({
  a: Conplus.valoresDaLinha(Conplus.MODELO.A),
  b: Conplus.valoresDaLinha(Conplus.MODELO.B),
  c: Conplus.valoresDaLinha(Conplus.MODELO.C),
  d: [Conplus.valoresDaLinha(Conplus.MODELO.D)],
});

/** Um arquivo lido (aba Ler arquivo) vira o formulário: uma pessoa, com C e D quando houver. */
export function formularioDasLinhas(linhas: readonly Conplus.LinhaLida[]): Formulario {
  const f = formularioVazio();
  for (const l of linhas) {
    const v: Conplus.Valores = {};
    l.colunas.forEach((c) => {
      v[c.n] = c.valor;
    });
    if (l.registro === "A") f.a = v;
    else if (l.registro === "B") f.b = v;
    else if (l.registro === "C") f.c = v;
    else if (l.registro === "D") f.d.push(v);
  }
  return f;
}

export const valoresDoBloco = (f: Formulario, chave: string): Conplus.Valores =>
  chave === "A" ? f.a : chave === "B" ? f.b : chave === "C" ? f.c : (f.d[Number(chave.slice(1))] ?? {});

/** Muda uma coluna de um bloco, sem mexer no resto (estado imutável). */
export function mudarValor(f: Formulario, chave: string, n: number, valor: string): Formulario {
  if (chave === "A") return { ...f, a: { ...f.a, [n]: valor } };
  if (chave === "B") return { ...f, b: { ...f.b, [n]: valor } };
  if (chave === "C") return { ...f, c: { ...f.c, [n]: valor } };
  const i = Number(chave.slice(1));
  return { ...f, d: f.d.map((dep, j) => (j === i ? { ...dep, [n]: valor } : dep)) };
}

/** O que o S2 põe sozinho numa coluna: identificador, CNPJ, código da empresa e D3/D4 copiados do titular. */
export function valorFixo(c: Conplus.Coluna, empresa: EmpresaArquivo, f: Formulario): string | null {
  if (c.n === 1) return c.registro;
  if (c.fixo === "cnpj") return empresa.cnpj;
  if (c.fixo === "empresa") return empresa.codigo;
  if (c.fixo === "valor") return c.valor;
  if (c.deriva) {
    const [reg, n] = c.deriva;
    return ((reg === "A" ? f.a : f.b)[n] ?? "").trim();
  }
  return null;
}

export type ResultadoAdmissao = {
  linhas: string[];
  texto: string;
  conferencia: Conplus.Conferencia;
  igualAoModelo: boolean;
  /** Bloco (A, B, C, D0…) → coluna → problema. */
  problemas: Map<string, Map<number, string>>;
  /** Linha do arquivo → bloco, para levar o apontamento ao campo. */
  blocoDaLinha: string[];
};

export function conferirAdmissao(
  f: Formulario,
  empresa: EmpresaArquivo,
  op: Conplus.OpcoesConferencia,
): ResultadoAdmissao {
  const linhas = Conplus.montarAdmissao(f, empresa);
  const texto = Conplus.juntar(linhas);
  const conferencia = Conplus.validar(texto, op);
  const blocoDaLinha = ["A", "B"];
  if (Conplus.temDado("C", f.c)) blocoDaLinha.push("C");
  f.d.forEach((dep, i) => {
    if (Conplus.temDado("D", dep)) blocoDaLinha.push("D" + i);
  });
  const problemas = new Map<string, Map<number, string>>();
  for (const e of conferencia.erros) {
    const bloco = blocoDaLinha[e.linha - 1];
    if (!bloco || !e.coluna) continue;
    const m = problemas.get(bloco) ?? new Map<number, string>();
    if (!m.has(e.coluna)) m.set(e.coluna, e.msg);
    problemas.set(bloco, m);
  }
  return { linhas, texto, conferencia, igualAoModelo: Conplus.igualAoModelo(linhas), problemas, blocoDaLinha };
}

export const nomeDoArquivoAdmissao = (empresa: EmpresaArquivo, carimbo: string) =>
  `Admissao ${empresa.homologacao ? "homologacao" : empresa.codigo} ${carimbo}.txt`;

/** As tabelas de códigos que a admissão usa (para carregar antes de conferir). */
export const TABELAS_DA_ADMISSAO = [
  ...new Set(
    (["A", "B", "C", "D"] as const).flatMap((r) =>
      Conplus.colunas(r)
        .map((c) => c.tabela)
        .filter((t): t is Conplus.TabelaCodigosQuestor => t !== ""),
    ),
  ),
  "filiais",
  "cargos",
  "escalas",
  "municipios",
  "tipos_logradouro",
] as Conplus.TabelaCodigos[];
