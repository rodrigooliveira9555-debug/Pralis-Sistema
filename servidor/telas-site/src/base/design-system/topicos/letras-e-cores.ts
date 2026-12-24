// Tópicos do Design System: letras, tamanhos, cores e espaçamento.
import { ORIGENS, amostra, comCor, letra } from "../pecas.ts";
import { A, U, el } from "../site.ts";
import type { Topico } from "../tipos.ts";

export const letras: Topico = {
  id: "letras",
  titulo: "Letras",
  resumo: "A fonte do sistema, os pesos e o jeito de escrever",
  quadros: [
    {
      titulo: "Fonte",
      texto: [
        "O sistema inteiro usa uma fonte só: Montserrat. Não se mistura outra fonte em nenhuma tela, janela ou documento da tela.",
      ],
      itens: [
        ["Fonte", "Montserrat"],
        ["Reserva (se a fonte não carregar)", "A fonte padrão do aparelho"],
      ],
    },
    {
      titulo: "Peso da letra",
      texto: [
        "O peso diz o que é mais importante. Só o que é título ou o nome principal da linha tem peso; o resto é letra normal.",
      ],
      itens: [
        ["Títulos (tela, janela, quadro) e botões", "Peso 600 (seminegrito)"],
        ["Nome principal da linha", "Peso 500 (médio)"],
        ["Texto, rótulo de campo e colunas", "Peso 400 (normal)"],
        ["Sigla de três letras", "Peso 700 (negrito)"],
      ],
      amostra: () =>
        amostra(
          letra("Título — peso 600", 16, 600, 20),
          letra("Nome da linha — peso 500", 14, 500, 18),
          letra("Texto comum — peso 400", 14, 400, 18),
        ),
    },
    {
      titulo: "Jeito de escrever",
      texto: [
        'Nomes aparecem com a primeira letra maiúscula e o resto minúsculo ("Advertência", "Falta Injustificada"). Tudo em maiúsculas parece letra maior e destoa das outras telas.',
        "Tudo em maiúsculas fica só no título das colunas das listas e nas siglas de três letras (VND, CNT, DES, MER, RET).",
        "Os textos falam direto com quem usa, em português simples, sem termo de programação.",
      ],
    },
  ],
};

export const tamanhos: Topico = {
  id: "tamanhos",
  titulo: "Tamanho das Letras",
  resumo: "O tamanho de cada tipo de texto, do título à nota",
  quadros: [
    {
      titulo: "Tabela de tamanhos (os da Nova Transferência)",
      texto: [
        "A Nova Transferência é a referência: cada tipo de texto tem um tamanho só, em todas as telas e formulários. O primeiro número é o tamanho da letra; o segundo, a altura da linha.",
      ],
      itens: [
        ["Título da tela e da janela (cabeçalho)", "16 px, linha de 20 px, peso 600, branco"],
        ["Subtítulo do cabeçalho (o caminho)", "11 px, linha de 14 px, branco"],
        ["Título do grupo (acima do quadro)", "13 px, linha de 18 px, peso 600, cinza"],
        ["Nome do campo (esquerda da linha)", "15 px, linha de 20 px, peso 500"],
        ["Valor do campo (direita da linha)", "15 px, linha de 20 px, peso 500, cinza"],
        ["Resumo ao lado da seta e texto da chave (Sim/Não)", "12 px"],
        ["Explicação embaixo da linha e notas", "11 px, linha de 16 px"],
        ["Valor no quadro laranja", "34 px, peso 700, branco"],
        ["Rótulo do quadro laranja", "12 px, peso 600, branco"],
        ["Teclas da calculadora", "18 px, peso 600; operadores 22 px"],
        ["Chips (Notas, Moedas, Dias…)", "12 px, linha de 16 px, peso 500"],
        ["Texto dos botões", "12 px, peso 600"],
        ["Sigla dentro do ícone", "11 px, peso 700"],
      ],
      amostra: () =>
        amostra(
          letra("Título da tela — 16 px · 600", 16, 600, 20),
          letra("Título do grupo — 13 px · 600", 13, 600, 18),
          letra("Nome do campo — 15 px · 500", 15, 500, 20),
          letra("Valor do campo — 15 px · 500 cinza", 15, 500, 20),
          letra("Chip e botão — 12 px", 12, 500, 16),
          letra("Nota e explicação — 11 px", 11, 400, 16),
        ),
    },
  ],
};

