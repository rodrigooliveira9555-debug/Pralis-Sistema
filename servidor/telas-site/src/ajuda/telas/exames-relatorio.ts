import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "exames-relatorio",
  nome: "DES - Exames Ocupacionais (relatório)",
  rota: "#/saidas-despesas/relatorios/exams-report",
  vistas: [{ id: "exams-report-view" }],
  serve:
    "Mostra num relance como estão os exames ocupacionais: quantos faltam agendar, quantos estão marcados para os próximos dias e quantos já foram realizados. Serve para o DP e a gerência verem o que está parado, sem mexer nos registros.",
  passos: [
    "Olhe os três números no alto: “Exames pendentes”, “Agendamentos próximos” e “Exames realizados”.",
    "Toque num deles para abrir a lista com a data, o colaborador, o tipo, o prestador e o status.",
    "Toque de novo no mesmo número para fechar a lista, ou em outro para trocar.",
    "Para agendar, registrar o resultado ou receber o ASO, vá a DES - Exames Ocupacionais, em Lançamentos Colaboradores.",
  ],
  dicas: [
    "Exames pendentes são os que ainda não têm data e hora de agendamento.",
    "Agendamentos próximos são os agendados para hoje ou para os dias seguintes, do mais perto ao mais longe.",
    "Exames realizados são os marcados como Realizado ou com o resultado APTO ou NÃO APTO registrado.",
    "Exames cancelados não entram em nenhum dos três quadros.",
    "A tela só consulta: os números saem dos mesmos registros de DES - Exames Ocupacionais.",
    "Sem a permissão “Dado de saúde” na conta, os exames não chegam a esta tela e os números ficam zerados.",
  ],
  ligadas: ["exames", "cadastro-colaborador"],
};
