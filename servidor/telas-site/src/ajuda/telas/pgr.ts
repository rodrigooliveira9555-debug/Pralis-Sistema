import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "pgr",
  nome: "DES - PGR / Riscos",
  rota: "#/saidas-despesas/cadastros-geral-colaboradores/pgr",
  vistas: [{ id: "pgr-riscos" }],
  serve:
    "Aqui fica o que o PGR (Programa de Gerenciamento de Riscos) da loja diz sobre cada cargo: os riscos, o nível, as medidas de prevenção e o EPI. Também ficam os componentes químicos dos produtos de limpeza, para a compra avisar quando um produto tem algo restrito.",
  passos: [
    "Leia o quadro Como funciona, no alto da tela: ele mostra a ordem do trabalho em quatro passos e vem aberto enquanto não há risco cadastrado.",
    "Em Componentes químicos, toque em “Novo componente” (ou “Cadastrar o primeiro componente”), informe o nome e o Nº CAS e marque Restrito no PGR, com o motivo, quando a empresa não usa a substância.",
    "Em Riscos por cargo, toque em “Novo risco” (ou “Cadastrar o primeiro risco”), escolha o cargo e o tipo de risco e preencha o perigo, o nível, as medidas de prevenção e o EPI.",
    "No risco do tipo Químico, escolha também o componente químico ligado a ele.",
    "Toque em “Abrir MER - Produtos” para marcar os produtos de limpeza e informar os componentes de cada um.",
    "Use Buscar, Cargo e Tipo de risco para achar um risco; na linha, o lápis edita e a lixeira tira o risco do cargo.",
  ],
  dicas: [
    "A compra não é bloqueada: o MER - Pedido de Compra e o Pedido urgente só mostram um aviso em âmbar quando o produto tem componente restrito.",
    "Componente restrito sempre pede o motivo. Componente não se apaga: desmarque Ativo para desativar; o desativado não entra em produto novo nem avisa na compra.",
    "Tirar um risco do cargo fica registrado: quem tirou, quando e como era.",
    "No Resumo, o âmbar marca o que pede atenção: cargos ativos sem risco cadastrado e produtos que avisam na compra.",
    "Os riscos aparecem na Ficha de Cargos, que também os imprime; os exames do cargo ficam em DES - Exames Ocupacionais, em Exames por cargo.",
    "O EPI é escolhido entre as peças da categoria EPI cadastradas em DES - Tipos de Uniforme.",
    "Ver o PGR é de quem tem a permissão “Ver colaboradores”; cadastrar riscos e componentes é de quem edita pessoas.",
  ],
  ligadas: ["ficha-cargos", "cargos", "exames", "tipos-uniforme"],
};
