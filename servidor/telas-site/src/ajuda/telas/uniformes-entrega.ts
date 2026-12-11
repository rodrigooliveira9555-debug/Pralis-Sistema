import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "uniformes-entrega",
  nome: "DES - Uniformes Entrega (-) Recebimento (+)",
  rota: "#/saidas-despesas/lancamentos-colaboradores/uniforms",
  vistas: [{ id: "uniforms-view", titulo: "DES - Uniformes Entrega (-) Recebimento (+)" }],
  serve:
    "Registra cada movimento de uniforme com o colaborador: entrega, venda, devolução e descarte. Mostra no boneco quantas peças o cargo prevê e quantas a pessoa já tem, e guarda a data em que ela assinou o termo de responsabilidade da entrega.",
  passos: [
    "Toque em “Lançamento de Uniforme”, ou no + do cabeçalho, para abrir um lançamento novo.",
    "Informe a data e escolha o colaborador; o cargo e a situação dele aparecem sozinhos.",
    "No quadro Uniforme do cargo, escolha Mulher ou Homem e toque na peça do boneco, ou use “Entregar agora” e o Tamanho em cada cartão; “Selecionar pendentes” marca tudo o que falta.",
    "Escolha o Tipo (ENTREGUE, VENDIDO, DEVOLVIDO ou DESCARTADO) e confira as peças, as quantidades e, na venda, o valor unitário.",
    "Na devolução, escolha a movimentação de origem e, para cada peça, o estado e o destino.",
    "Toque em “Salvar”. Na entrega, abra o comprovante, imprima o termo, colha a assinatura e toque em “Marcar termo assinado”.",
    "Para ver uma pessoa, escolha o Colaborador em destaque: o bonequinho mostra o que ela já tem e o que falta, ao lado do histórico dela.",
    "No Resumo, “Ver” dos Termos pendentes filtra o histórico pelas entregas sem o termo assinado; Buscar, Tipo, Situação e Termo filtram o histórico.",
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
  ligadas: ["tipos-uniforme", "uniformes-estoque", "parametros-dp", "admissao", "demissao"],
};
