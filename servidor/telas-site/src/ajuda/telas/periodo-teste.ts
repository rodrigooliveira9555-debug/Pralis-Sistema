import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "periodo-teste",
  nome: "DES - Período de Teste",
  rota: "#/saidas-despesas/lancamentos-colaboradores/trial",
  vistas: [{ id: "trial-view" }],
  serve:
    "Acompanha o período de teste do candidato, entre o Exame Admissional APTO e o Cadastro Completo. O DP registra o início e o fim e, ao final, decide se o candidato segue ou não. Também mostra os prazos do contrato de experiência e avisa quando uma etapa está perto do fim.",
  passos: [
    "No alto, o Resumo mostra quem aguarda a decisão do DP, os períodos que terminam em até 7 dias, os em andamento, os decididos e quem já pode começar.",
    "Toque em “Lançamento de Período de Teste” para registrar um período novo.",
    "Escolha o candidato no campo Colaborador; só aparecem candidatos com exame admissional APTO aguardando o período.",
    "Preencha Data de início do teste e Data final do teste; a Quantidade de dias e o prazo são calculados sozinhos.",
    "Escreva as Observações, se precisar, e toque em “Salvar”.",
    "No fim do prazo, toque em “Aprovar Continuidade” ou em “Não aprovar continuidade” e confirme.",
    "Com a aprovação, toque em “Gerar Link de Cadastro Completo” para seguir para a próxima etapa.",
    "Na seção Contrato de experiência, confira a 1ª etapa e a prorrogação de cada pessoa; o lápis abre o DES - Contrato de Trabalho, onde os dias são registrados.",
    "No histórico, use Mostrar para ver só um grupo (aguardando decisão, terminando, em andamento ou decididos); o olho mostra os detalhes e o lápis edita o período.",
  ],
  dicas: [
    "Em “Parâmetros: Contrato de experiência”, no fim da tela, fica com quantos dias de antecedência o contrato aparece como vencendo. Mudar cria uma vigência nova, a partir de uma data, e não altera o que já passou; só muda quem tem a permissão “Editar parâmetros do DP”.",
    "O prazo encerrado não aprova ninguém: a decisão é sempre do DP. No último dia e depois dele aparece o aviso vermelho com o botão “Registrar decisão”, e o cartão da tela no menu mostra quantos alertas de prazo existem.",
    "A decisão é registrada uma vez só e não muda depois; período já decidido não pode ser cancelado, e período cancelado não recebe decisão.",
    "Aprovar libera o Cadastro Completo com Dependente; não aprovar mantém o histórico e não libera o Cadastro Completo.",
    "A barra da coluna Dias mostra quantos dias do período já passaram, até a decisão.",
    "Os dias são corridos, contando o primeiro e o último, e a data final não pode ser anterior à inicial.",
    "Sem acesso a dado de saúde, quem tem exame APTO não aparece aqui; peça a quem cuida das permissões para ligar Dado de saúde na sua conta.",
    "O contrato de experiência vai até 90 dias somados, com uma prorrogação só. O aviso aparece alguns dias antes do fim de cada etapa; quantos dias, o DP escolhe nos Parâmetros do fim desta tela. O sistema só avisa: prorrogar ou encerrar é decisão do DP.",
    "Esta tela não gera folha nem descontos.",
    "A referência de pagamento do setor aparece só como informação: nada é calculado nem marcado como pago nesta tela.",
    "Com o período registrado, o candidato já pode receber uniforme e ocorrência, mesmo antes de ser ativado.",
  ],
  ligadas: ["exames", "completo-colaborador", "cadastro-colaborador", "admissao", "uniformes-entrega"],
};
