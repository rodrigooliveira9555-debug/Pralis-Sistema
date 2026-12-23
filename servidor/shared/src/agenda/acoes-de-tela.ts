// Ações que contam nas atividades da Agenda (P-53/P-58), por tela do menu: o fim do endereço da tela → o que a pessoa faz nela. As mesmas de
// dist/agenda/rotina.js › ACOES_POR_TELA (o teste agenda-exibicao.test.ts compara as duas enquanto o site antigo existir). Os ids não mudam:
// estão gravados nas atividades. grupo: a tela sabe o grupo do que foi feito (Produtos).
export type AcaoDeTela = { id: string; rotulo: string; grupo?: boolean };

export const ACAO_GERAL = "tela:salvar";
export const ACOES_POR_TELA: Record<string, AcaoDeTela[]> = {
  "compras-produtos": [
    { id: "produtos:cadastrar", rotulo: "Cadastrar produto", grupo: true },
    { id: "produtos:alterar", rotulo: "Editar produto", grupo: true },
    { id: "produtos:excluir", rotulo: "Inativar produto", grupo: true },
    { id: "produtos:ativar", rotulo: "Ativar produto", grupo: true }
  ],
  "compras-agendamento": [{ id: "compras:agendar", rotulo: "Lançar/criar agendamento de pedido" }],
  "compras-solicitacao": [{ id: "compras:enviar-pedido", rotulo: "Lançar/criar pedido de compra" }],
  "compras-cotacao": [
    { id: "compras:aceitar-oferta", rotulo: "Aceitar oferta de fornecedor" },
    { id: "compras:pedido-urgente", rotulo: "Fazer pedido urgente" },
    { id: "compras:encerrar-cotacao", rotulo: "Encerrar cotação" }
  ],
  "compras-pedidos": [{ id: "compras:receber", rotulo: "Conferir pedido recebido" }],
  "compras-conferencias": [
    { id: "compras:concluir-contagem", rotulo: "Concluir contagem de estoque" },
    { id: "compras:aprovar-contagem", rotulo: "Aprovar contagem de estoque" },
    { id: "compras:agendar-contagem", rotulo: "Lançar/criar agendamento de contagem" }
  ],
  "compras-cadastro": [
    { id: "compras:preco-base", rotulo: "Editar preço-base" },
    { id: "compras:vincular", rotulo: "Ligar fornecedor a produto" }
  ],
  "producao-agendamento": [{ id: "producao:agendar", rotulo: "Lançar/criar agendamento de produção" }],
  "producao-pedidos": [
    { id: "producao:enviar-pedido", rotulo: "Lançar/criar pedido de produção" },
    { id: "producao:pedido-extra", rotulo: "Lançar/criar pedido extra" },
    { id: "producao:aprovar-reposicao", rotulo: "Aprovar reposição" }
  ],
  "producao-mapa": [{ id: "producao:concluir-etapa", rotulo: "Concluir etapa da produção" }],
  "producao-abastecimento": [
    { id: "producao:abastecer", rotulo: "Abastecer a loja" },
    { id: "producao:conferir-loja", rotulo: "Conferir a chegada na loja" }
  ],
  "producao-fichas": [{ id: "producao:salvar-ficha", rotulo: "Editar ficha técnica" }],
  "producao-produtos": [{ id: "producao:configurar-produto", rotulo: "Editar produto da produção" }],
  "producao-custos": [{ id: "producao:parametros", rotulo: "Editar parâmetros de custo" }],
  "producao-locais": [
    { id: "producao:salvar-local", rotulo: "Cadastrar ou editar local de produção" },
    { id: "producao:regras-vinculo", rotulo: "Editar regra por vínculo" },
    { id: "producao:equipe", rotulo: "Editar a equipe da produção" }
  ]
};

const ehTelaDoMenu = (endereco: string) => /^#\/(?!agenda\/)[a-z0-9-]+\/./.test(endereco);
/** O que conta na tela: as ações dela e, em qualquer tela do menu, "Salvar algo nesta tela". */
export const acoesDaTela = (endereco: string): AcaoDeTela[] =>
  ehTelaDoMenu(endereco)
    ? [...(ACOES_POR_TELA[endereco.split("/").pop() ?? ""] ?? []), { id: ACAO_GERAL, rotulo: "Salvar algo nesta tela" }]
    : [];
const todas = () => Object.values(ACOES_POR_TELA).flat();
export const acaoTemGrupo = (acao: string) => todas().some((x) => x.id === acao && x.grupo);
export const rotuloDaAcaoDeTela = (acao: string) =>
  acao === ACAO_GERAL ? "Salvar algo nesta tela" : (todas().find((x) => x.id === acao)?.rotulo ?? acao);

/** Telas em que o ícone de agendar começa desligado: os formulários de lançamento. O administrador muda nas Configurações da Agenda. */
const DESLIGADAS_PADRAO = new Set([
  "#/transferencias-contas/lancamentos/vz-lan-cnt-transfere-ncias",
  "#/saidas-despesas/lancamentos/vz-lan-des-despesas",
  "#/saidas-mercadorias/lancamentos/vz-lan-mer-mercadorias",
  "#/saidas-retiradas/lancamentos/vz-lan-ret-retiradas"
]);
export const iconeLigado = (endereco: string, excecoes: Record<string, boolean>) =>
  excecoes[endereco] ?? (!DESLIGADAS_PADRAO.has(endereco) && !endereco.startsWith("#/entradas-vendas/lancamentos/caixa-vendas-"));
