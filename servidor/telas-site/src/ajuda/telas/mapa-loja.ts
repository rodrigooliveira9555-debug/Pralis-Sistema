import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "mapa-loja",
  nome: "DES - Mapa da Loja",
  rota: "#/gestao-de-pessoas/relatorios/mapa-loja",
  vistas: [{ id: "mapa-loja" }],
  serve:
    "Mostra, na hora, quem está na loja, quem atrasou, quem está faltando e quais postos estão vagos hoje. Serve para o gerente agir rápido e chamar uma reserva quando falta gente num posto.",
  passos: [
    "Abra a tela e veja primeiro Vagos hoje, que lista os postos sem gente e o motivo.",
    "Confira o resumo do dia: vagas previstas hoje, presentes, atrasados, faltando e postos vagos.",
    "Se tiver dúvida sobre as cores, abra a Legenda dos postos: ela diz o que é Vago, Aguardando, Completo, Folga e Sem vaga, e quantos postos estão em cada um.",
    "Desça pelos quadros de cada lugar (na ponta, “X de Y presentes”) e veja, em cada posto, o horário, quantos estão presentes e quem falta.",
    "Toque num posto para ver quem deveria estar e como está cada pessoa.",
    "No posto vago, veja as Reservas sugeridas e toque em “Chamar no WhatsApp” na pessoa que quer chamar.",
  ],
  dicas: [
    "Enquanto o relógio não mandou o ponto do dia, a presença é simulada e a tela mostra o selo Dados simulados: não use esses números para decidir falta nem desconto.",
    "Lugares, postos, vagas, horários, pessoas e as ausências lançadas em DES - Ocorrências são reais; com a estrutura vazia, a tela mostra uma padaria de exemplo, com pessoas fictícias.",
    "O Mapa conta por vaga do Quadro de Lotação; o DES - Ponto Eletrônico Importação conta por colaborador. “Abrir o ponto do dia” leva à conferência das batidas.",
    "Presente é quem bateu até a entrada mais a tolerância dos Parâmetros de DES - Ponto Eletrônico Importação. Sem entrada não é falta comprovada: é só o posto sem batida até agora.",
    "Com a presença simulada, o convite às reservas só fica liberado quando a vaga é real: posto sem gente suficiente ou falta lançada em DES - Ocorrências.",
    "As reservas são candidatos e ativos sem posto, e aparecem primeiro os que preferem o turno do posto; quem não tem número aparece como Sem WhatsApp.",
    "Com o WhatsApp da empresa ligado (em teste), o convite sai pelo sistema pedindo SIM ou NÃO e o primeiro SIM fica com a vaga; sem ele, o botão só abre o WhatsApp com a mensagem pronta e quem envia é você.",
    "Para a loja aparecer, os cargos precisam estar ligados a um setor ou local no DES - Organograma Multifuncional.",
  ],
  ligadas: ["quadro-lotacao", "organograma", "ponto", "ocorrencias"],
};
