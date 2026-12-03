import type { ItemCodigo, TabelaCodigos } from "./codigos.ts";

// O que a API da área ConPlus devolve (/api/conplus/*). Tudo pede o administrador ou a permissão conplus_operar.

/** Uma tabela de códigos importada, por empresa (cnpj '' = vale para todas). */
export type ResumoTabelaCodigos = {
  tabela: TabelaCodigos;
  cnpj: string;
  total: number;
  importadoEm: string;
  importadoPor: string;
};
export type CodigosResposta = { tabelas: ResumoTabelaCodigos[] };
export type ItensCodigosResposta = { tabela: TabelaCodigos; itens: ItemCodigo[] };
