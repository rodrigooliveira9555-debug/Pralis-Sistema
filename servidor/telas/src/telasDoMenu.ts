// O endereço de cada tela nova no menu do site (o mesmo que o site antigo grava na tarefa da Agenda, "vinculoTela"), com o título e as
// ações que contam nas atividades (os rótulos de dist/agenda/rotina.js › ACOES_POR_TELA). P-97, entrega 8.3 (17/12/2026): com ele, as
// telas novas mostram o aviso "Hoje nesta tela" e o ícone de agendar, como as antigas. Rota sem endereço: sem aviso e sem ícone.

export type TelaDoMenu = { endereco: string; titulo: string; acoes?: Record<string, string> };

const MER_CAD = "#/saidas-mercadorias/cadastros-geral-producao/";
const MER_LAN = "#/saidas-mercadorias/lancamentos-producao/";
const DEV = "#/desenvolvimento-do-sistema/";

export const TELAS_DO_MENU: Record<string, TelaDoMenu> = {
  produtos: {
    endereco: "#/saidas-mercadorias/cadastros-geral/compras-produtos",
    titulo: "MER - Produtos",
    acoes: {
      "produtos:cadastrar": "Cadastrar produto",
      "produtos:alterar": "Editar produto",
      "produtos:excluir": "Inativar produto",
      "produtos:ativar": "Ativar produto",
    },
  },
  fichas: {
    endereco: MER_CAD + "producao-fichas",
    titulo: "MER - Ficha Técnica de Produtos",
    acoes: { "producao:salvar-ficha": "Editar ficha técnica" },
  },
  "producao-produto": {
    endereco: MER_CAD + "producao-produtos",
    titulo: "MER - Produção do Produto",
    acoes: { "producao:configurar-produto": "Editar produto da produção" },
  },
  "estoques-horario": { endereco: MER_CAD + "producao-estoques-horario", titulo: "MER - Estoques de Horário" },
  "parametros-custo": {
    endereco: MER_CAD + "producao-custos",
    titulo: "MER - Parâmetros de Custo",
    acoes: { "producao:parametros": "Editar parâmetros de custo" },
  },
  "locais-producao": {
    endereco: MER_CAD + "producao-locais",
    titulo: "MER - Locais de Produção",
    acoes: {
      "producao:salvar-local": "Cadastrar ou editar local de produção",
      "producao:regras-vinculo": "Editar regra por vínculo",
      "producao:equipe": "Editar a equipe da produção",
    },
  },
  ingredientes: {
    endereco: MER_CAD + "producao-ingredientes",
    titulo: "MER - Ingredientes Ficha Técnica / Tabela TACO",
  },
  "agenda-producao": {
    endereco: MER_LAN + "producao-agendamento",
    titulo: "MER - Agenda de Produção",
    acoes: { "producao:agendar": "Lançar/criar agendamento de produção" },
  },
  "pedidos-producao": {
    endereco: MER_LAN + "producao-pedidos",
    titulo: "MER - Pedidos de Produção",
    acoes: {
      "producao:enviar-pedido": "Lançar/criar pedido de produção",
      "producao:pedido-extra": "Lançar/criar pedido extra",
      "producao:aprovar-reposicao": "Aprovar reposição",
    },
  },
  "mapa-producao": {
    endereco: MER_LAN + "producao-mapa",
    titulo: "MER - Mapa de Produção",
    acoes: { "producao:concluir-etapa": "Concluir etapa da produção" },
  },
  abastecimento: {
    endereco: MER_LAN + "producao-abastecimento",
    titulo: "MER - Abastecimento",
    acoes: { "producao:abastecer": "Abastecer a loja", "producao:conferir-loja": "Conferir a chegada na loja" },
  },
  "estoque-horario-dia": {
    endereco: MER_LAN + "producao-estoque-horario-dia",
    titulo: "MER - Estoque de Horário do Dia",
  },
  "estoque-cascata": { endereco: MER_LAN + "producao-estoque-cascata", titulo: "MER - Estoque em Cascata" },
  "relatorio-producao": { endereco: "#/saidas-mercadorias/relatorios/producao-relatorios", titulo: "MER - Produção" },
  "tipos-patrimonio": {
    endereco: "#/saidas-retiradas/cadastros-geral/asset-tipos",
    titulo: "RET - Tipos de Patrimônio",
  },
  patrimonios: { endereco: "#/saidas-retiradas/cadastros-geral/asset", titulo: "RET - Patrimônios" },
  // Desenvolvimento do Sistema: o Quadro de Tarefas e o Processo de Desenvolvimento (protótipo, frente 2, entrega 25) e os dois
  // documentos de leitura (entrega 24).
  "quadro-tarefas": { endereco: DEV + "equipe-de-desenvolvedores/desenvolvimento-quadro", titulo: "Quadro de Tarefas" },
  "processo-desenvolvimento": {
    endereco: DEV + "equipe-de-desenvolvedores/desenvolvimento-processo",
    titulo: "Processo de Desenvolvimento",
  },
  "arquitetura-software": {
    endereco: DEV + "arquitetura-de-software-stack-tecnologica/desenvolvimento-arquiteturasoftware",
    titulo: "Padrão Técnico de Arquitetura de Software",
  },
  "padrao-cadastro-cliente": {
    endereco: DEV + "arquitetura-de-design-design-system/acessos-ds-grupo-componentes/desenvolvimento-designsystem",
    titulo: "Padrão do Cadastro de Cliente",
  },
};

/** O rótulo da ação de uma atividade (a ação geral de qualquer tela: "Salvar algo nesta tela"). */
export function rotuloDaAcao(tela: TelaDoMenu, acao: string): string {
  return acao === "tela:salvar" ? "Salvar algo nesta tela" : (tela.acoes?.[acao] ?? acao);
}
