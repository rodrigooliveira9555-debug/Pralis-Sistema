// Tópicos do Design System: cabeçalho de cima e barra de baixo.
import { modeloBarra, modeloCabecalho } from "../cabecalho-e-barra.ts";
import type { Topico } from "../tipos.ts";

export const cabecalho: Topico = {
  id: "cabecalho",
  titulo: "Cabeçalho e Barra de Baixo",
  resumo: "O cabeçalho de cima e a barra de baixo, com medidas e botões",
  quadros: [
    {
      titulo: "Cabeçalho de cima — modelo",
      texto: ["O cabeçalho em tamanho real, com cada parte numerada."],
      amostra: () => modeloCabecalho(),
    },
    {
      titulo: "Cabeçalho de cima — o que tem",
      texto: [
        'É a faixa colorida no alto da tela, na cor da origem, com a curva "para baixo" (duas curvas de 16 px, na cor da origem, logo abaixo dos cantos). Tem três coisas, nesta ordem.',
      ],
      itens: [
        ["Ícone", "À esquerda: o ícone do item que abriu a tela (ou a sigla)."],
        ["Título", 'O nome da tela, ou o que a janela faz ("Novo cliente", "Editar área").'],
        ["Subtítulo", "Embaixo do título: o caminho até a tela."],
      ],
    },
    {
      titulo: "Cabeçalho de cima — medidas",
      itens: [
        ["Altura", "58 px"],
        ["Respiro", "8 px em cima e embaixo, 14 px nas laterais"],
        ["Entre o ícone e o título", "10 px"],
        ["Ícone", "Caixa de 30 px, desenho de 21 px (sigla: letra de 11 px)"],
        ["Título", "16 px, linha de 20 px, peso 600"],
        ["Subtítulo", "11 px, linha de 14 px"],
        ["Cor do fundo", "A cor da origem"],
        ["Cor do texto e do ícone", "Branco"],
        [
          "Curva",
          "Duas curvas de 16 px na cor da origem logo abaixo do cabeçalho (em todas as abas; some com o cabeçalho oculto)",
        ],
        ["Fio de baixo", "Na cor do cabeçalho"],
      ],
      texto: ["Estas medidas são as mesmas em todas as telas e janelas do sistema."],
    },
    {
      titulo: "Cabeçalho de cima — regras",
      texto: [
        "Tela e janela têm o mesmo cabeçalho. Toda janela mostra, no subtítulo, o caminho da tela de onde foi aberta.",
        "O ícone nunca é maior que o das outras telas, nem fica colado no título.",
        "O cabeçalho de cima não tem botões: os atalhos ficam na barra de baixo. Ele pode ser recolhido pelo último botão da barra de baixo, para sobrar mais tela.",
      ],
    },
    {
      titulo: "Barra de baixo — modelo",
      texto: ["A barra em tamanho real, com cada botão numerado."],
      amostra: () => modeloBarra(),
    },
    {
      titulo: "Barra de baixo — o que é",
      texto: [
        "É um cartão de vidro (película clara e translúcida, com desfoque forte, fio de luz e sombra macia) que flutua sobre o conteúdo, no pé da tela, com os atalhos. Fica sempre no mesmo lugar, em telas e janelas, para o dedo achar sem procurar.",
        "Tem três partes: os atalhos de navegação à esquerda, o símbolo do sistema no meio e as ações da tela à direita.",
      ],
      itens: [
        ["Altura", "60 px"],
        ["Fundo", "Vidro: degradê branco translúcido (no escuro, cinza-azulado) com desfoque de 34 px"],
        ["Margem", "14 px dos lados e de baixo"],
        [
          "Botões",
          "Círculos de 32 px, transparentes, com fio fino cinza e ícone cinza; ao passar o mouse enchem na cor da origem",
        ],
        ["Logomarca do meio", "32 px, sozinha, sem círculo"],
        ["Conteúdo", "Passa por trás da barra; o fim da tela tem folga para o último item não ficar escondido"],
      ],
    },
    {
      titulo: "Barra de baixo — botões da esquerda",
      itens: [
        ["Menu inicial (casa)", "Volta para o menu principal."],
        ["Busca (lupa)", "Abre o campo de busca da tela."],
        ["Ordem", "Coloca a lista em ordem alfabética ou volta à ordem original."],
        ["Período (calendário)", 'Escolhe as datas "de … a …" quando a tela tem filtro por data.'],
        [
          "Novo (+)",
          'Cria um registro novo, o mesmo do botão "Novo…" da lista. Fica apagado na tela que não cria nada.',
        ],
      ],
    },
    {
      titulo: "Barra de baixo — meio e direita",
      itens: [
        ["Símbolo do sistema (meio)", "Mostra o menu rápido."],
        ["Voltar (seta)", "Volta para a tela anterior."],
        ["Fechar (✕)", "Fecha a tela ou a janela sem salvar."],
        ["Salvar (✓)", "Salva, quando a tela tem o que salvar."],
        ["Mais atalhos (…)", "Mostra os atalhos que não couberam."],
        ["Recolher (seta para cima)", "Esconde ou mostra o cabeçalho de cima."],
      ],
      texto: [
        "Voltar, Fechar e Salvar da barra de baixo fazem o mesmo que os botões por extenso da página; são o atalho para o polegar.",
      ],
    },
  ],
};
