import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "avaliacao-setor",
  nome: "Avaliação do setor",
  rota: "#/gestao-de-pessoas/avaliacoes/avaliacao-do-setor",
  vistas: [{ id: "avaliacao-setor-view" }],
  serve:
    "Aqui quem trabalha no setor diz como está cada bem do Patrimônio que fica nele e aponta o que está faltando, inclusive insumos, embalagens e materiais. Depois o DP ou o gerente confirma ou descarta cada apontamento.",
  passos: [
    "Escolha o setor na lista; aparecem os bens do Patrimônio que ficam nele.",
    "Para cada bem, escolha o estado: Funciona totalmente, Funciona parcialmente, Não funciona ou Está faltando.",
    "Se o bem funciona parcialmente ou não funciona, escolha o motivo e, se quiser, escreva o detalhe e uma sugestão.",
    "Use “Adicionar item que falta” para o que não tem cadastro e “Adicionar insumo faltando” para insumo, embalagem ou material, com a quantidade que falta.",
    "Escreva uma observação, se precisar, e toque em “Registrar avaliação”.",
    "Quem confirma usa Pendências para confirmar: abre a manutenção ou confirma a aquisição com um prazo, faz o pedido urgente do insumo ou descarta dizendo o motivo.",
    "Quem confirma vê no alto o Resumo: pendências para confirmar, bens com problema, manutenções e aquisições abertas com o próximo prazo e os prazos vencidos.",
    "Use “Filtrar por setor” e “Filtrar por tipo” para achar a pendência; em Em andamento, o vencido vem primeiro e o botão da linha abre o bem no Patrimônio.",
  ],
  dicas: [
    "Nada é pedido nem aberto sozinho: o que não está funcionando, ou falta, vira pendência até o DP ou o gerente decidir.",
    "Confirmar um bem parcial ou parado abre a manutenção corretiva no histórico do bem, no Patrimônio, com o prazo como data; o Patrimônio avisa quando vencer.",
    "Bem faltando vira aquisição com prazo; passou do prazo, a linha de Em andamento fica em alerta.",
    "Insumo faltando abre o pedido urgente de Compras já preenchido: a pendência só fica confirmada depois que o pedido é enviado ao fornecedor.",
    "O prazo não pode ser antes de hoje, e descartar pede o motivo de a pendência não ser atendida.",
    "Avaliar é de quem vê pessoas; confirmar ou descartar é do DP ou do gerente, quem edita pessoas.",
    "Os setores da lista vêm de DES - Área / Setor, abaixo da área; como insumo só aparecem os produtos liberados para compra.",
  ],
  ligadas: ["area-setor"],
};
