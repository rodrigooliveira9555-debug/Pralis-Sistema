// Tópicos do Design System: formulário (padrão do Novo cliente).
import { pecaTransferencia } from "../pecas.ts";
import { U, entrada, seletor } from "../site.ts";
import type { Topico } from "../tipos.ts";

export const padrao: Topico = {
  id: "padrao",
  titulo: "Formulário (padrão do Novo cliente)",
  resumo: "Quadro com o título em cima, linhas de 60 px, data, hora, dias, anexo e a máscara ao passar o mouse",
  quadros: [
    {
      titulo: "A regra",
      texto: [
        'Este é o padrão de TODO formulário do sistema; a referência é o Novo cliente (com os Grupos). Desde 24/12/2026 as janelas que eram "linha por linha" (Caixa, Horários, Feriados, Parâmetros do DP, Ocorrências, Áreas e Setores, Tipos de Uniforme) usam o mesmo desenho. Os quadros abaixo são as peças reais (não são desenhos).',
        "O formulário é feito de grupos. Cada grupo tem o título pequeno em cima e um quadro branco com as linhas de campo. Cada linha tem o nome à esquerda e o valor logo depois, na coluna do valor, alinhado à esquerda (o mesmo tipo de informação fica na mesma coluna); interruptor e setinha ficam na ponta direita. Tocar em qualquer ponto da linha age sobre o campo.",
      ],
      itens: [
        [
          "Título do grupo",
          "14 px, linha de 20 px, negrito (700), a 12 px do quadro de cima e 6 px acima do próprio quadro",
        ],
        ["Quadro", "Branco, borda fina cinza, cantos de 33 px, faixa de 5 px na cor do cabeçalho"],
        [
          "Linha de campo",
          "60 px de altura, TODAS iguais (de qualquer tipo: campo, seleção, data, hora, chave, Anexos, opção de painel, documento); sem padding em cima e embaixo; respiro de 14 px nas laterais, fio cinza de ponta a ponta",
        ],
        [
          "Máscara ao passar o mouse",
          "Em TODA linha, o sombreado de 6% da cor do cabeçalho cobre a linha inteira; botões redondos ficam na cor do cabeçalho; a borda não muda",
        ],
        [
          "Chave Ativo/Inativo",
          "Desligada: o mesmo desenho do botão redondo em repouso — trilho cinza clarinho e bolinha no cinza do ícone, nos dois temas. Ligada: cor cheia do cabeçalho com bolinha branca",
        ],
        [
          "Um cinza só para o que é redondo e parado",
          "Botão redondo, chip desmarcado, chave desligada e escolha de ícone não escolhida: fundo cinza clarinho e ícone cinza, iguais em todas as telas (inclusive as antigas de Gestão de Pessoas), nos dois temas. Ao passar, cor cheia do cabeçalho",
        ],
        [
          "Chip (dias, atalhos, filtros)",
          "Em repouso cinza como os botões redondos; ao passar, sombreado da cor do cabeçalho; marcado, a cor cheia do cabeçalho com texto branco, como a chave ligada",
        ],
        [
          "Botão redondo (em qualquer lugar)",
          "Em repouso: círculo cinza com ícone cinza. Vale também para o ‹ › e o ! do cabeçalho da lista e o expandir da janela de árvore. Passar o mouse NO BOTÃO pinta só o botão com a cor do cabeçalho (ícone branco); excluir fica vermelho. É outra reação, separada da máscara da linha",
        ],
        [
          "Máscara em botões e cartões",
          "Referência: Cancelar/Avançar do rodapé. Botão cheio fecha a cor (18% mais escura); botão de contorno, etapa do cadastro e cartão de escolha (PF/PJ) ganham o sombreado no miolo, com a borda igual; chave Sim/Não escurece levemente",
        ],
        [
          "Bloco de documento",
          "Grupo: título acima do quadro; no quadro a linha Tipo do documento (seleção à direita) e UMA linha Anexos que abre o painel (Usar câmera, Selecionar arquivo). Ajuda e estado em 11 px abaixo do quadro. Sem caixa tracejada, sem botões soltos, sem fio nas laterais",
        ],
        [
          "Nome do campo na linha",
          "Sempre 15 px, linha de 20 px, peso 500, cor de tinta; valor na coluna do valor, alinhado à esquerda, 15 px cinza",
        ],
        [
          "Seleção com busca",
          "Linha de 52 px: nome à esquerda, seleção na coluna do valor, lupa cinza no fim; explicação abaixo, fora do quadro",
        ],
        ["Vão entre linhas", "Não existe: nota vazia não ocupa espaço; assunto diferente vira outro grupo com título"],
        ["Lista em colunas", "Linha de 52 px e cabeçalho das colunas de 32 px; a lista não estica as linhas"],
        [
          "Quadro da lista",
          "A 14 px do cabeçalho da tela, o mesmo espaço das laterais: nada solto entre o cabeçalho e o quadro",
        ],
        [
          "Explicação da tela",
          "Primeira linha do quadro: círculo com exclamação, texto e botão redondo de fechar. Fechada, vira o botão com a exclamação no cabeçalho da lista, como o primeiro ícone da esquerda (antes do botão Novo); tocar traz a linha de volta. Guardado por tela neste aparelho",
        ],
        [
          "Exceção de altura",
          "Só a linha com explicação pequena embaixo cresce o que o texto pede, e a linha de botões de dias (Seg a Dom, Feriado) quando eles não cabem numa linha em tela estreita",
        ],
        [
          "Nome do campo no celular",
          "Até 600 px: o nome ocupa só o espaço que precisa, no máximo 60% da linha (nome longo quebra em duas linhas); o valor fica com o resto e não é cortado",
        ],
        [
          "Item que se repete (faixa, prestador)",
          "Um quadro por item com título numerado (Faixa 1, Faixa 2…); botão Adicionar abaixo dos quadros; a linha Remover com a lixeira redonda só aparece quando há mais de um",
        ],
        [
          "Identificador",
          "Seleção 3 caracteres ou Ícone; só a linha escolhida aparece (Até 3 caracteres, ou Ícone com o botão redondo que abre o painel de ícones)",
        ],
        ["Nome do campo", "À esquerda, 15 px, peso 500"],
        ["Valor", "À direita, 15 px, peso 500, cinza; sem caixa, sem borda e sem fundo"],
        ["Obrigatório", "Asterisco no fim do nome"],
        ["Primeiro quadro", "A 14 px do cabeçalho; 14 px nas laterais"],
        ["Entre grupos", "12 px do quadro de cima até o título do próximo"],
      ],
    },
    {
      titulo: "Grupo, linha, seleção e chave",
      texto: [
        "Linha de texto, linha de seleção (valor e seta para baixo) e chave Sim/Não ou Ativo/Inativo, todas com a mesma altura.",
      ],
      amostra: () =>
        pecaTransferencia((P) => {
          const nome = P.linhaDe("Nome *", entrada("text", "", { placeholder: "Ex.: Nome…" }));
          const sel = P.linhaDe(
            "Tipo",
            seletor(
              [
                ["a", "Opção A"],
                ["b", "Opção B"],
              ],
              "",
              "Selecione",
            ),
          );
          const sit = P.linha(
            "Situação",
            P.chave("Situação", true, ["Ativo", "Inativo"], () => undefined),
          );
          return P.secao("Dados do exemplo", P.quadro(nome, sel, sit));
        }),
    },
    {
      titulo: "Data e hora",
      texto: [
        "A linha inteira abre o painel; o painel tem a mesma borda direita do quadro e começa na mesma altura da tela (6 px abaixo do quadro fixo do alto, ou do cabeçalho). Na data, tocar no mês e ano mostra dias, mês e ano juntos.",
        "Data: DD/MM/AA com o ícone de calendário cinza. Hora: roleta de horas e minutos com a faixa colorida no meio. Os dois têm Limpar e Hoje/Agora.",
      ],
      amostra: () =>
        pecaTransferencia((P) => {
          const d = P.campoDeData("Data *", "");
          const ld = P.abreAoTocarNaLinha(P.linha("Data *", d.caixa, d.painel), d.input, d.painel);
          const h = U.campoHora({ rotulo: "Hora", valor: "" });
          const lh = P.abreAoTocarNaLinha(P.linha("Hora", h.caixa, h.painel), h.input, h.painel);
          return P.secao("Data e hora", P.quadro(ld, lh));
        }),
    },
    {
      titulo: "Dias (e qualquer número inteiro)",
      texto: [
        "Campo numérico com − e + ao lado; tocar no campo abre a roleta de uma coluna (1 a 365), no mesmo painel da hora. Rolar mostra e escolhe a quantidade. Aqui, o Tempo de aceite: Sim/Não, depois Dias, Horas ou Dias e horas.",
      ],
      amostra: () =>
        pecaTransferencia((P) => P.secao("Tempo de aceite", P.quadro(P.opcaoAceite("Tempo de aceite").no))),
    },
    {
      titulo: "Anexar (foto, vídeo, áudio, documento)",
      texto: [
        'Todo lugar que pede imagem, foto, vídeo, áudio ou documento usa o quadro "Anexar": a linha "Anexar foto" com a câmera redonda na ponta e a linha "Anexar outros" com o +, que abre a folha com Foto, Imagem, Vídeo, Áudio (grava direto), Documento, Texto e Localização. Cada anexo vira uma linha do quadro, com o ícone, o nome, o tamanho, a miniatura (imagem) e o remover.',
        'Não se usa botão solto de "Tirar foto" ou "Galeria" no meio do formulário.',
      ],
      amostra: () => pecaTransferencia((_P, T) => T.quadroAnexar().no),
    },
    {
      titulo: "Linha que abre uma lista",
      texto: [
        "Escolha de uma ou mais contas, itens ou grupos: a linha mostra o resumo e uma seta para baixo; abre a lista logo embaixo, com marca redonda, ícone, nome e situação.",
      ],
      amostra: () =>
        pecaTransferencia((P) => {
          const l = P.linhaQueAbre("Conta *", () => {
            l.resumo.textContent = l.resumo.textContent ? "" : "Cofre (exemplo)";
          });
          return P.secao("Contas", P.quadro(l.no));
        }),
    },
    {
      titulo: "Máscara ao passar o mouse",
      texto: [
        "Em formulário, passar o mouse ou focar sombreia a LINHA INTEIRA (6 % da cor da origem). O campo nunca ganha sombreado ou borda só dele.",
        "Botões e células (chips, teclas, dias do calendário): só o miolo muda (14 %, 24 % no escuro) e a borda continua a mesma; escolhido = cheio. Botões cheios de rodapé fecham um pouco a cor; o de contorno ganha sombreado; os ícones não mudam de cor.",
      ],
      itens: [
        ["Linha de formulário", "Sombreado 6 %"],
        ["Botão, chip, tecla, célula", "Miolo 14 % (24 % no escuro), borda igual"],
        ["Escolhido", "Cheio na cor da origem"],
        ["Excluir (círculo)", "Cinza; vermelho ao passar"],
        ["Quadro do valor (laranja)", "Miolo branco translúcido, sem moldura"],
      ],
    },
    {
      titulo: "Painéis flutuantes",
      texto: [
        "Data, hora, dias e anexo abrem sempre iguais: borda direita igual à do quadro da linha, começo na mesma altura da tela e, se passarem da barra de baixo, rolam por dentro. Fecham tocando fora, na linha de novo ou no Esc.",
      ],
      itens: [
        ["Largura", "292 px (hora 232 px, dias 150 px)"],
        ["Altura de partida", "6 px abaixo do quadro fixo do alto (ou do cabeçalho da tela)"],
        ["Alinhamento", "Borda direita = borda do quadro"],
        ["Rodapé", "Limpar e Hoje/Agora/Fechar"],
      ],
    },
    {
      titulo: "Texto escuro nos botões cheios (tema escuro)",
      texto: [
        "No tema escuro, o texto de todo botão cheio (Salvar, Avançar, Novo…, Excluir) usa a cor do fundo da tela (escuro): o texto parece vazado. No claro continua branco.",
      ],
    },
  ],
};
