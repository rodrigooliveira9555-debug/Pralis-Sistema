import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "periodo-teste",
  nome: "DES - Período de Teste",
  rota: "#/saidas-despesas/lancamentos-colaboradores/trial",
  vistas: [{ id: "trial-view" }],
  serve:
    "Acompanha o período de teste do candidato, entre o Exame Admissional APTO e o Cadastro Completo. O DP registra o início e o fim e, ao final, decide se o candidato segue ou não. Também mostra os prazos do contrato de experiência e avisa quando uma etapa está perto do fim.",
  passos: [
    "A tela tem duas abas: Períodos (o que fazer agora e a lista) e Contrato de experiência (os prazos de cada contrato).",
    "No alto da aba Períodos, “Para fazer agora” mostra quem pede a decisão do DP, os contratos de experiência perto do fim e quem já pode começar; toque na linha para resolver.",
    "Para registrar um período novo, toque em “Lançamento de Período de Teste” (ou no + do topo) e siga as etapas: Candidato, Datas e situação, Revisar e salvar.",
    "Na etapa Candidato, escolha o candidato no campo Colaborador; só aparecem candidatos com exame admissional APTO aguardando o período.",
    "Na etapa Datas e situação, preencha Data de início do teste e Data final do teste; a Quantidade de dias e o prazo são calculados sozinhos. Escreva as Observações, se precisar.",
    "Na revisão, confira tudo (o Editar de cada bloco volta à etapa) e toque em “Salvar”.",
    "No fim do prazo, toque no período na lista e use “Aprovar Continuidade” ou “Não aprovar continuidade”, e confirme.",
    "Com a aprovação, a mesma janela traz “Gerar Link de Cadastro Completo” para seguir para a próxima etapa.",
    "Na lista, use Mostrar para ver só um grupo (aguardando decisão, terminando, em andamento ou decididos). Na aba Contrato de experiência, toque no contrato para abrir o DES - Contrato de Trabalho, onde os dias são registrados.",
  ],
  dicas: [
    "Em “Parâmetros: Contrato de experiência”, no fim da tela, fica com quantos dias de antecedência o contrato aparece como vencendo. Mudar cria uma vigência nova, a partir de uma data, e não altera o que já passou; só muda quem tem a permissão “Editar parâmetros do DP”.",
    "O prazo encerrado não aprova ninguém: a decisão é sempre do DP. No último dia e depois dele o período aparece em “Para fazer agora”, e o cartão da tela no menu mostra quantos alertas de prazo existem.",
    "A decisão é registrada uma vez só e não muda depois; período já decidido não pode ser cancelado, e período cancelado não recebe decisão.",
    "Aprovar libera o Cadastro Completo com Dependente; não aprovar mantém o histórico e não libera o Cadastro Completo.",
    "A barra de cada período na lista mostra quantos dias já passaram, até a decisão.",
    "Os dias são corridos, contando o primeiro e o último, e a data final não pode ser anterior à inicial.",
    "Sem acesso a dado de saúde, quem tem exame APTO não aparece aqui; peça a quem cuida das permissões para ligar Dado de saúde na sua conta.",
    "O contrato de experiência vai até 90 dias somados, com uma prorrogação só. O aviso aparece alguns dias antes do fim de cada etapa; quantos dias, o DP escolhe nos Parâmetros do fim desta tela. O sistema só avisa: prorrogar ou encerrar é decisão do DP.",
    "Esta tela não gera folha nem descontos.",
    "A referência de pagamento do setor aparece só como informação: nada é calculado nem marcado como pago nesta tela.",
    "Com o período registrado, o candidato já pode receber uniforme e ocorrência, mesmo antes de ser ativado.",
  ],
  ligadas: ["exames", "completo-colaborador", "cadastro-colaborador", "admissao", "uniformes-entrega"],
};
