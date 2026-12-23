// Tópicos do Design System: campos de preenchimento e máscaras.
import { amostra, campo } from "../pecas.ts";
import { U, botao, el, entrada, janela, seletor, type AtributosDoCampo } from "../site.ts";
import type { Topico } from "../tipos.ts";

export const campos: Topico = {
  id: "campos",
  titulo: "Campos de Preenchimento",
  resumo: "Rótulo, obrigatório, situação, data, hora e o aviso de campo vazio",
  quadros: [
    {
      titulo: "Como é um campo",
      texto: [
        "Campo é uma LINHA do formulário (padrão da Transferência): o nome à esquerda, em 15 px, e o valor logo depois, na coluna do valor, alinhado à esquerda, em 15 px cinza. Não há caixa, borda nem fundo no campo; a linha tem 52 px.",
        'Campo obrigatório leva um asterisco no fim do nome. Quando ajuda, o campo traz um exemplo em cinza claro ("Ex.: Nome e sobrenome…") e uma dica curta embaixo, à direita.',
        "Passar o mouse ou tocar sombreia a linha inteira, no tom da cor da origem (a mesma cor do cabeçalho). Campo de seleção abre um painel com as opções em linhas.",
      ],
      amostra: () =>
        amostra(
          campo("Nome completo *", entrada("text", "", { placeholder: "Ex.: Nome e sobrenome…" })),
          campo(
            "Tipo",
            seletor(
              [
                ["a", "Opção A"],
                ["b", "Opção B"],
              ],
              "",
              "Selecione",
            ),
          ),
          campo("Observação", entrada("text", ""), "Dica curta, embaixo do campo."),
        ),
    },
    {
      titulo: "Campo obrigatório vazio",
      texto: [
        'Ao tentar avançar ou salvar com um campo obrigatório vazio, a borda do campo fica na cor do cabeçalho e aparece a mensagem embaixo: "Preencha este campo." ou "Selecione uma opção.".',
        "Todos os campos que faltam são marcados de uma vez, e a tela rola até o primeiro.",
        "Toque no botão para ver.",
      ],
      amostra: () => {
        const caixa = el("div", "compras-largo ds-teste");
        const c1 = campo("Nome *", entrada("text", ""));
        const c2 = campo("Tipo *", seletor([["a", "Opção A"]], "", "Selecione"));
        caixa.append(c1, c2);
        const b = botao("Testar o aviso", () => U.sinalizarObrigatorios(caixa), "btn secondary");
        return amostra(caixa, b);
      },
    },
    {
      titulo: "Situação (ativo ou inativo)",
      texto: [
        'A situação é sempre um interruptor com o texto ao lado ("Ativo" / "Inativo"), nunca uma caixa de marcar nem uma lista de escolha.',
        'Perguntas de sim ou não usam o mesmo interruptor, com "Sim" / "Não".',
      ],
      amostra: () =>
        amostra(
          U.quadroSituacao("Situação do cadastro", true, { dica: "Inativo continua cadastrado." }),
          U.quadroSituacao("Terá contrato?", false, { textos: ["Sim", "Não"], dica: "Pergunta de sim ou não." }),
        ),
    },
    {
      titulo: "Campo só para leitura",
      texto: [
        "Valor que vem de outro lugar e não pode ser mudado ali (por exemplo, o salário de referência do cargo) aparece no mesmo campo, travado, com uma nota dizendo de onde vem.",
      ],
    },
    {
      titulo: "Campo de hora (roleta)",
      texto: [
        "A hora é um campo só, no mesmo desenho do campo de aniversário: dá para digitar HH:MM (só os números; os dois pontos entram sozinhos) ou tocar no relógio ao lado, que abre a roleta.",
        "A roleta tem duas colunas, as horas (00 a 23) e os minutos (00 a 59). Uma única faixa, na cor da origem, fica parada no meio das duas; os números rolam por baixo dela e o que parar na faixa é o escolhido, com o campo mudando junto. Nenhum número muda de cor enquanto rola, então a roleta não pisca.",
        "Rolar só o minuto com o campo vazio já escolhe a hora 00 (e rolar só a hora escolhe o minuto 00). Tocar numa hora leva ela para a faixa; tocar num minuto escolhe e fecha. As setas para cima e para baixo também mudam o valor, e Esc fecha.",
        'Hora fora de 00:00 a 23:59 mostra: "Informe a hora no formato HH:MM, de 00:00 a 23:59.". Toque no relógio para ver.',
      ],
      amostra: () => {
        const h = U.campoHora({ rotulo: "Horário", valor: "08:30" });
        const no = el("div", "compras-campo");
        no.append(el("span", "compras-rotulo", "Horário"), h.caixa, h.painel);
        return amostra(no);
      },
    },
    {
      titulo: "Campo de data (calendário)",
      texto: [
        "A data é um campo só, no mesmo desenho do campo de hora e do de aniversário: dá para digitar DD/MM/AA (só os números; as barras entram sozinhas) ou tocar no botão redondo do calendário ao lado, que abre o calendário do mês.",
        'O calendário mostra o mês no alto ("novembro de 2026"), com uma seta para o mês anterior e outra para o seguinte, a linha dos dias da semana (D S T Q Q S S) e os dias em células de cantos arredondados. O dia escolhido fica cheio na cor da origem, o de hoje tem um contorno, e embaixo ficam os botões Limpar e Hoje.',
        "Tocar no título abre a escolha de mês e ano (12 anos de cada vez), para ir longe sem passar mês a mês. Tocar num dia escolhe e fecha o calendário; Esc também fecha. Campo apagado ou incompleto fica sem data: só vale a data completa.",
        'Data que não existe (por exemplo, 31/02) mostra: "Informe uma data válida no formato DD/MM/AA.". O valor guardado é sempre AAAA-MM-DD, com o ano completo; no que se digita, o ano com dois números usa 00 a 49 como 2000 a 2049 e 50 a 99 como 1950 a 1999.',
      ],
      amostra: () => {
        const hoje = new Date();
        const iso =
          hoje.getFullYear() +
          "-" +
          String(hoje.getMonth() + 1).padStart(2, "0") +
          "-" +
          String(hoje.getDate()).padStart(2, "0");
        const d = U.campoData({ rotulo: "Data do lançamento", valor: iso });
        const no = el("div", "compras-campo compras-data");
        no.append(el("span", "compras-rotulo", "Data do lançamento"), d.caixa, d.painel);
        return amostra(no);
      },
    },
  ],
};

