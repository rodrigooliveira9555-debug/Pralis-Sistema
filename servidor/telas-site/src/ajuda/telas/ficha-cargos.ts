import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "ficha-cargos",
  nome: "DES - Ficha de Cargos",
  rota: "#/saidas-despesas/cadastros-geral-colaboradores/job-profiles",
  vistas: [{ id: "job-profiles-view" }],
  serve:
    "Reúne o que cada cargo exige e entrega: exigências por área, principal função, autonomia e a ficha completa com atividades, qualidade, indicadores e setores. A ficha pode valer para o cargo inteiro ou ser própria de uma vaga (um posto do cargo num lugar e horário). Dela saem a rotina de todo dia na Agenda e, na vaga, os exames e o uniforme próprios.",
  passos: [
    "Escolha a “Área” do quadro, toque em “+ Vincular cargo” e em “+ Adicionar exigência”, e marque nas caixas em quais cargos cada exigência vale.",
    "Toque no nome do cargo para abrir a ficha e use “Preencher ficha do cargo” (ou “Editar ficha do cargo”) para preencher atividades e marcar as áreas e setores do cargo.",
    "A ficha do cargo abre em etapas, uma de cada vez: Identificação, Contratação e horários, Atividades, Respeito e qualidade, Premiações, benefícios e carreira, Salário e locais. Use “Avançar” e, no fim, confira em Revisar e salvar (“Editar” volta à etapa) e toque em “Salvar ficha”. Editando uma ficha que já existe, o “Salvar ficha” aparece em todas as etapas.",
    "Em “Atividades sugeridas pelas etapas”, toque em “Incluir nas atividades primárias” só no que este cargo faz de verdade.",
    "Em “Rotina do setor na Agenda”, toque em “Levar para a Agenda” para as atividades primárias virarem a rotina de todo dia; depois de mudar a ficha, use “Atualizar na Agenda”.",
    "Para uma vaga diferente, escolha “Vaga: …” em “Ficha de”, toque em “Criar ficha da vaga” e marque como “Próprio desta vaga” só o que muda ali.",
    "Na vaga, use “Levar para a Agenda” em “Rotina desta vaga na Agenda”, “Definir exames desta vaga” e “Definir uniforme desta vaga” quando forem diferentes do cargo.",
    "Use “Imprimir ficha” ou “Imprimir ficha da vaga” para ter a ficha no papel, e “Replicar para outras vagas” quando a ficha da vaga servir para outras do mesmo cargo.",
  ],
  dicas: [
    "Na vaga, o item próprio substitui o do cargo, não soma. Cada linha mostra a origem: Da vaga, Do cargo ou Do posto; salário, CBO, carreira, líderes e exigências são sempre do cargo.",
    "Só as atividades primárias vão para a Agenda, todo dia e sem hora, na lista “Rotina do setor”; cada pessoa marca as atividades na sua cópia, com foto ou arquivo de prova.",
    "Nada vai sozinho para a Agenda: se a ficha mudar, o setor aparece como “Na Agenda, mas a ficha mudou depois: atualize”. Ficha desativada não leva, e o bloco diz se falta setor ou atividade primária.",
    "O bloco mostra em quantos setores a rotina está na Agenda, quantas pessoas recebem e um selo por setor (Em dia, Desatualizada, Fora da Agenda); “Ver as atividades da rotina” lista o que vai e “Abrir a Agenda” leva à lista Rotina do setor.",
    "A linha “Hoje” diz quantas pessoas já concluíram a rotina do dia; toque nela para ver cada pessoa: Feita, Em andamento, Não começou ou Atrasada desde o dia que ficou para trás.",
    "Levar, atualizar ou tirar a rotina é de quem edita pessoas, e “Tirar da Agenda” pede confirmação. Setor dentro de outro também marcado recebe pela rotina do de cima, uma vez só.",
    "Quem está numa vaga com rotina própria recebe só a da vaga e deixa de receber a do cargo naquele setor; tirar a da vaga da Agenda devolve a do cargo.",
    "Exames da vaga: gravar ou “Usar os do cargo” recalcula o vencimento dos exames APTO de quem está no posto. O uniforme da vaga vale no lugar do kit do cargo, no bonequinho e na trava da entrega.",
    "“Desativar ficha” e “Voltar a usar só a do cargo” não apagam: a ficha fica guardada e pode ser reativada. Se o posto mudar de cargo, a ficha própria antiga deixa de valer.",
    "No cargo, o “Índice da ficha” leva a cada seção e mostra “✓ completo” ou quanto falta; embaixo, “O que falta preencher” lista os campos vazios de cada seção.",
  ],
  ligadas: ["cargos", "area-setor", "organograma", "quadro-lotacao", "exames"],
};
