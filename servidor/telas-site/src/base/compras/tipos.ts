import type { DocumentoParaMigrar, FornecedorGuardado } from "./migracoes.ts";

/** Um produto como as telas do site leem; os campos que ninguém daqui lê passam como vieram. */
export type Produto = {
  id: string;
  codigoInterno?: string | null;
  codigoBarras?: string | null;
  nomeCatalogo?: string | null;
  descricao?: string;
  marca?: string;
  tipo?: string;
  status?: string;
  liberadoCompra?: boolean;
  grupoId?: string | null;
  subgrupoId?: string | null;
  localId?: string | null;
  lugarIds?: string[];
  unidade?: string;
  custo?: number | null;
  margem?: number | null;
  precoVenda?: number | null;
  auto?: boolean;
  qtdEmbalagem?: number | null;
  saldo?: number;
  vendas3m?: number;
  compras3m?: number;
  lucro3m?: number;
  areaEstoque?: string;
  setorEstoque?: string;
  setorVenda1?: string;
  setorVenda2?: string;
  localVenda1?: string;
  localVenda2?: string;
  [campo: string]: unknown;
};
export type PrecoBase = {
  id: string;
  produtoId: string;
  valor: number;
  origem: string;
  desde: string;
  ate: string | null;
};
/** O documento do Compras (cicluz-compras-v1): as listas de sempre e o que mais estiver gravado, intacto. */
export type DocumentoCompras = DocumentoParaMigrar & {
  versao: number;
  fornecedores: FornecedorGuardado[];
  produtos: Produto[];
  precosBase: PrecoBase[];
  unidades: { sigla: string; ativa?: boolean }[];
  codigoInternoApp?: number;
  [colecao: string]: unknown;
};
