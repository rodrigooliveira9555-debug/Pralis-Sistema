import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "uniformes-estoque",
  nome: "DES - Uniformes (estoque)",
  rota: "#/saidas-despesas/estoque/uniforms-stock",
  vistas: [{ id: "uniforms-view", titulo: "DES - Uniformes" }],
  serve:
    "Mostra o saldo de cada peça de uniforme: o estoque inicial e o que foi comprado, vendido, entregue, devolvido e descartado. Aqui o DP também informa o estoque inicial, o custo e o valor de venda de cada peça, e o CA das peças que são EPI.",
  passos: [
    "No Resumo do alto, veja as peças em estoque, o valor em estoque a custo e a venda e o que falta configurar; “Ver” filtra a tabela.",
    "Use Buscar, Grupo e Mostrar para achar a peça.",
    "Confira na tabela o estoque inicial, as colunas de cada movimento e o Saldo atual da peça.",
    "Toque no lápis “Configurar” da linha para informar o estoque inicial, o custo unitário, o valor unitário de venda e o estoque mínimo.",
    "Na peça EPI, preencha também o nº do CA e a validade do CA, os dois juntos.",
    "Toque em “Salvar” para gravar a peça.",
  ],
  dicas: [
    "Saldo = estoque inicial + compras + devoluções − vendas − entregas − descartes; lançamentos e compras cancelados não entram na conta.",
    "Da devolução, só a peça com destino “Volta ao estoque” soma no saldo.",
    "O estoque inicial é um número inteiro a partir de 0; vazio fica como Não configurado. O sistema não aceita um estoque inicial que deixe o saldo negativo.",
    "O valor unitário de venda vem pronto no lançamento de venda e é a base do valor sugerido na devolução de peça danificada ou não devolvida.",
    "A linha do CA fica em destaque quando a peça EPI está sem CA, com o CA vencido ou vencendo em até 30 dias; o CA vencido só avisa e não bloqueia a entrega.",
    "O valor em estoque é saldo × custo unitário (ou × valor de venda) de cada peça com saldo; peça sem o valor fica fora da conta e aparece em Sem custo unitário ou Sem valor de venda.",
    "Sem custo e Sem valor de venda contam só a peça em uso, com estoque inicial configurado ou saldo.",
    "Estoque baixo: com o saldo atual igual ou abaixo do estoque mínimo, a peça aparece no Resumo e a linha mostra o aviso embaixo do saldo. Estoque mínimo vazio quer dizer sem aviso. É só aviso: não bloqueia entrega, venda nem compra.",
    "Esta tela não lança movimento: entrega, venda, devolução e descarte se lançam em DES - Uniformes Entrega (-) Recebimento (+).",
  ],
  ligadas: ["uniformes-entrega", "tipos-uniforme"],
};
