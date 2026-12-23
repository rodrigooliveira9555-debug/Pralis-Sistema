import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "ponto",
  nome: "DES - Ponto Eletrônico Importação",
  rota: "#/saidas-despesas/lancamentos-colaboradores/ponto",
  vistas: [{ id: "ponto-eletronico" }],
  serve:
    "Aqui o DP traz as batidas do relógio de ponto e confere, dia a dia, o que estava previsto para cada pessoa com o que ela realmente bateu. A tela mostra quem ficou fora da tolerância, quem não marcou e as pendências do dia.",
  passos: [
    "Em “Importações”, escolha o Relógio do arquivo e toque em “Importar AFD” para enviar o arquivo baixado do relógio.",
    "Se o relógio ainda não está na lista, toque em “Cadastrar relógio” e informe o nome, o documento do empregador, o Nº do REP e o lugar.",
    "Volte para “Diária” e use as setas para andar de um dia para o outro; o Resumo do dia mostra escalados, presentes, atrasos e sem marcação.",
    "Use os botões Todos, Pendências, Atrasos, Sem marcação e Presentes, ou a lupa “Buscar” (nome ou posto), para ver só quem interessa na lista.",
    "Para cada pessoa, compare as três linhas: Previsto (horário do posto), Realizado (as batidas como vieram do relógio) e Ajustado (o que vale em cada posição).",
    "Confira, abaixo da tabela, as Pendências do dia e as Batidas sem colaborador cadastrado.",
    "Para corrigir uma posição, toque no lápis da coluna Situação, escolha a posição e o ajuste, escreva o motivo e toque em “Salvar ajuste”.",
    "Em “Mensal”, escolha o colaborador para ver o mês inteiro dele, dia por dia.",
  ],
  dicas: [
    "Em “Parâmetros: Ponto”, no fim da tela, ficam a tolerância por marcação e a tolerância do dia. Mudar cria uma vigência nova, a partir de uma data, e não altera o que já passou; só muda quem tem a permissão “Editar parâmetros do DP”.",
    "A batida que veio do relógio nunca muda: o ajuste fica à parte, com motivo, quem fez e quando, e “Voltar ao automático” desfaz o ajuste da posição.",
    "Importar o mesmo arquivo de novo não duplica as batidas; no dia em que o arquivo foi gerado, só conta até a hora da geração.",
    "O Ponto conta por colaborador com batida; o DES - Mapa da Loja conta por vaga do Quadro de Lotação. “Ver no Mapa da Loja” abre o mapa do dia.",
    "A tolerância por marcação e no dia muda nos Parâmetros, no fim desta tela; o que passa dela e o “Sem marcação” aparecem em destaque.",
    "“Gerar exemplo” cria batidas simuladas, de até 31 dias, para testar; elas ficam marcadas como arquivo de exemplo e “Apagar exemplo” tira só elas, sem tocar no que veio do relógio.",
    "Importar é de quem edita colaboradores; ajustar precisa da permissão “Aprovar ajustes de ponto”; desativar relógio é só do administrador, e as batidas que vieram dele continuam gravadas.",
    "CPF do relógio que não bate com nenhum colaborador vai para Batidas sem colaborador cadastrado, sempre com parte do número escondida: confira o CPF no cadastro da pessoa.",
    "O prazo para justificar uma pendência ainda não foi definido: por enquanto a lista só mostra o que falta.",
  ],
  ligadas: ["quadro-lotacao", "horario-escala", "mapa-loja"],
};
