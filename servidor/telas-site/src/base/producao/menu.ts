// Produção no menu do site. Era dist/producao/modulo.js; migração para TypeScript, 23/12/2026. Todas as telas são as novas (React, /novo/); a
// seta "Voltar" de lá volta para cá.
//  - Saídas · Mercadorias › Lançamentos Produção (a rotina), Relatórios (ver resultado) e Cadastros Geral Produção (o que precisa estar
//    cadastrado): lugar de cada tela pela lógica do Rodrigo (vídeo de 06/11/2026; a Agenda de Produção veio para cá em 23/11/2026).
//  - Saídas · Retiradas › Cadastros Geral › RET - Patrimônios e RET - Tipos de Patrimônio abrem por abrir().
import { site } from "./site.ts";

type Cartao = [id: string, titulo: string, detalhe: string, icone: string];
// Ícones próprios, acrescentados ao conjunto do Compras (dist/compras/ui.js).
const ICONES = {
  forno: '<path d="M3 4h18v16H3zM3 9h18M7 6.5h.01M10 6.5h.01M7 13h10v4H7z"/>',
  ficha: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7"/>',
  mapa: '<path d="M3 5h5v14H3zM10 5h5v9h-5zM17 5h4v6h-4zM10 17h5M17 14h4"/>',
  patrimonio: '<path d="M4 20V9l8-5 8 5v11M4 20h16M9 20v-6h6v6M8 11h.01M16 11h.01"/>',
  cifrao: '<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  relatorio: '<path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3M20 16V6"/>',
  entrega: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01M6 11l2 2 3-3"/>',
  nutricao:
    '<path d="M12 7c-2-2.5-6-2-7 1.5-1 3.5 1 8.5 4 10.5 1.2.7 2 .2 3-.3 1 .5 1.8 1 3 .3 3-2 5-7 4-10.5C18 5 14 4.5 12 7ZM12 7c0-2 1-3.5 3-4"/>',
};
const CARDS: Cartao[] = [
  ["agendamento", "MER - Agenda de Produção", "Produtos, janela de demanda e repetição", "agenda"],
  ["pedidos", "MER - Pedidos de Produção", "A loja pede; pedido extra pelo celular", "lista"],
  ["mapa", "MER - Mapa de Produção", "Por horário, processo, setor ou produto", "mapa"],
  ["abastecimento", "MER - Abastecimento", "Entrega na loja, conferência, sobra e descarte", "entrega"],
  [
    "estoque-horario-dia",
    "MER - Estoque de Horário do Dia",
    "A loja puxa pelo celular; no fim da janela, a sobra",
    "relogio",
  ],
  [
    "estoque-cascata",
    "MER - Estoque em Cascata",
    "Saldo por nível (congelado → resfriado), transferência e contagem",
    "estoque",
  ],
];
const RELATORIOS: Cartao[] = [
  ["relatorios", "MER - Produção", "Mais produzidos, mais vendidos, sobra e descarte", "relatorio"],
];
// A porta de entrada do fabricado é MER - Produtos › Novo produto › Fabricação própria (P-76, 04/12/2026); aqui fica só o que a Ficha não tem.
const CADASTROS: Cartao[] = [
  ["produtos", "MER - Produção do Produto", "Cozinha, local do estoque, conferência e por unidade", "forno"],
  [
    "estoques-horario",
    "MER - Estoques de Horário",
    "Janela, pedido automático ou manual e o que fazer com a sobra",
    "relogio",
  ],
  ["fichas", "MER - Ficha Técnica de Produtos", "Estrutura, etapas, equipamentos, tempos e rendimento", "ficha"],
  ["custos", "MER - Parâmetros de Custo", "Horas por mês, encargos, preço do kWh e do gás", "cifrao"],
  ["locais", "MER - Locais de Produção", "Cozinhas, unidades que atendem e regra por vínculo", "predio"],
  [
    "ingredientes",
    "MER - Ingredientes Ficha Técnica / Tabela TACO",
    "Ingredientes ligados à tabela de nutrição pelo código",
    "nutricao",
  ],
];

/** Qual tela nova cada cartão (ou atalho) abre. */
const TELAS: Record<string, string> = {
  "ficha-produto": "/novo/produtos?mostrar=fabricados",
  produtos: "/novo/producao-produto",
  "estoques-horario": "/novo/estoques-horario",
  "estoque-horario-dia": "/novo/estoque-horario-dia",
  "estoque-cascata": "/novo/estoque-cascata",
  agendamento: "/novo/agenda-producao",
  pedidos: "/novo/pedidos-producao",
  abastecimento: "/novo/abastecimento",
  relatorios: "/novo/relatorio-producao",
  mapa: "/novo/mapa-producao",
  custos: "/novo/parametros-custo",
  locais: "/novo/locais-producao",
  ingredientes: "/novo/ingredientes",
  fichas: "/novo/fichas",
  "tipos-patrimonio": "/novo/tipos-patrimonio",
  patrimonio: "/novo/patrimonios",
};

const cartoes = (lista: Cartao[]) => () => lista.map(([id, titulo, detalhe]) => [titulo, detalhe, "producao:" + id]);

export function criarMenuDaProducao() {
  const ui = site().CicluzComprasUI!;
  Object.assign(ui.ICONES, ICONES);
  return {
    cards: cartoes(CARDS),
    relatorioCards: cartoes(RELATORIOS),
    cadastroCards: cartoes(CADASTROS),
    icone(target: string) {
      const nome = target.replace(/^producao:/, "");
      const item = [...CARDS, ...RELATORIOS, ...CADASTROS].find((c) => c[0] === nome);
      return ui.svg(ui.ICONES[item ? item[3] : "forno"]);
    },
    abrir(nome: string) {
      const caminho = TELAS[nome];
      if (caminho) ui.abrirTelaNova(caminho);
      else console.warn("Produção: tela não encontrada", nome);
    },
  };
}
