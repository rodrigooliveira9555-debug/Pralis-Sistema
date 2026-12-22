import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "exames-relatorio",
  nome: "DES - Exames Ocupacionais (relatório)",
  rota: "#/gestao-de-pessoas/relatorios/exams-report",
  vistas: [{ id: "exams-report-view" }],
  serve:
    "Mostra num relance como estão os exames ocupacionais: quantos faltam agendar, quantos estão marcados para os próximos dias, quantos já foram realizados e quem está com o exame vencido ou a vencer. Serve para o DP e a gerência verem o que está parado, sem mexer nos registros.",
  passos: [
    "Olhe os números no alto: “Exames pendentes”, “Agendamentos próximos”, “Exames realizados”, “Exames vencidos” e “A vencer”.",
    "Toque num deles para abrir a lista com a data, o colaborador, o tipo, o prestador e o status.",
    "Toque de novo no mesmo número para fechar a lista, ou em outro para trocar.",
    "Para agendar, registrar o resultado ou receber o ASO, toque em “Abrir o lançamento de exames”.",
  ],
  dicas: [
    "Exames pendentes são os que ainda não têm data e hora de agendamento.",
    "Agendamentos próximos são os agendados para hoje ou para os dias seguintes, do mais perto ao mais longe.",
    "Exames realizados são os marcados como Realizado ou com o resultado APTO ou NÃO APTO registrado.",
    "Exames cancelados não entram em nenhum dos quadros.",
    "Vencidos e A vencer contam pessoas ativas e em admissão pelo exame que vale; o prazo é o aviso de exames, nos Parâmetros de DES - Exames Ocupacionais.",
    "A tela só consulta: os números saem dos mesmos registros de DES - Exames Ocupacionais.",
    "Sem a permissão “Dado de saúde” na conta, os exames não chegam a esta tela e os números ficam zerados.",
  ],
  ligadas: ["exames", "cadastro-colaborador"],
};
