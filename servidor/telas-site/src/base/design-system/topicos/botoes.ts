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
      ],
      itens: [
        ["Voltar", "À esquerda. Volta uma etapa. Contorno na cor da origem."],
        ["Cancelar", "À direita. Fecha sem salvar. Contorno na cor da origem, com o ✕."],
        ["Salvar", "À direita, depois do Cancelar. Grava e fecha. Preenchido na cor da origem, com o ✓."],
        ["Avançar", "À direita. Confere a etapa e vai para a próxima. Preenchido."],
        ["Medidas", "128 × 40 px, letra de 12 px peso 600, cantos de 10 px, 10 px entre eles"],
      ],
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
        ["Altura", "40 px"],
        ["Círculo", "28 px"],
        ["Letra", "12 px, peso 600"],
        ["Cor", "Preenchido na cor da origem"],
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
        ["Medidas", "Círculo de 32 px, desenho de 18 px, 6 px entre eles"],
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
        'Botão de contorno, sem preenchimento, para ações de apoio dentro do quadro: "Copiar link", "Visualizar formulário", "Usar texto sugerido", "Adicionar".',
        "Nunca disputa atenção com o botão principal da página.",
      ],
      amostra: () =>
        amostra(
          botao("Botão secundário", () => {}, "btn secondary"),
          U.botaoEditarBloco("exemplo", () => {}),
        ),
    },
    {
      titulo: "Editar do bloco",
      texto: [
        'Na Revisão dos dados, cada bloco tem embaixo, à direita, um botão retangular "Editar" do tamanho do Salvar e do Cancelar, que leva à etapa de onde aqueles dados vieram.',
      ],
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
      titulo: "Cartões de escolha",
      texto: [
        "Quando a escolha muda o cadastro inteiro (Pessoa Física ou Pessoa Jurídica), ela aparece em cartões lado a lado, com o ícone, o nome e a marca de selecionado.",
      ],
      itens: [
        ["Altura", "70 px"],
        ["Selecionado", "Borda e fundo claro na cor da origem, com o ✓"],
      ],
    },
    {
      titulo: "Interruptor",
      texto: [
        'Para ativo/inativo e para perguntas de sim ou não. Ligado, fica na cor da origem; desligado, cinza. O texto ao lado diz o estado ("Ativo", "Sim").',
      ],
      itens: [["Medidas", "40 × 24 px"]],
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