export const cores: Topico = {
  id: "cores",
  titulo: "Cores",
  resumo: "A cor de cada origem do menu e as cores fixas",
  quadros: [
    {
      titulo: "Cor por origem",
      texto: [
        "Cada parte do menu tem a sua cor, e tudo o que abre dali usa essa cor: cabeçalho, botões, ícones e o destaque dos campos. A cor vem do cadastro de grupos, então trocar lá troca em todas as telas.",
      ],
      amostra: () => {
        const dl = el("dl", "profiles-info compras-largo");
        ORIGENS.forEach(([sigla, nome, chave, padrao]) => {
          const c = U.corOrigem(chave, padrao);
          dl.append(
            el("dt", null, sigla + " — " + nome),
            (() => {
              const dd = el("dd");
              dd.append(comCor(c, c));
              return dd;
            })(),
          );
        });
        dl.append(
          el("dt", null, "Configurações e Resultados"),
          (() => {
            const dd = el("dd");
            dd.append(comCor(A.COR, A.COR));
            return dd;
          })(),
        );
        return dl;
      },
    },
    {
      titulo: "Cores fixas",
      texto: ["Estas não mudam com a origem."],
      amostra: () => {
        const dl = el("dl", "profiles-info compras-largo");
        const FIXAS: [nome: string, hex: string][] = [
          ["Excluir e ações sem volta", "#e34343"],
          ["Fundo da página e dos quadros", "#f5f5f7"],
          ["Fundo dos campos, das linhas e da barra de baixo", "#ffffff"],
          ["Linhas e bordas", "#dedee3"],
          ["Borda do campo", "#d4d4d8"],
          ["Texto", "#606066"],
          ["Texto das colunas e notas", "#6e6e73"],
          ["Texto e ícones sobre o cabeçalho", "#ffffff"],
        ];
        FIXAS.forEach(([nome, hex]) => {
          const dd = el("dd");
          dd.append(comCor(hex, hex));
          dl.append(el("dt", null, nome), dd);
        });
        return dl;
      },
    },
    {
      titulo: "Regras de uso",
      texto: [
        "Vermelho é do excluir e do joinha para baixo. Um botão que não apaga nada nunca é vermelho, mesmo numa tela de Despesas (onde o vermelho é a cor da origem, e não um alerta).",
        "Azul fixo (#2563eb) é do joinha para cima.",
        "O editar usa a cor do cabeçalho da tela.",
        "No tema escuro as cores de origem são as mesmas; mudam o fundo e o texto.",
      ],
    },
  ],
};

export const espacamento: Topico = {
  id: "espacamento",
  titulo: "Espaçamento",
  resumo: "As distâncias entre quadros, campos e linhas",
  quadros: [
    {
      titulo: "Medidas",
      texto: ["As distâncias são sempre as mesmas, para as telas parecerem uma só."],
      itens: [
        ["Primeiro quadro, abaixo do cabeçalho", "14 px"],
        ["Entre um quadro e outro", "12 px (do quadro até o título do grupo seguinte)"],
        ["Respiro dentro do quadro", "14 px nas laterais"],
        ["Altura da linha de campo (formulário)", "52 px, igual em todas"],
        ["Altura da linha de lista", "52 px"],
        ["Altura da linha de menu (cartão)", "51 px"],
        ["Altura do cabeçalho de cima", "58 px"],
        ["Altura da barra de baixo", "60 px (branca)"],
        ["Respiro lateral da tela", "14 px"],
        ["Entre o quadro e os botões da página", "24 px"],
        ["Entre um botão e outro", "10 px"],
        ["Canto do quadro", "Arredondado, 33 px (escada de 25 %: ícone 9, cartão 21, quadro 33)"],
        ["Campo", "Sem caixa: é só o texto na linha"],
        ["Canto do botão", "Arredondado, 10 px"],
      ],
    },
    {
      titulo: "Regras de uso",
      texto: [
        "O último campo do quadro não encosta na borda: sobra o mesmo respiro das laterais.",
        "Nenhum campo, botão ou texto encosta na borda da tela ou do quadro.",
        "Linha de lista com duas linhas de texto (nome em cima, detalhe embaixo) continua com a altura padrão: diminui o respiro, não aumenta a linha.",
      ],
    },
  ],
};
