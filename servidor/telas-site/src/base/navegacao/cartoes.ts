// Os cartões de cada tela do menu, num lugar só: o menu abre com eles e o Acesso por Tela (Configurações › Permissões) lista as mesmas telas.
// Módulo novo no menu entra nas duas.
import { menuTree } from "./arvore.ts";
import { site, type Cartao } from "./site.ts";

/** Os cartões que os módulos publicam, na ordem em que aparecem depois dos fixos de menuTree. */
const DOS_MODULOS: [menu: number, secao: string, cartoes: () => Cartao[]][] = [
  [3, "Cadastros Geral", () => site().CicluzCompras.cadastroCards()],
  [3, "Estoques", () => site().CicluzCompras.estoqueCards()],
  [3, "Lançamentos", () => site().CicluzCompras.cards()],
  [3, "Lançamentos Produção", () => site().CicluzProducao.cards()],
  [3, "Relatórios", () => site().CicluzProducao.relatorioCards()],
  [3, "Cadastros Geral Produção", () => site().CicluzProducao.cadastroCards()],
  [0, "Lançamentos", () => site().CicluzCaixa.cardsDeVendas()],
  [0, "Relatórios", () => site().CicluzCaixa.cards("relatorios")],
  [0, "API", () => site().CicluzVendasPdv.cards()],
  [0, "API", () => site().CicluzCartaoApi.cards()],
  [0, "API", () => site().CicluzComandasCreare.cards()],
  [1, "API", () => site().CicluzExtratoTnp.cards()],
  [2, "API", () => site().CicluzConplus.cards()],
];

/** A subgrade antiga "Grupos", com os nove cadastros financeiros. */
const DOS_GRUPOS: Cartao[] = [
  ["DES - Grupos de Despesas", "", "ti-despesas"],
  ["MER - Grupos de Mercadorias", "", "ti-mercadorias"],
  ["RET - Grupos de Retiradas", "", "ti-retiradas"],
  ["VND - Grupos de Vendas", "", "ti-vendas"],
  ["VND - Tipos de Venda", "", "ti-tipos-venda"],
  ["VND - Tipos de Bandeiras Cartões", "", "ti-bandeiras"],
  ["VND - Tipos de Operadoras Cartões", "", "ti-operadoras"],
  ["VND - Computadores", "", "ti-computadores"],
  ["CNT - Grupos de Contas", "", "ti-contas"],
];

export function menuCardsOf(indice: number, secao: string, tipo: string): Cartao[] {
  if (tipo === "ti-groups") return [...DOS_GRUPOS];
  if (tipo !== "tree") return [];
  return [
    ...(menuTree[indice]?.[secao] || []),
    ...DOS_MODULOS.filter(([menu, sec]) => menu === indice && sec === secao).flatMap(([, , cartoes]) => cartoes()),
    ...(indice === 6 || indice === 7 ? site().CicluzAcessos.cards(secao) : []),
    ...(indice === 7 ? site().CicluzDesenvolvimento?.cards(secao) || [] : []),
  ];
}
