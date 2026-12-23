// Os menus e os submenus de cada um, com a cor, o nome curto e o caminho mostrado no topo das telas.
import { site } from "./site.ts";

/** [nome do menu, submenus]. A posição na lista é usada por número em vários lugares: menu novo entra no fim. */
export const sections: [nome: string, submenus: string[]][] = [
  ["Entradas · Vendas / Faturamento", ["Lançamentos", "Relatórios", "Cadastros Geral", "Pastas Documentos", "API"]],
  ["Transferências · Contas / Locais", ["Lançamentos", "Relatórios", "Cadastros Geral", "Pastas Documentos", "API"]],
  [
    "Saídas · Despesas / Custos",
    ["Lançamentos", "Relatórios", "Cadastros Geral", "Estoque", "Pastas Documentos", "API"],
  ],
  [
    "Saídas · Mercadorias / CMV",
    [
      "Lançamentos",
      "Lançamentos Produção",
      "Relatórios",
      "Cadastros Geral",
      "Cadastros Geral Produção",
      "Estoques",
      "Pastas Documentos",
      "API",
    ],
  ],
  [
    "Saídas · Retiradas / Investimentos",
    ["Lançamentos", "Relatórios", "Cadastros Geral", "Estoque", "Pastas Documentos", "API"],
  ],
  ["Resultados · Relatórios", ["Lançamentos", "Relatórios", "API"]],
  ["Configurações", ["Empresa", "Permissões", "Usuários", "Senhas", "Diversos"]],
  [
    "Desenvolvimento do Sistema",
    [
      "Equipe de Desenvolvedores",
      "Arquitetura de Software / Stack Tecnológica",
      "Arquitetura de Design / Design System",
    ],
  ],
  [
    "Gestão de Pessoas",
    [
      "Cadastros",
      "Colaboradores",
      "Lançamentos",
      "Ponto Eletrônico",
      "Processos",
      "Avaliações",
      "Pastas e Documentações",
      "Relatórios",
    ],
  ],
];
// Gestão de Pessoas (21/12/2026): saiu de Saídas · Despesas. Fica no fim da lista porque Configurações (6) e Desenvolvimento (7) são citados
// pelo número; no menu lateral ela é a última do quadro Gestão.
export const MENU_PESSOAS = 8;

export const menuColor = [
  "#eab308",
  "#f97316",
  "#ef4444",
  "#22c55e",
  "#2563eb",
  "#7c3aed",
  "#7c3aed",
  "#7c3aed",
  "#ef4444",
];
const menuShort: string[] = [
  "Entradas",
  "Transferências",
  "Saídas · Despesas",
  "Saídas · Mercadorias",
  "Saídas · Retiradas",
  "Resultados",
];
menuShort[MENU_PESSOAS] = "Gestão de Pessoas";

/** O caminho mostrado no topo: menu / submenu / tela. */
export const menuCrumb = (i: number, h: string, t?: string) => menuShort[i] + " / " + h + (t ? " / " + t : "");

const NOMES_MOSTRADOS: Record<string, string> = {
  Lançamentos: "Criar / Lançar",
  "Lançamentos Produção": "Criar / Lançar Produção",
  "Arquitetura de Design": "Arq. Design",
  "Arquitetura de Software": "Arq. Software",
};
/** Só o nome mostrado muda; a chave do submenu (endereço, ícone, permissão) continua a de sections. */
export const rotuloMenu = (x: unknown) =>
  String(x ?? "")
    .split(" / ")
    .map((p) => NOMES_MOSTRADOS[p.trim()] || p)
    .join(" / ");

/** Devolve a ação de voltar para os cartões de um submenu. */
export const menuBack = (i: number, h: string) => () => site().openSection(sections[i]![0], h, "tree", menuColor[i]);
