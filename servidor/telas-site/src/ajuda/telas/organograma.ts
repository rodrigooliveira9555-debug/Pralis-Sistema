import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "organograma",
  nome: "DES - Organograma Multifuncional",
  rota: "#/saidas-despesas/cadastros-geral-colaboradores/compras-organograma-multifuncional",
  vistas: [{ id: "des-organograma-multifuncional" }],
  serve:
    "Mostra a loja num desenho de cima para baixo: as áreas, os setores e subsetores e, em cada setor, os cargos com o horário, as pessoas, o patrimônio e os produtos. Nada é cadastrado aqui: o DP só escolhe o que já existe nos outros cadastros e liga no lugar certo. A visão Barra mostra o horário de cada pessoa no dia escolhido.",
  passos: [
    "Toque num bloco para abrir mais um nível embaixo dele; com tudo aberto, cada toque recolhe um nível. O botão de setas no alto do quadro faz o mesmo com o organograma inteiro.",
    "Selecione um setor ou subsetor e use “Vincular cargo”, “Vincular patrimônio” ou “Vincular produto” na faixa acima do desenho.",
    "Na janela do cargo, escolha o cargo, marque um Horário / Escala ou crie um com “Novo Horário / Escala”, informe as vagas previstas, a contratação e a forma de pagamento, e salve.",
    "Abra o cargo e toque em “Vincular pessoa” para escolher quem ocupa a vaga.",
    "Use o + na borda do bloco para criar um lugar ao lado ou dentro dele, e dois toques no bloco para abrir o cadastro do lugar.",
    "Toque em “Barra” no alto do quadro e escolha o dia para ver o horário de cada pessoa na régua da loja aberta.",
  ],
  dicas: [
    "Área só recebe setores; cargo, patrimônio e produto entram no setor ou no subsetor.",
    "A lista de cargos vem de DES - Cargos C/Salários; cargo novo se cria lá, não aqui.",
    "Cada cargo num lugar tem um horário / escala só; para outro turno, vincule o mesmo cargo de novo com o outro horário.",
    "A pessoa fica num lugar só: se ela já está em outro lugar ou cargo, o sistema pede confirmação para trocar, e ela passa a seguir o horário do cargo a partir de hoje.",
    "Em vermelho, “Sem pessoa” e “Sem horário / escala” mostram o que ainda falta no cargo.",
    "“Excluir do organograma” só tira o lugar do desenho, com tudo o que está abaixo dele; o cadastro e os vínculos continuam, e “Mostrar” traz de volta.",
    "Arrastar os blocos muda só o desenho neste aparelho; “Arrumar sozinho” volta à arrumação automática.",
  ],
  ligadas: ["area-setor", "cargos", "horario-escala", "quadro-lotacao", "mapa-loja"],
};
