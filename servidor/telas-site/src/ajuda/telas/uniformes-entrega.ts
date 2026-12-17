import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "uniformes-entrega",
  nome: "DES - Uniformes Entrega (-) Recebimento (+)",
  rota: "#/saidas-despesas/lancamentos-colaboradores/uniforms",
  vistas: [{ id: "uniforms-view", titulo: "DES - Uniformes Entrega (-) Recebimento (+)" }],
  serve:
    "Registra cada movimento de uniforme com o colaborador: entrega, venda, devolução e descarte. Mostra no boneco quantas peças o cargo prevê e quantas a pessoa já tem, e guarda a data em que ela assinou o termo de responsabilidade da entrega.",
  passos: [
    "Toque em “Lançamento de Uniforme”, ou no + do cabeçalho, para abrir um lançamento novo. Ele vai em 3 etapas, com o anel no topo: Quem e o quê, Peças e Revisar e salvar.",
    "Na etapa Quem e o quê, informe a data, escolha o colaborador (o cargo e a situação aparecem sozinhos) e o Tipo: ENTREGUE, VENDIDO, DEVOLVIDO ou DESCARTADO. Na devolução, escolha também a movimentação de origem. Toque em “Avançar”.",
    "Na etapa Peças, escolha Mulher ou Homem e toque na peça do boneco, ou use “Entregar agora” e o Tamanho em cada cartão; confira as quantidades e, na venda, o valor unitário. Na devolução, informe o estado e o destino de cada peça.",
    "Na revisão, confira tudo e toque em “Salvar”; o “Editar” de cada bloco volta à etapa. Na entrega, toque no lançamento na lista, abra o Termo de responsabilidade, imprima, colha a assinatura e toque em “Marcar termo assinado”.",
    "Toque em qualquer lançamento da lista para ver os detalhes, abrir o comprovante, editar ou cancelar.",
    "Em “Para fazer agora”, “Ver” dos Termos pendentes filtra a lista pelas entregas sem o termo assinado; “Ver” do Uniforme incompleto abre a aba Por colaborador.",
    "Na aba Por colaborador, escolha a pessoa: o bonequinho mostra o que ela já tem e o que falta, ao lado do histórico dela.",
  ],
  dicas: [
    "O sistema confere o saldo antes de gravar: ninguém tira mais peças do que há em estoque nem devolve mais do que retirou.",
    "Na entrega, passar do máximo do cargo (os tamanhos da mesma peça contam juntos) só com um administrador, que informa o motivo. Cargo sem vínculo não tem máximo.",
    "Lançamento não se exclui: “Cancelar lançamento” deixa o registro no histórico como cancelado e fora do estoque; editar marca como Corrigido e guarda a versão anterior.",
    "Na devolução, danificado e não devolvido pedem motivo com pelo menos 10 letras, e só a peça com destino “Volta ao estoque” volta ao saldo.",
    "O valor sugerido da peça danificada ou não devolvida é só referência para apuração, nunca desconto automático, e fica bloqueado quando a entrega de origem não tem o termo assinado.",
    "Peça EPI sem CA, com o CA vencido ou vencendo mostra um aviso na entrega e na venda, mas o lançamento não é bloqueado.",
    "Aparecem para escolha os colaboradores ativos, os inativos e os candidatos em período de teste.",
  ],
  ligadas: ["tipos-uniforme", "uniformes-estoque", "admissao", "demissao"],
};
