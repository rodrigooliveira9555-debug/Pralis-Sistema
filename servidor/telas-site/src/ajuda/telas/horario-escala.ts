import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "horario-escala",
  nome: "DES - Horário / Escala",
  rota: "#/saidas-despesas/cadastros-geral-colaboradores/jornada-shifts",
  vistas: [{ id: "jornada-shifts-view" }],
  serve:
    "Aqui ficam os modelos de horário de trabalho da padaria: a escala, os dias, a entrada, o intervalo e a carga da semana. O DP cria o modelo uma vez e depois liga ele ao cargo de cada setor no Organograma Multifuncional, e quem ocupa o cargo passa a seguir esse horário.",
  passos: [
    "Toque em “Novo Horário / Escala” para criar um modelo, ou na seta da linha e em “Editar” para mudar um que já existe.",
    "Escolha a escala (5x2, 4x3 ou 12x36) e marque os dias de trabalho; os dias de folga aparecem sozinhos.",
    "Informe a carga horária por semana ou por dia; a outra é calculada.",
    "Preencha a entrada, a duração do intervalo e o início do intervalo; o fim do intervalo e a saída são calculados.",
    "Se algum dia for diferente, como o sábado só de manhã, toque em “Adicionar dia diferente” e informe o horário e as horas desse dia.",
    "Responda em Domingo e feriado se trabalha no domingo e nos feriados e se há compensação, e toque em “Salvar”.",
  ],
  dicas: [
    "O nome do horário se monta sozinho com a escala, a entrada e a saída, o almoço, os dias e a carga; não se digita, e o sistema não deixa salvar dois horários iguais.",
    "A carga vai até 42 horas por semana. Acima de 6 horas de trabalho no dia o intervalo é obrigatório, e ele precisa começar no máximo 6 horas depois da entrada e terminar no máximo 6 horas antes da saída.",
    "A escala 6x1 não vale mais: horário antigo que não cabe nas regras aparece com “Revisar” no começo do resumo até alguém corrigir.",
    "Os avisos da CLT na janela, como mais de 8 ou 10 horas no dia, descanso menor que 11 horas entre um dia e outro ou mais de 44 horas na semana, só avisam e não impedem de salvar.",
    "No 12x36 os dias da semana não se marcam, porque mudam de uma semana para outra.",
    "Mudar um horário que já tem colaboradores vale para todos a partir de agora; o histórico guarda o anterior e o intervalo individual de cada um não muda.",
    "Horário não se apaga: “Desativar” tira ele das escolhas novas, e quem já estava vinculado continua com ele até receber outro.",
    "Cada horário mostra a semana de segunda a domingo com a régua das 24 horas: o trabalho em âmbar, o intervalo como vão, a folga tracejada e o dia com horário próprio com borda; o 12x36 aparece como um plantão só.",
    "No topo, o “Resumo” conta os horários ativos por escala, os colaboradores vinculados e os horários que pedem revisão.",
  ],
  ligadas: ["organograma", "ficha-cargos", "quadro-lotacao", "mapa-loja", "ponto"],
};
