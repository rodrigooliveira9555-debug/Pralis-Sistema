import { Conplus } from "@cicluz/shared";

// Peças sem tela da área ConPlus: empresas do arquivo, conferência com as tabelas importadas, download em Windows-1252,
// leitura de arquivo e o cadastro de pessoas deste aparelho (só leitura, até o DP bloco 01 levar o cadastro ao servidor).

export type Tabelas = Partial<Record<Conplus.TabelaCodigos, readonly Conplus.ItemCodigo[]>>;

export type EmpresaArquivo = Conplus.EmpresaDoArquivo & { nome: string; homologacao: boolean };

const digitos = (v: string) => v.replace(/\D/g, "");
export const formatarCnpj = (v: string) => {
  const d = digitos(v);
  return d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : v;
};

export const HOMOLOGACAO: EmpresaArquivo = {
  ...Conplus.EMPRESA_HOMOLOGACAO,
  nome: "Homologação da ConPlus (só dados fictícios)",
  homologacao: true,
};

/** A homologação (testes) e cada empresa da tabela Empresas da ConPlus, com o código no Questor. */
export function empresasDoArquivo(empresas: readonly Conplus.ItemCodigo[] = []): EmpresaArquivo[] {
  const reais = empresas
    .filter((x) => digitos(x.dados["CNPJ"] ?? "").length === 14 && x.codigo !== Conplus.CODIGO_EMPRESA_HOMOLOGACAO)
    .map((x) => ({
      cnpj: formatarCnpj(x.dados["CNPJ"] ?? ""),
      codigo: x.codigo,
      nome: x.descricao,
      homologacao: false,
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  return [HOMOLOGACAO, ...reais];
}

/** Confere um código com a tabela importada; tabela ainda não importada não bloqueia (null). */
export function conferirCom(tabelas: Tabelas, cnpj: string): Conplus.ConferirCodigo {
  const d = digitos(cnpj);
  return (tabela, codigo) => {
    const itens = tabelas[tabela];
    if (!itens?.length) return null;
    const daEmpresa = itens.filter((x) => !x.cnpj || x.cnpj === d);
    if (!daEmpresa.length) return null;
    return daEmpresa.some((x) => x.codigo === codigo);
  };
}

/** Agência existe para o banco (tabela Agências)? null = tabela não importada. */
export function agenciaCom(tabelas: Tabelas) {
  return (banco: string, agencia: string) => {
    const itens = tabelas.agencias;
    if (!itens?.length) return null;
    const n = (v: string) => v.replace(/^0+/, "");
    return itens.some(
      (x) => n(x.dados["CODIGOBANCO"] ?? "") === n(banco) && n(x.dados["NUMEROAGENCIA"] ?? "") === n(agencia),
    );
  };
}

/** As opções de um campo que tem tabela de códigos importada (para o seletor do formulário). */
export function opcoesDaTabela(tabelas: Tabelas, tabela: Conplus.TabelaCodigos | "", cnpj: string) {
  if (!tabela) return [];
  const d = digitos(cnpj);
  return (tabelas[tabela] ?? []).filter((x) => !x.cnpj || x.cnpj === d).map((x) => [x.codigo, x.descricao] as const);
}

export const carimbo = (agora = new Date()) =>
  `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")} ${String(agora.getHours()).padStart(2, "0")}h${String(agora.getMinutes()).padStart(2, "0")}`;

/** Baixa o texto em Windows-1252 (o que o Questor importa). Devolve o problema, se houver. */
export function baixarTxt(nome: string, texto: string): string {
  const fora = Conplus.foraDo1252(texto);
  if (fora.length) return "Tem caractere que não existe em Windows-1252: " + fora.join(" ");
  const bytes = Conplus.paraWindows1252(texto);
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "text/plain;charset=windows-1252" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "";
}

export type ArquivoLido = Conplus.TextoLido & { nome: string; bytes: number };

export async function lerArquivo(arquivo: File): Promise<ArquivoLido> {
  if (arquivo.size > Conplus.LIMITE_BYTES) throw new Error("Arquivo acima de 5 MB.");
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  return { ...Conplus.lerBytes(bytes), nome: arquivo.name, bytes: bytes.length };
}

/** A pessoa do Cadastro completo, como o site guarda neste aparelho (cicluz-pessoas-v1). */
export type PessoaAparelho = Conplus.PessoaDoCadastro & { id?: string; demo?: boolean };

export function pessoasDoAparelho(armazenamento: Pick<Storage, "getItem"> = localStorage): PessoaAparelho[] {
  try {
    const salvo = JSON.parse(armazenamento.getItem("cicluz-pessoas-v1") ?? "null") as { people?: unknown } | null;
    const lista = Array.isArray(salvo?.people) ? (salvo.people as PessoaAparelho[]) : [];
    return lista.filter((p) => p && typeof p === "object" && !p.demo);
  } catch {
    return [];
  }
}

export const cpfsDoAparelho = (pessoas: readonly PessoaAparelho[]) => pessoas.map((p) => p.cpf ?? "").filter(Boolean);
