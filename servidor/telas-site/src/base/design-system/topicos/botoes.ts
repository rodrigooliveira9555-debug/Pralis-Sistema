// Tópicos do Design System: botões.
import { LAPIS, LIXO, amostra, redondo } from "../pecas.ts";
import { U, botao, el } from "../site.ts";
import type { Topico } from "../tipos.ts";

export const botoes: Topico = {
  id: "botoes",
  titulo: "Botões",
  resumo: "A biblioteca de botões: todos os tipos, medidas e onde usar",
  quadros: [
    {
      titulo: "Botões da página",
      texto: [
        "Ficam no fim da tela, fora dos quadros, sempre na mesma ordem. Têm o nome por extenso e um círculo com o desenho na ponta.",
        "Em todo botão do sistema, o círculo fica à esquerda do nome; só o Avançar leva o círculo à direita, apontando para a frente (Rodrigo, 24/12/2026).",
      ],
      itens: [
        ["Voltar", "À esquerda. Volta uma etapa. Contorno na cor da origem."],
        ["Cancelar", "À direita. Fecha sem salvar. Contorno na cor da origem, com o ✕."],
        ["Salvar", "À direita, depois do Cancelar. Grava e fecha. Preenchido na cor da origem, com o ✓."],
        ["Avançar", "À direita. Confere a etapa e vai para a próxima. Preenchido."],
        [
          "Medidas",
          "Pílula de 126 × 36 px (144 quando o maior nome não cabe; depois, de 18 em 18), círculo de 36 na ponta, letra de 14 px, 6 px entre eles; do último quadro até eles, 60 px",
        ],
      ],
      fora: true, // botão da página: a amostra fica fora do quadro, como na tela de verdade (Rodrigo, 24/12/2026)
      amostra: () => {
        const linha = el("div", "compras-form-rodape compras-etapas-nav compras-largo");
        const s = el("button", "btn", "Salvar");
        s.type = "button";
        linha.append(
          botao("Cancelar", () => {}, "btn secondary footer-cancel-accent"),
          s,
        );
        return linha;
      },
    },
    {
      titulo: "Botão com título",
      texto: [
        'É o botão que cria ou envia alguma coisa, no cabeçalho da lista: o nome por extenso e o círculo com o desenho. "Novo Cliente" leva o "+"; "Enviar", o aviãozinho. Abre para baixo um painel quando tem opções (como o Enviar).',
      ],
      itens: [
        [
          "Medidas",
          "Pílula de 36 px de altura, círculo de 36 na ponta, letra de 14 px; largura de 126, 144 ou de 18 em 18, pelo maior nome",
        ],
        ["Cor", "Cinza no cabeçalho da lista; na cor da origem ao passar o dedo ou o mouse"],
      ],
      amostra: () =>
        amostra(
          U.botaoTitulo("Novo Cadastro", "Exemplo de botão de criar", () => {}),
          U.botaoTitulo("Enviar", "Exemplo de botão de enviar", () => {}, U.ICONES["send"]),
        ),
    },
    {
      titulo: "Botões redondos de ação",
      texto: [
        "São círculos só com o desenho, para ações da linha ou do item. Sempre têm o nome escrito para o leitor de tela. Na linha de lista, aparecem ao tocar na seta da ponta direita.",
      ],
      itens: [
        ["Editar (lápis)", "Na cor do cabeçalho."],
        ["Excluir (lixeira)", "Vermelho. Sempre pede confirmação."],
        ["Outras ações da linha", "Na cor do cabeçalho (ver, exame, acompanhar)."],
        ["Medidas", "Círculo de 36 px, desenho de 18 px, 6 px entre eles, encostados à direita a 12 da moldura"],
      ],
      amostra: () => {
        const a = el("div", "compras-doc-acoes compras-form-rodape");
        a.append(redondo("Exemplo de editar", LAPIS), redondo("Exemplo de excluir", LIXO, true));
        return amostra(a);
      },
    },
    {
      titulo: "Seta da linha",
      texto: [
        "Cada linha de lista tem uma setinha na ponta direita. Tocar nela mostra os botões redondos de Editar e Excluir daquela linha; tocar de novo, ou tocar fora, esconde.",
        "Onde o cadastro não pode ser apagado (cliente, colaborador, patrimônio), o excluir dá lugar a Desativar ou Baixar.",
      ],
    },
    {
      titulo: "Botão secundário",
      texto: [
        'Botão de apoio dentro do quadro: "Copiar link", "Visualizar formulário", "Usar texto sugerido", "Adicionar". É a mesma pílula do Cancelar do rodapé: cinza cheio, o nome na cor da letra e o círculo com o desenho na ponta, separado por uma faixa na cor do cartão. Com o dedo ou o mouse, fica na cor da origem.',
        "Nunca disputa atenção com o botão principal da página.",
      ],
      itens: [["Medidas", "Pílula de 36 px de altura, círculo de 36, letra de 14 px; a largura é a do próprio nome"]],
      amostra: () => amostra(botao("Botão secundário", () => {}, "btn secondary")),
    },
    {
      titulo: "Editar do bloco",
      texto: [
        'Na Revisão dos dados, cada bloco tem na última linha, à direita, a pílula "Editar" do tamanho do Salvar e do Cancelar (126 × 36), com o lápis no círculo da esquerda. Ela leva à etapa de onde aqueles dados vieram.',
      ],
      fora: true, // a amostra é o próprio bloco da Revisão (U.quadroComEditar), para o Editar ter a medida e o lugar da tela de verdade (Rodrigo, 24/12/2026)
      amostra: () => {
        const q = el("fieldset", "compras-fieldset compras-revisao");
        q.append(el("legend", null, "Dados"), U.listaDaRevisao([["Nome", "Exemplo"]]));
        return U.quadroComEditar(q, "Dados", () => {});
      },
    },
    {
      titulo: "Chips",
      texto: [
        'São etiquetas arredondadas. Servem para mostrar o que foi escolhido numa lista (com um "×" para tirar) ou para escolher entre poucas opções.',
      ],
      amostra: () =>
        amostra(
          el("span", "compras-chip ativo", "Item escolhido ×"),
          el("span", "compras-chip", "Opção não escolhida"),
        ),
    },
    {
      titulo: "Barra de escolha (pílulas)",
      texto: [
        "Para escolher uma entre poucas opções, numa barra cinza de ponta a ponta: cada pílula tem o ícone e o nome, e a escolhida fica na cor da origem. Toda pílula tem ícone. Quando todas cabem, ficam do mesmo tamanho; quando uma é maior, ela vai para a ponta.",
      ],
      itens: [["Medidas", "Barra de 24 px de altura, canto de 12; ícone de 14 px antes do nome"]],
      amostra: () => {
        const s = U.seletor(
          [
            ["dia", "Dia"],
            ["semana", "Semana"],
            ["mes", "Mês"],
          ],
          "semana",
        );
        const D = U.DESENHOS_OPCAO;
        return amostra(
          U.campoEmBarra("Exemplo de barra", s, {}, { dia: D["sol"], semana: D["semana"], mes: D["mesGrade"] }),
        );
      },
    },
    {
      titulo: "Cartões de escolha",
      texto: [
        "Quando a escolha muda o cadastro inteiro (Pessoa Física ou Pessoa Jurídica), ela aparece em cartões lado a lado, com o ícone, o nome e a marca de selecionado. Tocar de novo no marcado desmarca.",
      ],
      itens: [["Selecionado", "Borda e fundo claro na cor da origem, com o ✓"]],
      // o mesmo quadro do Tipo de cadastro do Modelo de Preenchimento
      amostra: () => {
        const caixa = el("div", "account-status compras-situacao-quadro compras-tipo-pessoa");
        caixa.append(
          el("span", null, "Exemplo de cartões"),
          U.cartoesEscolha({
            rotulo: "Exemplo de cartões",
            multiplo: false,
            desmarcavel: true,
            opcoes: [
              {
                id: "pf",
                titulo: "Pessoa física",
                detalhe: "Cadastro por CPF",
                cor: "var(--menu-accent)",
                icone: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0"/>',
              },
              {
                id: "pj",
                titulo: "Pessoa jurídica",
                detalhe: "Cadastro por CNPJ",
                cor: "var(--menu-accent)",
                icone:
                  '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M3 21h18M8 7h4M8 11h4M8 15h4"/>',
              },
            ],
          }),
        );
        return amostra(caixa);
      },
    },
    {
      titulo: "Interruptor",
      texto: [
        'Para ativo/inativo e para perguntas de sim ou não. Ligado, fica na cor da origem; desligado, cinza. O texto ao lado diz o estado ("Ativo", "Sim").',
      ],
      itens: [
        [
          "Medidas",
          "Pílula de 84 × 24 px: o círculo de 24 com o ✓ (ligado) ou o ✕ (desligado) e a palavra do estado dentro dela",
        ],
      ],
      amostra: () =>
        amostra(U.quadroSituacao("Exemplo de interruptor", true, { dica: "Toque para ligar ou desligar." })),
    },
    {
      titulo: "Dentro do quadro ou fora dele",
      texto: [
        'Botão dentro do quadro age só naquele quadro ("Editar" num bloco, "Adicionar" numa lista).',
        "Botão fora do quadro age na página inteira (Cancelar, Salvar, Avançar).",
      ],
    },
    {
      titulo: "Texto do botão",
      texto: [
        'Botão de página tem o nome por extenso ("Cancelar", "Salvar"), nunca só um desenho.',
        'O nome diz o que acontece: "Salvar", "Excluir", "Trocar" — e não "OK" ou "Sim".',
        "Em botão, vermelho é só do excluir.",
      ],
    },
  ],
};
