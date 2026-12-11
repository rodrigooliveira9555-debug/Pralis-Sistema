import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "simples-colaborador",
  nome: "DES - Simples Colaborador",
  rota: "#/saidas-despesas/cadastros-geral-colaboradores/simple",
  vistas: [{ id: "cadastro-simples" }],
  serve:
    "Primeira etapa da admissão: o DP cadastra o candidato com nome, CPF, WhatsApp, data de nascimento, turno e posto. A tela abre na lista de candidatos em admissão, mostrando em que etapa cada um está.",
  passos: [
    "No alto, Etapas da admissão mostra quantos candidatos estão em cada etapa e quem pede o DP; “Abrir” leva à tela da etapa.",
    "Toque em “Novo Colaborador” para começar um cadastro, ou toque na linha de um candidato da lista para abrir o dele.",
    "Se quiser, fotografe ou escolha a foto do RG, do CPF ou da CNH em Foto do documento: nome, CPF e data de nascimento são preenchidos sozinhos, e você confere antes de salvar.",
    "Preencha Nome completo, CPF, WhatsApp, Data de nascimento e Turno; o E-mail é opcional.",
    "Escolha o Posto (cargo, horário e lugar do Organograma) ou deixe “Sem posto (banco de reservas)”.",
    "Toque em “Salvar Cadastro” e confirme: a etapa fica concluída e o candidato passa a aparecer no Exame Admissional.",
    "Pela seta da linha na lista, siga para a próxima etapa (Exame Admissional ou Período de Teste) ou toque em Ver acompanhamento.",
  ],
  dicas: [
    "Um CPF, uma pessoa: se o CPF já tem cadastro, aparece o aviso “Já existe cadastro com este CPF” com o botão “Abrir cadastro existente”, em vez de criar outro.",
    "O CPF só pode ser corrigido enquanto a pessoa é candidata; depois de ativada, o campo fica travado.",
    "Cada pessoa ocupa um posto por vez. Trocar o posto vale a partir de hoje e encerra o anterior, e o histórico fica guardado.",
    "O WhatsApp precisa de DDD e número, como (32) 99999-9999, e a data de nascimento não pode ser futura.",
    "Só quem tem permissão de editar colaboradores, ou o administrador, consegue salvar; os demais só consultam.",
    "Ninguém é excluído pela lista. Cancelar com alterações não salvas pergunta antes de descartar, e nenhum cadastro salvo é apagado.",
    "Se outro aparelho mudou o mesmo cadastro, o sistema avisa para fechar e abrir de novo antes de gravar.",
  ],
  ligadas: ["exames", "periodo-teste", "cadastro-colaborador", "organograma", "admissao"],
};
