import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "area-setor",
  nome: "DES - Área / Setor",
  rota: "#/saidas-despesas/cadastros-geral-colaboradores/config-area",
  vistas: [{ id: "sector-view", titulo: "DES - Área / Setor" }],
  serve:
    "É o desenho da estrutura da padaria em quatro níveis: Área › Setor › Subsetor › Subsetor (ex.: Produção › Confeitaria). As outras telas do DP usam estes lugares para dizer onde ficam os cargos, as vagas, as pessoas e as rotinas.",
  passos: [
    "Toque em “+ Nova área” para criar uma área; para criar um setor ou subsetor dentro de um lugar, toque no “+” da linha dele.",
    "Na janela, preencha o nome, a situação, o identificador (até 3 caracteres ou um ícone) e, só na área, a cor; depois salve.",
    "Toque no nome de um lugar para abrir ou fechar o que está dentro; os botões de expandir todos e recolher todos fazem isso na árvore inteira.",
    "Use “Buscar área, setor ou subsetor” para achar um lugar pelo nome.",
    "Arraste pelo ⠿ (ou use as setas para cima e para baixo do teclado nele) para mudar a ordem; o botão A/Z organiza tudo de A a Z.",
    "Para editar ou excluir, toque na seta no fim da linha do lugar.",
    "Ao editar um lugar já salvo, toque em “Etapas do ciclo do produto” para marcar as etapas que acontecem ali.",
  ],
  dicas: [
    "A cor é da área: setores e subsetores usam a cor da área onde estão, e a janela deles mostra “Da área …”.",
    "Não pode haver dois lugares com o mesmo nome no mesmo nível dentro do mesmo lugar de cima.",
    "Lugar inativo não aparece para novos vínculos, mas o histórico é mantido; ele fica na árvore com a marca “Inativo”.",
    "Excluir pede para escolher outro lugar do mesmo nível para receber o que estava dentro; a mudança fica em “Histórico de transferências”.",
    "Cargos, patrimônio e produtos de cada lugar se ligam no DES - Organograma Multifuncional, não aqui; as vagas e as pessoas de cada lugar aparecem no DES - Quadro de Lotação.",
    "As etapas do ciclo do produto marcadas no setor viram sugestões de atividades na DES - Ficha de Cargos; nada entra sozinho na ficha.",
    "No topo, o “Resumo” conta áreas, setores e subsetores, as pessoas nas vagas e os setores ainda sem cargo, em âmbar.",
    "“Vagas e pessoas por área” soma as vagas previstas e as pessoas ativas de todos os lugares de cada área.",
  ],
  ligadas: ["organograma", "ficha-cargos", "quadro-lotacao", "mapa-loja"],
};