export const mascaras: Topico = {
  id: "mascaras",
  titulo: "Máscaras",
  resumo: "O formato que cada campo assume enquanto se digita",
  quadros: [
    {
      titulo: "Formatos",
      texto: [
        "A máscara arruma o que a pessoa digita, na hora. Ninguém precisa digitar ponto, traço, barra ou símbolo.",
      ],
      itens: [
        ["CPF", "000.000.000-00"],
        ["CNPJ", "00.000.000/0000-00"],
        ["Telefone e WhatsApp", "(00) 00000-0000"],
        ["CEP", "00000-000"],
        ["Dinheiro", "R$ 0,00"],
        ["Percentual", "50%"],
        ["Data", "DD/MM/AA"],
        ["Aniversário", "DD/MM (dia e mês)"],
        ["Hora", "HH:MM"],
        ["Código CBO", "0000-00"],
      ],
    },
    {
      titulo: "Experimente",
      texto: ["Digite só os números."],
      amostra: () => {
        const R = janela().CicluzFieldRules || {};
        const C = janela().CicluzConsultas || {};
        const CAD = janela().CicluzComprasCadastros || {};
        const com = (rotulo: string, fn: ((v: string) => string) | undefined, extra: AtributosDoCampo) => {
          const i = entrada("text", "", { inputMode: "numeric", ...extra });
          if (fn)
            i.addEventListener("input", () => {
              i.value = fn(i.value);
            });
          return campo(rotulo, i);
        };
        const pct = entrada("text", "", { inputMode: "decimal", placeholder: "0%", maxLength: 8 });
        U.mascaraPercentual(pct);
        return amostra(
          com("CPF", R.cpfMask, { placeholder: "000.000.000-00", maxLength: 14 }),
          com("CNPJ", R.cnpjMask, { placeholder: "00.000.000/0000-00", maxLength: 18 }),
          com("Telefone", CAD.mascaraTelefone, { placeholder: "(00) 00000-0000" }),
          com("CEP", C.cepMask, { placeholder: "00000-000", maxLength: 9 }),
          com("Dinheiro", R.moneyMask, { placeholder: "R$ 0,00", maxLength: 24 }),
          campo("Percentual", pct),
        );
      },
    },
    {
      titulo: "Buscas automáticas",
      texto: [
        "Ao completar o CEP, o sistema busca rua, bairro, cidade e UF. Ao completar o CNPJ, busca razão social, nome fantasia e endereço.",
        "A busca só preenche o que está vazio; se o CEP ou o CNPJ for trocado por outro, os dados do novo substituem os antigos.",
      ],
    },
  ],
};
