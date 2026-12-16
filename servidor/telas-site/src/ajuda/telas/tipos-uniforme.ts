import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "tipos-uniforme",
  nome: "DES - Tipos de Uniforme",
  rota: "#/saidas-despesas/cadastros-geral-colaboradores/uniform-types",
  vistas: [{ id: "uniform-types-view" }],
  serve:
    "Cadastro das peças de uniforme da padaria, cada uma com o tamanho no nome, o grupo e a categoria. É daqui que saem as peças usadas na entrega, no estoque e no EPI do PGR, e é aqui que se diz quantas peças de cada uniforme cada cargo recebe.",
  passos: [
    "Toque em “Novo Tipo de Uniforme” e preencha o nome do uniforme (peça e tamanho), o grupo e a categoria.",
    "Escolha o ícone ou deixe em Automático (pelo nome), confira a prévia e toque em “Salvar”.",
    "Para mudar uma peça, toque na seta da linha e em “Editar”.",
    "Toque em “Vínculo Tipo de Uniforme / Cargo” para abrir o quadro com as peças nas linhas e os cargos nas colunas.",
    "Em cada célula, digite quantas peças daquele uniforme o cargo recebe, de 0 a 3, e toque em “Salvar”.",
    "Em Uniforme por cargo, no fim da tela, confira o que cada cargo recebe; “Editar” abre o quadro já no cargo.",
  ],
  dicas: [
    "Em “Parâmetros: Uniformes”, no fim da tela, ficam os percentuais de desconto do uniforme danificado e do não devolvido, sugeridos na devolução. Mudar cria uma vigência nova, a partir de uma data, e não altera o que já passou; só muda quem tem a permissão “Editar parâmetros do DP”.",
    "Tipo de uniforme não se apaga: “Desativar” tira a peça das escolhas novas, e o estoque e o histórico continuam como estão.",
    "O sistema não aceita dois tipos com o mesmo nome.",
    "No quadro do vínculo, célula vazia ou 0 quer dizer que o cargo não usa a peça; nada é gravado antes do “Salvar”.",
    "A quantidade do vínculo é o máximo do cargo na entrega: os tamanhos da mesma peça contam juntos, e passar disso só com a autorização de um administrador. Cargo sem vínculo não tem máximo.",
    "A peça da categoria EPI ganha o nº e a validade do CA no estoque e pode ser escolhida como EPI em DES - PGR / Riscos.",
    "Cada linha da lista mostra a categoria, o grupo e quantos cargos usam a peça.",
    "O Resumo do alto conta os cargos sem uniforme (a entrega para eles não tem máximo) e as peças que nenhum cargo usa; o quadro mostra o total de peças de cada cargo na última linha.",
  ],
  ligadas: ["uniformes-entrega", "uniformes-estoque", "cargos", "pgr"],
};
