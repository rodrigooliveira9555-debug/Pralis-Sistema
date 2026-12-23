// Compras — entrada do módulo no menu do site. Era dist/compras/modulo.js; migração para TypeScript, 23/12/2026.
// Lugar no menu (vídeo do Rodrigo, 06/11/2026; revisto pelo Zé em 23/11/2026): Saídas · Mercadorias → Lançamentos recebe o agendamento e os
// cards de rotina (agenda → pede → cota → recebe); Cadastros Geral recebe MER - Fornecedores, MER - Produtos, Unidades de Medida e MER -
// Catálogo e Preço-Base; Estoques recebe MER - Grupo Mercadorias e MER - Contagem de Estoque. Publica window.CicluzCompras.
import { site } from "./site.ts";
import { UI as U } from "../ui/index.ts";

type Card = [id: string, titulo: string, descricao: string, icone: string];
const CARDS: Card[] = [
  ["agendamento", "MER - Agenda de Pedidos", "Pedidos de compra que se repetem", "agenda"],
  ["solicitacao", "MER - Pedido de Compra", "Fazer o pedido e enviar aos fornecedores", "lista"],
  ["cotacao", "MER - Cotação por Fornecedor", "Produtos em cotação e decisões", "cotacao"],
  ["pedidos", "MER - Pedidos a Receber", "O que foi comprado e o recebimento", "caminhao"],
];
const ESTOQUES: Card[] = [
  ["estoque", "MER - Grupo Mercadorias", "", "estoque"],
  ["conferencias", "MER - Contagem de Estoque", "Contagem cega, recontagem e aprovação", "conferencia"],
];
const CADASTROS: Card[] = [
  ["fornecedores", "MER - Fornecedores", "Quem vende para a loja", "fornecedor"],
  ["produtos", "MER - Produtos", "Cadastro, como se compra e estoque mínimo", "produto"],
  ["unidades", "Unidades de Medida", "Siglas de embalagem, medida de compra e conversões", "lista"],
  ["cadastro", "MER - Catálogo e Preço-Base", "Quem vende o quê, histórico de compras e preço-base", "cadastro"],
];
/** As telas novas (React, /novo/…). "fornecedores-des" é o mesmo cadastro, na cor de onde foi aberto (22/12/2026). */
const TELAS_NOVAS: Record<string, string> = {
  fornecedores: "/novo/fornecedores",
  "fornecedores-des": "/novo/fornecedores-servico",
  produtos: "/novo/produtos",
  unidades: "/novo/unidades-medida",
  cadastro: "/novo/catalogo-preco-base",
  conferencias: "/novo/contagem-estoque",
  estoque: "/novo/estoque-mercadorias",
  agendamento: "/novo/agenda-pedidos",
  solicitacao: "/novo/pedido-compra",
  cotacao: "/novo/cotacao",
  pedidos: "/novo/pedidos-receber",
};
/** As telas que abrem dentro do site: VND - Clientes, VND - Horário de Funcionamento e o Organograma Multifuncional (Saídas · Despesas › Cadastros Geral Colaboradores). */
const TELAS_DO_SITE: Record<string, string> = {
  "clientes-vnd": "CicluzComprasClientes",
  "horario-funcionamento": "CicluzHorarioFuncionamento",
  "organograma-multifuncional": "CicluzOrganogramaMultifuncional",
};

function icone(alvo: string) {
  const nome = alvo.replace(/^compras:/, "");
  const item = [...CARDS, ...CADASTROS, ...ESTOQUES].find((c) => c[0] === nome);
  return U.svg(U.ICONES[item ? item[3] : "compras"]);
}
function abrir(nome: string): unknown {
  const nova = TELAS_NOVAS[nome];
  if (nova) return U.abrirTelaNova(nova);
  const global = TELAS_DO_SITE[nome];
  if (global) return (site()[global] as { abrir(): unknown }).abrir();
  console.warn("Compras: tela não encontrada", nome);
  return undefined;
}
const cartoes = (lista: Card[]) => () => lista.map(([id, titulo, descricao]) => [titulo, descricao, "compras:" + id]);

export function ligarModulo() {
  site()["CicluzCompras"] = {
    cards: cartoes(CARDS),
    estoqueCards: cartoes(ESTOQUES),
    cadastroCards: cartoes(CADASTROS),
    icone,
    abrir,
  };
}
