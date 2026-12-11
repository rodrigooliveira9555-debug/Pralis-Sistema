import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "uniformes-estoque",
  nome: "DES - Uniformes (estoque)",
  rota: "#/saidas-despesas/estoque/uniforms-stock",
  vistas: [{ id: "uniforms-view", titulo: "DES - Uniformes" }],
  serve:
    "Mostra o saldo de cada peça de uniforme: o estoque inicial e o que foi comprado, vendido, entregue, devolvido e descartado. Aqui o DP também informa o estoque inicial, o custo e o valor de venda de cada peça, e o CA das peças que são EPI.",
  passos: [
    "Use a busca para achar a peça pelo nome.",
    "Confira na tabela o estoque inicial, as colunas de cada movimento e o Saldo atual da peça.",
    "Toque no lápis “Configurar” da linha para informar o estoque inicial, o custo unitário e o valor unitário de venda.",
    "Na peça EPI, preencha também o nº do CA e a validade do CA, os dois juntos.",
    "Toque em “Salvar” para gravar a peça.",
  ],
  dicas: [
    "Saldo = estoque inicial + compras + devoluções − vendas − entregas − descartes; lançamentos e compras cancelados não entram na conta.",
    "Da devolução, só a peça com destino “Volta ao estoque” soma no saldo.",
    "O estoque inicial é um número inteiro a partir de 0; vazio fica como Não configurado. O sistema não aceita um estoque inicial que deixe o saldo negativo.",
    "O valor unitário de venda vem pronto no lançamento de venda e é a base do valor sugerido na devolução de peça danificada ou não devolvida.",
    "A linha do CA fica em destaque quando a peça EPI está sem CA, com o CA vencido ou vencendo em até 30 dias; o CA vencido só avisa e não bloqueia a entrega.",
    "Esta tela não lança movimento: entrega, venda, devolução e descarte se lançam em DES - Uniformes Entrega (-) Recebimento (+).",
  ],
  ligadas: ["uniformes-entrega", "tipos-uniforme"],
};
