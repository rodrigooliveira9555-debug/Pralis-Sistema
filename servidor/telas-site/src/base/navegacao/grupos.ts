// Os cadastros de grupos financeiros no menu.
import { site } from "./site.ts";

/** O menu (posição em sections) de cada cadastro de grupos. */
export const tiOrigem = {
  vendas: 0,
  "tipos-venda": 0,
  bandeiras: 0,
  operadoras: 0,
  computadores: 0,
  contas: 1,
  despesas: 2,
  mercadorias: 3,
  retiradas: 4,
};

/**
 * CNT - Grupos de Contas mora em /novo/grupos-contas (22/12/2026). As outras chaves (VND, DES, MER, RET…) são do motor dos grupos
 * (dp/react/telas-dp.js), que embrulha esta função.
 */
export function showTiGroup(chave: string) {
  if (chave === "contas") site().CicluzLancamentos.irPara("/novo/grupos-contas");
}
