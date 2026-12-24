// Tópicos do Design System: quadros, listas, menu e cartões.
import { pecaTransferencia } from "../pecas.ts";
import { entrada } from "../site.ts";
import type { Topico } from "../tipos.ts";

export const quadros: Topico = {
  id: "quadros",
  titulo: "Quadros e Molduras",
  resumo: "Tudo dentro de quadro, com o título na borda",
  quadros: [
    {
      titulo: "A regra",
      texto: [
        "Nada fica solto na tela: todo campo, pergunta ou lista fica dentro de um quadro com borda fina e cantos arredondados.",
        'O nome do quadro (o título do grupo) fica ACIMA do quadro, em letra pequena cinza ("Dados da empresa", "Endereço").',
        "Cada assunto tem o seu quadro. Um cadastro com vários assuntos tem vários quadros, cada um com o título em cima.",
      ],
      itens: [
        ["Borda", "Fina, cinza claro"],
        [
          "Cantos",
          "Arredondados, 33 px (escada de 25 %: ícone 9, cartão 21, quadro 33); quadro de dentro a 12, canto 21",
        ],
        ["Faixa", "5 px na cor do cabeçalho, do lado esquerdo do quadro inteiro, acompanhando a curva"],
        ["Respiro interno", "12 px; o conteúdo começa a 17 da borda (faixa 5 + 12)"],
        [
          "Título do grupo",
          "14 px negrito, cinza, a 12 do bloco de cima e a 6 do quadro, começando no fim da curva (33)",
        ],
        ["Fundo do quadro", "Branco; cada linha tem 60 px, separadas por fio cinza"],
      ],
    },
    {
      titulo: "Cadastro em etapas",
      texto: [
        "Cadastro grande é dividido em etapas, com a barra de evolução no alto: uma bolinha numerada por etapa e o nome embaixo.",
        'A última etapa é sempre a "Revisão dos dados": um bloco por etapa, só para leitura, com o botão "Editar" em cada bloco e o "Salvar" no fim.',
        "Cadastro novo começa na primeira etapa. Cadastro já gravado abre na Revisão.",
        'Uma pergunta pode mudar as etapas: com "Terá contrato?" em Não, a etapa Contrato some.',
      ],
    },
    {
      titulo: "Exemplo",
      amostra: () =>
        pecaTransferencia((P) =>
          P.secao(
            "Dados do exemplo",
            P.quadro(
              P.linhaDe("Nome", entrada("text", "", { placeholder: "Ex.: Nome…" })),
              P.linhaDe("Telefone", entrada("text", "", { placeholder: "(00) 00000-0000", inputMode: "numeric" })),
            ),
          ),
        ),
    },
  ],
};

export const listas: Topico = {
  id: "listas",
  titulo: "Listas",
  resumo: "O formato das telas de lista e o que cada toque faz",
  quadros: [
    {
      titulo: "Lista de escolha (onde se marca um item)",
      texto: [
        "Quando a lista serve para marcar itens — grupos e produtos no contrato, áreas e setores, peças de uniforme — ela tem o mesmo desenho da lista de origem, só que proporcionalmente menor, e ganha a caixa de marcar à esquerda do ícone.",
        "Medidas da lista de escolha: linha de 44 px (a lista de origem tem 52), subnível de 36 px (origem 40), ícone de 26 px (origem 30), caixa de marcar de 20 px, nome em 13 px (origem 14) e detalhe em 10 px (origem 11).",
        "A caixa marcada fica preenchida na cor do item. Tocar na linha também marca, quando a linha não abre subníveis.",
        "As medidas ficam num lugar só (variáveis --escolha-*). Lista de escolha nova usa essas medidas; não se inventa outro tamanho.",
        "Quando a lista tem níveis: marcar um nível marca tudo o que está abaixo dele e nada acima. Marcar um nível de baixo fica só nele. Desmarcar um nível desmarca o que está abaixo e os níveis acima.",
        "No topo do quadro fica uma barra parada, com a contagem de selecionados e UM botão redondo de expandir / recolher tudo, na cor do cabeçalho da janela, com a seta para cima e para baixo. A lista rola só para cima e para baixo, sem rolagem para o lado.",
        "A janela de escolha tem Cancelar e Salvar por extenso, à direita, como toda janela.",
        "Onde vale hoje: árvore do Objeto do contrato e dos grupos de despesa das atividades (fornecedor e cliente); árvore de Áreas e setores (Horário / Escala, Ficha de Cargos e cadastro do colaborador); peças no Lançamento de Uniforme.",
      ],
    },
    {
      titulo: "Formato",
      texto: [
        "Toda tela de cadastro abre numa lista: o quadro com o botão de criar, o botão Enviar (quando existe) e, na ponta direita, o total e a bolinha que recolhe ou mostra as colunas.",
        "Cada linha tem o ícone, o nome em destaque e as demais colunas em letra menor. As colunas podem ser recolhidas uma a uma pela setinha ao lado do título.",
        "A busca fica na barra de baixo.",
      ],
      itens: [
        ["Altura da linha", "52 px"],
        ["Ícone da linha", "Quadrado de 30 px"],
        ["Nome", "14 px, peso 500"],
        ["Outras colunas", "11 px, peso 400"],
        ["Título das colunas", "11 px, peso 600, em maiúsculas"],
        ["Situação", 'À direita: "Ativo" ou "Inativo"'],
      ],
    },
    {
      titulo: "Toques",
      itens: [
        ["Um toque na linha", "Mostra os dados, sem editar."],
        ["Dois toques na linha", "Abre o cadastro para editar."],
        ["Seta à direita", "Mostra os botões Editar e Excluir (ou Desativar)."],
      ],
    },
    {
      titulo: "Tela enxuta",
      texto: [
        "A tela de lista tem uma nota de uma linha no alto, e não um aviso longo.",
        "Filtro em lista de escolha no alto da tela não é usado: as colunas e a busca fazem esse papel.",
        "Lista vazia mostra uma frase dizendo que não há nada e como começar.",
      ],
    },
  ],
};

export const menu: Topico = {
  id: "menu",
  titulo: "Menu e Cartões",
  resumo: "O menu principal, o submenu e os cartões de cada setor",
  quadros: [
    {
      titulo: "Os três níveis",
      itens: [
        [
          "Menu principal",
          "As origens: Entradas, Transferências, Saídas (Despesas, Mercadorias, Retiradas), Resultados e Configurações. Cada uma com a sua cor e o seu ícone.",
        ],
        [
          "Submenu",
          "Abre embaixo da origem: Lançamentos, Relatórios, Cadastros Geral, Estoque, Pastas Documentos. Cada item com o seu ícone, na cor da origem.",
        ],
        ["Cartões", "A tela do item do submenu: um cartão por cadastro, com ícone, nome e a setinha."],
      ],
    },
    {
      titulo: "Medidas",
      itens: [
        ["Ícone do menu principal", "Quadrado colorido de 36 px, canto 9 (25 %)"],
        ["Ícone do submenu", "16 px"],
        ["Altura do cartão", "51 px"],
        ["Ícone do cartão", "Círculo de 30 px"],
        ["Nome do cartão", "14 px"],
      ],
    },
    {
      titulo: "Regras de uso",
      texto: [
        'O nome do cartão começa pela sigla da origem ("DES - Cargos C/Salários", "VND - Clientes").',
        "O cartão pode ser arrastado pela alça da esquerda para mudar a ordem.",
        "Ao tocar num item do submenu ou num cartão, o cabeçalho da tela aberta mostra o ícone desse item.",
      ],
    },
  ],
};
