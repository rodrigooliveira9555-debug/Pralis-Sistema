// Tópicos do Design System: janelas, mensagens e conferência final.
import { amostra, cores } from "../pecas.ts";
import { U, botao, el, janela } from "../site.ts";
import type { Topico } from "../tipos.ts";

export const janelas: Topico = {
  id: "janelas",
  titulo: "Janelas e Painéis",
  resumo: "A janela de cadastro, a de confirmação e o painel flutuante",
  quadros: [
    {
      titulo: "Janela de cadastro",
      texto: [
        "O cadastro abre numa janela que ocupa a tela inteira, com o mesmo cabeçalho de cima e a mesma barra de baixo das telas.",
        "Fecha pelo Cancelar, pelo ✕ da barra de baixo ou pelo Voltar. Com alteração não salva, o sistema pergunta antes.",
      ],
    },
    {
      titulo: "Janela de confirmação",
      texto: [
        'Pequena, com o título dizendo a ação, uma frase explicando o que vai acontecer e o botão com o nome da ação ("Excluir", "Trocar", "Desativar").',
        "Aparece antes de qualquer ação sem volta.",
      ],
      amostra: () =>
        amostra(
          botao(
            "Ver a confirmação",
            () =>
              U.confirmar(
                "Excluir exemplo",
                "É só um exemplo: nada será apagado.",
                "Excluir",
                () => undefined,
                cores(),
              ),
            "btn secondary",
          ),
        ),
    },
    {
      titulo: "Painel flutuante",
      texto: [
        'Painéis de data, hora, dias e anexo seguem a regra do tópico "Formulário (padrão do Novo cliente)": mesma altura na tela, borda direita na borda do quadro. Os demais painéis abrem colados no botão que os chamou, sem cobrir a tela (por exemplo, o painel do Enviar, com o prazo, a mensagem e os canais).',
        "Fecha ao tocar fora ou na setinha de voltar do próprio painel.",
      ],
    },
    {
      titulo: "Janela de escolha",
      texto: [
        'Para escolher itens de um cadastro (produtos, grupos de despesa, patrimônios): busca no alto, a lista com caixas de marcar e o botão "Confirmar". Mostra quantos estão marcados.',
      ],
    },
  ],
};

export const mensagens: Topico = {
  id: "mensagens",
  titulo: "Mensagens e Avisos",
  resumo: "Como o sistema avisa, confirma e mostra erro",
  quadros: [
    {
      titulo: "Tipos de mensagem",
      itens: [
        ["Aviso rápido", 'Aparece e some sozinho depois de salvar ("Cliente salvo.").'],
        ["Erro no cadastro", "Uma frase curta perto dos botões, dizendo o que falta, mais o destaque no campo."],
        ["Confirmação", 'Uma janela pequena antes de qualquer ação sem volta, com o botão dizendo a ação ("Excluir").'],
        ["Nota", "Letra de 11 px, para explicar uma regra sem chamar atenção."],
        ["Tela vazia", "Uma frase no meio do quadro dizendo que não há nada e como começar."],
      ],
      amostra: () =>
        amostra(
          botao("Ver o aviso rápido", () => U.avisar("Exemplo de aviso: some sozinho."), "btn secondary"),
          botao(
            "Ver a confirmação",
            () =>
              U.confirmar(
                "Excluir exemplo",
                "É só um exemplo: nada será apagado.",
                "Excluir",
                () => undefined,
                cores(),
              ),
            "btn secondary",
          ),
        ),
    },
    {
      titulo: "Como escrever",
      texto: [
        'A mensagem diz o que aconteceu e o que fazer: "Informe o CPF.", e não "Campo inválido".',
        'Quando algo não pode ser feito, a mensagem explica o motivo e o caminho ("Troque a empresa nesses contratos antes de excluir, ou deixe-a inativa.").',
        "O sistema só diz que salvou depois de salvar de verdade.",
      ],
    },
  ],
};

export const conferencia: Topico = {
  id: "conferencia",
  titulo: "Conferência Final",
  resumo: "O que conferir antes de dizer que uma tela está pronta",
  quadros: [
    {
      titulo: "Conferência automática",
      texto: [
        "O botão abaixo abre, uma a uma, as telas e janelas da lista de conferência, mede o que está na tela e mostra o que foge do padrão: cabeçalho, rolagem para o lado, Cancelar e Salvar à vista, altura dos campos, rótulos, linhas de lista, lista de escolha, botão de expandir e botões redondos.",
        "Nada é salvo: a rotina só abre a tela, abre a janela de cadastro e fecha em seguida.",
        "Tela conferida sem pontos não quer dizer tela perfeita: a rotina mede as regras que têm número. O que é de olho (alinhamento, texto, ordem dos blocos) continua sendo conferido por foto.",
      ],
      amostra: () =>
        janela().CicluzDesignCheck?.painel() ?? el("p", "profiles-note", "Conferência indisponível nesta tela."),
    },
    {
      titulo: "Tamanhos de tela",
      texto: ["Toda tela é conferida em três larguras, no claro e no escuro, sem barra de rolagem na horizontal."],
      itens: [
        ["Celular pequeno", "320 px"],
        ["Celular", "390 px"],
        ["iPad e computador", "1024 px"],
      ],
    },
    {
      titulo: "Lista de conferência",
      texto: [
        "Letra e espaçamento iguais aos da tela de referência (VND - Clientes).",
        "Cabeçalho de cima com 58 px, ícone de 30 px, título e subtítulo.",
        "Barra de baixo com os atalhos no lugar.",
        "Campos dentro de quadro, com o título na moldura.",
        "Máscara em todo campo que tem formato.",
        "Campo obrigatório vazio com a borda na cor do cabeçalho e a mensagem.",
        "Situação no interruptor.",
        "Cancelar e Salvar por extenso, à direita, fora do quadro.",
        "Editar na cor do cabeçalho e excluir em vermelho.",
        "Nenhum caminho antigo sobrando para fazer a mesma coisa.",
      ],
    },
  ],
};
