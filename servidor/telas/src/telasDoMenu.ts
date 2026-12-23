// O endereço de cada tela nova no menu do site (o mesmo que o site antigo grava na tarefa da Agenda, "vinculoTela"), com o título e as
// ações que contam nas atividades (os rótulos de shared/agenda/acoes-de-tela.ts › ACOES_POR_TELA). P-97, entrega 8.3 (17/12/2026): com ele, as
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
  "unidades-medida": {
    endereco: "#/saidas-mercadorias/cadastros-geral/compras-unidades",
    titulo: "Unidades de Medida",
  },
  "tipos-patrimonio": {
    endereco: "#/saidas-retiradas/cadastros-geral/asset-tipos",
    titulo: "RET - Tipos de Patrimônio",
  },
  patrimonios: { endereco: "#/saidas-retiradas/cadastros-geral/asset", titulo: "RET - Patrimônios" },
  "catalogo-preco-base": {
    endereco: "#/saidas-mercadorias/cadastros-geral/compras-cadastro",
    titulo: "MER - Catálogo e Preço-Base",
    acoes: { "compras:preco-base": "Editar preço-base", "compras:vincular": "Ligar fornecedor a produto" },
  },
  "agenda-pedidos": {
    endereco: "#/saidas-mercadorias/lancamentos/compras-agendamento",
    titulo: "MER - Agenda de Pedidos",
    acoes: { "compras:agendar": "Lançar/criar agendamento de pedido" },
  },
  "pedido-compra": {
    endereco: "#/saidas-mercadorias/lancamentos/compras-solicitacao",
    titulo: "MER - Pedido de Compra",
    acoes: { "compras:enviar-pedido": "Lançar/criar pedido de compra" },
  },
  "pedidos-receber": {
    endereco: "#/saidas-mercadorias/lancamentos/compras-pedidos",
    titulo: "MER - Pedidos a Receber",
    acoes: { "compras:receber": "Conferir pedido recebido" },
  },
  "dados-servidor": { endereco: "#/configuracoes/usuarios/acessos-dados", titulo: "Dados no Servidor" },
  "minha-senha": { endereco: "#/configuracoes/senhas/acessos-senhas", titulo: "Minha Senha" },
  "senha-outra-pessoa": { endereco: "#/configuracoes/senhas/acessos-senha-outra", titulo: "Senha de Outra Pessoa" },
  "perfis-comportamentais": { endereco: "#/configuracoes/diversos/acessos-perfis", titulo: "Perfis Comportamentais" },
  "horarios-empresa": { endereco: "#/configuracoes/empresa/acessos-horarios", titulo: "Horários Empresa" },
  feriados: { endereco: "#/configuracoes/empresa/acessos-feriados", titulo: "Feriados" },
  "leitura-ia": { endereco: "#/configuracoes/diversos/acessos-ia-leitura", titulo: "Leitura por IA" },
  "catalogo-elementos": {
    endereco:
      "#/desenvolvimento-do-sistema/arquitetura-de-design-design-system/acessos-ds-grupo-componentes/acessos-ds-referencia",
    titulo: "Catálogo de Elementos HTML",
  },
  "contagem-estoque": {
    endereco: "#/saidas-mercadorias/estoques/compras-conferencias",
    titulo: "MER - Contagem de Estoque",
    acoes: {
      "compras:concluir-contagem": "Concluir contagem de estoque",
      "compras:aprovar-contagem": "Aprovar contagem de estoque",
      "compras:agendar-contagem": "Lançar/criar agendamento de contagem",
    },
  },
  "estoque-mercadorias": {
    endereco: "#/saidas-mercadorias/estoques/compras-estoque",
    titulo: "MER - Grupo Mercadorias",
  },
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
  // Transferências/Lançamentos. A rota "lancamentos" serve três cartões (DES, MER e RET) e por isso não entra aqui.
  "grupos-contas": { endereco: "#/transferencias-contas/cadastros-geral/ti-contas", titulo: "CNT - Grupos de Contas" },
  transferencias: {
    endereco: "#/transferencias-contas/lancamentos/vz-lan-cnt-transfere-ncias",
    titulo: "CNT - Transferências",
  },
  // Compras/Empresa (migração para React, 22/12/2026)
  "salario-minimo": { endereco: "#/configuracoes/diversos/acessos-salario-minimo", titulo: "Salário Mínimo Vigente" },
  cotacao: {
    endereco: "#/saidas-mercadorias/lancamentos/compras-cotacao",
    titulo: "MER - Cotação por Fornecedor",
    acoes: {
      "compras:aceitar-oferta": "Aceitar oferta de fornecedor",
      "compras:pedido-urgente": "Fazer pedido urgente",
      "compras:encerrar-cotacao": "Encerrar cotação",
    },
  },
  fornecedores: {
    endereco: "#/saidas-mercadorias/cadastros-geral/compras-fornecedores",
    titulo: "MER - Fornecedores",
  },
  "fornecedores-servico": {
    endereco: "#/saidas-despesas/cadastros-geral/compras-fornecedores-des",
    titulo: "DES - Fornecedores",
  },
  "dados-empresa": { endereco: "#/configuracoes/empresa/acessos-empresa", titulo: "Dados da Empresa" },
  "estrutura-empresa": {
    endereco: "#/configuracoes/empresa/acessos-empresa-estrutura",
    titulo: "Estrutura de Dados da Empresa",
  },
  // fim Compras/Empresa
};
/** O rótulo da ação de uma atividade (a ação geral de qualquer tela: "Salvar algo nesta tela"). */
export function rotuloDaAcao(tela: TelaDoMenu, acao: string): string {
  return acao === "tela:salvar" ? "Salvar algo nesta tela" : (tela.acoes?.[acao] ?? acao);
}
