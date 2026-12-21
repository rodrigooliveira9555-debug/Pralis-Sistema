import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "mapa-loja",
  nome: "DES - Mapa da Loja",
  rota: "#/saidas-despesas/relatorios/mapa-loja",
  vistas: [{ id: "mapa-loja" }],
  serve:
    "Mostra a loja desenhada, andar por andar: cada setor e cada móvel se toca. No setor aparecem os cargos, quem trabalha ali hoje (presentes, atrasados, faltando, posto vago) e o patrimônio; no móvel, o bem do Patrimônio ligado a ele. A aba Hoje por posto continua com a lista do dia para chamar uma reserva quando falta gente.",
  passos: [
    "Na aba Planta da loja, escolha o andar (Térreo, 2º andar, 3º andar).",
    "Toque num setor: o desenho aproxima e o painel mostra o lugar do organograma, quem trabalha ali hoje e o patrimônio daquele lugar.",
    "Se o setor ainda não estiver ligado, toque em Confirmar (quando o organograma tem um lugar com o mesmo nome) ou em Ligar e escolha o lugar.",
    "Toque num móvel para ver o bem do Patrimônio ligado a ele; sem bem, toque em Ligar e escolha o bem (os do mesmo setor aparecem primeiro).",
    "Toque num posto do painel para ver quem deveria estar e, no posto vago, as reservas sugeridas com o botão de chamar no WhatsApp.",
    "Use os botões + e − para aproximar e afastar, e o de cantos para ver o andar inteiro de novo.",
    "Na aba Hoje por posto, veja Vagos hoje, o resumo do dia e os quadros de cada lugar, como antes.",
  ],
  dicas: [
    "A planta não é cadastro: o setor aponta para o lugar do DES - Organograma Multifuncional e o móvel aponta para o bem do Patrimônio. Cargos, vagas e bens continuam sendo editados nessas telas.",
    "Setor em âmbar tem posto vago hoje; setor cinza ainda não está ligado ao organograma; móvel com contorno colorido já tem patrimônio.",
    "O desenho vem das plantas de levantamento do arquiteto (TNP - Catedral). Os nomes dos móveis são o que o desenho mostra; o nome certo vem do bem ligado.",
    "Enquanto o relógio não mandou o ponto do dia, a presença é simulada e a tela mostra o selo Dados simulados: não use esses números para decidir falta nem desconto.",
    "Lugares, postos, vagas, horários, pessoas e as ausências lançadas em DES - Ocorrências são reais; com a estrutura vazia, a tela mostra uma padaria de exemplo, com pessoas fictícias.",
    "O Mapa conta por vaga do Quadro de Lotação; o DES - Ponto Eletrônico Importação conta por colaborador. “Abrir o ponto do dia” leva à conferência das batidas.",
    "Presente é quem bateu até a entrada mais a tolerância dos Parâmetros de DES - Ponto Eletrônico Importação. Sem entrada não é falta comprovada: é só o posto sem batida até agora.",
    "Com o WhatsApp da empresa ligado (em teste), o convite sai pelo sistema pedindo SIM ou NÃO e o primeiro SIM fica com a vaga; sem ele, o botão só abre o WhatsApp com a mensagem pronta e quem envia é você.",
  ],
  ligadas: ["quadro-lotacao", "organograma", "ponto", "ocorrencias"],
};
