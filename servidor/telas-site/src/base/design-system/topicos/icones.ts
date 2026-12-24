// Tópicos do Design System: ícones, biblioteca de desenhos, sigla e joinha.
import { DESENHOS_DA_BARRA } from "../cabecalho-e-barra.ts";
import {
  LAPIS,
  LIXO,
  ORIGENS,
  amostra,
  comLegenda,
  doMenuPrincipal,
  doSubmenu,
  grade,
  redondo,
  umIcone,
} from "../pecas.ts";
import { A, U, el, janela } from "../site.ts";
import type { Topico } from "../tipos.ts";

export const icones: Topico = {
  id: "icones",
  titulo: "Ícones",
  resumo: "O tamanho do ícone em cada lugar, o desenho e a sigla",
  quadros: [
    {
      titulo: "Tamanho do ícone em cada lugar",
      texto: [
        "O ícone tem um tamanho para cada lugar, e é o mesmo em todas as telas. O primeiro número é o tamanho da caixa; o segundo, o do desenho dentro dela.",
      ],
      itens: [
        ["Cabeçalho de cima (tela e janela)", "Caixa de 30 px, desenho de 21 px"],
        ["Sigla no cabeçalho", "Caixa de 30 px, letra de 11 px"],
        ["Menu principal", "Quadrado colorido de 36 px, canto 9 (25 %)"],
        ["Submenu", "16 px, só o traço, na cor da origem"],
        ["Cartão do menu", "Círculo de 30 px, desenho de 15 px"],
        ["Linha de lista", "Quadrado de 30 px, cantos arredondados, na cor da origem"],
        ["Botão redondo de ação (editar, excluir)", "Círculo de 36 px, desenho de 18 px"],
        ["Botões da barra de baixo", "Círculo de 36 px"],
        ["Círculo dentro do botão com título", "28 px"],
        ["Aviso de campo obrigatório", "16 px"],
      ],
      amostra: () =>
        amostra(
          comLegenda(redondo("Exemplo de editar", LAPIS), "Botão redondo: 36 px"),
          comLegenda(
            (() => {
              const i = el("span", "ds-sigla");
              i.style.background = A.COR;
              i.append(el("span", "sigla-text", "CFG"));
              return i;
            })(),
            "Ícone de linha e de cabeçalho: 30 px",
          ),
        ),
    },
    {
      titulo: "Biblioteca — menu principal",
      texto: [
        "Os ícones das origens. O cifrão com o sinal diz o que a origem faz com o dinheiro: entra (+), troca de lugar (⇄), sai (−) ou fecha a conta (=).",
      ],
      amostra: () => grade(doMenuPrincipal()),
    },
    {
      titulo: "Biblioteca — submenu",
      texto: ["Os ícones dos itens que abrem embaixo de cada origem. Itens do mesmo tipo usam o mesmo desenho."],
      amostra: () => grade(doSubmenu()),
    },
    {
      titulo: "Biblioteca — peças das telas",
      texto: [
        "Os desenhos usados dentro das telas novas: cabeçalhos, linhas de lista, botões e avisos. O nome embaixo é o nome interno da peça.",
      ],
      amostra: () => grade(Object.entries(U.ICONES || {}).map(([nome, d]) => [d, nome])),
    },
    {
      titulo: "Biblioteca — barra de baixo",
      texto: ["Os onze botões fixos no pé da tela, na ordem em que aparecem."],
      amostra: () => grade(DESENHOS_DA_BARRA),
    },
    {
      titulo: "Biblioteca — ações da linha",
      texto: ["Os botões redondos que aparecem ao tocar na seta da linha."],
      amostra: () =>
        grade([
          [LAPIS, "Editar"],
          [LIXO, "Excluir"],
          ['<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/>', "Ver"],
          ['<path d="M5.6 5.6l12.8 12.8M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z"/>', "Desativar"],
          ['<path d="m5 12 4 4L19 6"/>', "Ativar"],
        ]),
    },
    {
      titulo: "Biblioteca — ícones para escolher",
      texto: ["Os desenhos que podem ser escolhidos no cadastro de cargo, de grupo, de conta e de área e setor."],
      amostra: () => grade((janela().CicluzBakeryIcons || []).map((x) => [x.path, x.label || "Ícone"])),
    },
    {
      titulo: "De onde vem o ícone do cabeçalho",
      texto: [
        'O ícone do cabeçalho é o do item em que você tocou para chegar à tela. Tocou em "Cadastros Geral" no submenu, o cabeçalho mostra a prancheta de Cadastros Geral; tocou num cartão, o cabeçalho mostra o ícone daquele cartão.',
        "Cartão que não tem ícone próprio usa o do submenu de onde veio.",
        "Os ícones do submenu (lápis em Lançamentos, gráfico em Relatórios, prancheta em Cadastros Geral, caixa em Estoque, pasta em Pastas Documentos) não mudam.",
        "O cabeçalho tem sempre a mesma altura e o ícone sempre o mesmo tamanho, em qualquer tela ou janela.",
      ],
    },
    {
      titulo: "Sigla de três letras",
      texto: [
        "As origens são identificadas por três letras dentro do quadrado do ícone: VND, CNT, DES, MER e RET. A sigla tem um tamanho só, em qualquer lugar em que apareça.",
        "Áreas e setores também podem usar uma sigla de até três caracteres no lugar do desenho.",
      ],
      amostra: () =>
        amostra(
          ...ORIGENS.map(([sigla, , chave, padrao]) => {
            const i = el("span", "ds-sigla");
            i.style.background = U.corOrigem(chave, padrao);
            i.append(el("span", "sigla-text", sigla));
            return i;
          }),
        ),
    },
    {
      titulo: "Identidade do cadastro: nome, ícone e prévia",
      texto: [
        "Todo cadastro que tem ícone próprio usa o mesmo bloco, que é o do cadastro de grupo (VND, DES, MER, RET). Não se cria um desenho diferente para cada tela.",
        'Ordem dentro da janela: 1) um quadro com o nome e, logo abaixo, "Ícone do …" com seis quadradinhos de 32 px e o resto em "Mais ícones"; 2) os outros campos em duas colunas, com o quadro de Situação (interruptor) na coluna da direita; 3) o cartão de prévia, com o ícone e o nome como vão aparecer na lista; 4) Cancelar · Salvar fora do quadro, à direita.',
        "O quadradinho escolhido não muda de cor: quem mostra a escolha é o cartão de prévia. Não há texto de ajuda dentro do quadro de Situação.",
        'Quando o sistema consegue escolher sozinho, o primeiro quadradinho é o "Automático". Em DES - Tipos de Uniforme ele segue o que está escrito no nome: boné, touca, camisa, calça, avental ou calçado.',
        "Antes de entregar uma janela nova, ela é aberta ao lado do cadastro de grupo e comparada por foto e por medida (quadro, letra, quadradinho, prévia).",
      ],
      amostra: () => {
        const T = janela().CicluzUniformTypes;
        return amostra(
          ...(T
            ? T.NOMES_PECA.map(([id, n]) => umIcone(T.ICONES_PECA[id]!, n))
            : [el("p", "profiles-note", "Abra o sistema completo para ver os desenhos.")]),
        );
      },
    },
    {
      titulo: "Joinha: para cima e para baixo",
      texto: [
        "O joinha tem desenho, cor e função fixos, e não acompanha a cor da tela — do mesmo jeito que a lixeira é vermelha em qualquer tela.",
        "Para cima é o positivo, sempre azul: incluso, sim, aprovado. Para baixo é o negativo, sempre vermelho: não incluso, não, reprovado.",
        'No contrato: "O que está incluso" leva o joinha azul; "O que não está incluso", o vermelho.',
      ],
      amostra: () => {
        const J = {
          cima: '<path d="M7 10v12M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/>',
          baixo:
            '<path d="M17 14V2M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"/>',
        };
        const um = (classe: string, d: string, texto: string) => {
          const c = el("div", "ds-icone");
          const i = el("span", "ds-joinha " + classe);
          i.setAttribute("aria-hidden", "true");
          i.innerHTML = U.svg(d || "");
          c.append(i, el("small", null, texto));
          return c;
        };
        return amostra(
          um("joinha-cima", J.cima, "Para cima: azul (#2563eb)"),
          um("joinha-baixo", J.baixo, "Para baixo: vermelho (#e34343)"),
        );
      },
    },
    {
      titulo: "Desenho",
      texto: [
        "Os desenhos são de traço simples, sem preenchimento, todos com a mesma espessura e pontas arredondadas.",
        "Cada desenho tem um nome escrito para quem usa leitor de tela.",
      ],
    },
  ],
};
