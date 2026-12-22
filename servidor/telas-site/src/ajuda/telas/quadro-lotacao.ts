import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "quadro-lotacao",
  nome: "DES - Quadro de Lotação",
  rota: "#/gestao-de-pessoas/relatorios/quadro-lotacao",
  vistas: [{ id: "quadro-lotacao" }],
  serve:
    "Mostra, para cada posto da padaria (cargo e horário num lugar), quantas vagas estão previstas e quantas pessoas estão nele hoje. Ajuda o gerente e o DP a ver rápido onde falta gente e onde tem gente acima do previsto. É só consulta: nada se muda aqui.",
  passos: [
    "Abra a tela e confira o quadro “Resumo”: Vagas previstas, Pessoas, Faltam e Acima do previsto.",
    "Desça até os quadros de cada lugar, que vêm na ordem da estrutura, com o caminho Área › Setor no título e o total de postos.",
    "Em cada linha, leia o cargo, o horário e quantas vagas estão ocupadas.",
    "Veja à direita a situação do posto: Completo, Falta e o número que falta, o número acima, ou Sem vaga prevista.",
    "Toque em “Ver ficha” para abrir a DES - Ficha de Cargos já na ficha daquela vaga.",
  ],
  dicas: [
    "Faltam e Acima do previsto ficam em âmbar quando passam de zero, assim como as linhas com Falta ou acima.",
    "As vagas previstas se mudam no DES - Organograma Multifuncional, na janela do cargo no lugar.",
    "As pessoas contadas são os colaboradores ativos com o posto aberto, escolhido no DES - Simples Colaborador; cada pessoa conta em um posto só.",
    "Enquanto busca a vaga, o botão diz “Abrindo…”; se a ficha não abrir, o motivo aparece ao lado do botão e você fica nesta tela.",
    "Sem nenhum posto cadastrado, a tela avisa para vincular os cargos no DES - Organograma Multifuncional.",
    "Para ver esta tela é preciso a permissão “Ver colaboradores”; sem ela, a tela diz o que pedir ao administrador.",
    "No topo, “Como funciona” mostra o passo a passo com atalhos, e o “Resumo” mostra as vagas, as pessoas com a porcentagem ocupada, o que falta e o que passa.",
    "“Buscar” e “Mostrar” filtram os postos; “Limpar os filtros” volta a mostrar tudo. A falta e a sobra são contadas posto a posto: gente a mais num posto não cobre a falta de outro.",
  ],
  ligadas: ["organograma", "ficha-cargos", "simples-colaborador", "mapa-loja", "area-setor"],
};
