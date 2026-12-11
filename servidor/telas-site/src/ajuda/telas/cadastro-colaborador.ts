import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "cadastro-colaborador",
  nome: "DES - Cadastro Colaborador",
  rota: "#/saidas-despesas/relatorios/collaborators",
  vistas: [{ id: "collaborators-view" }],
  serve:
    "Central do DP para consultar cada colaborador: a lista de ativos e inativos, o acompanhamento da admissão dos candidatos e a ficha individual com exames, ocorrências, uniformes, avaliações e histórico. É aqui que o DP ativa o colaborador no fim da admissão.",
  passos: [
    "Na aba Colaboradores, procure a pessoa em Buscar por nome; os ativos aparecem primeiro.",
    "Toque no nome, ou no ícone “Visualizar Colaborador”, para abrir a ficha individual.",
    "Na aba Acompanhamento da admissão, escolha o Candidato para ver as etapas, a próxima ação e o botão dela, como “Agendar Exame Admissional” ou “Gerar Link de Cadastro Completo”.",
    "Com todas as etapas cumpridas, toque em “Ativar Colaborador” e confirme.",
    "Na ficha de quem já está registrado, use “Registrar Ocorrência”, “Registrar Uniforme” ou “Agendar Exame”.",
    "Para desligar, toque em “Desligar colaborador” na ficha ou no ícone da linha: o sistema leva para DES - Demissão / Desligamento.",
    "Toque em “← Voltar à lista” para sair da ficha.",
  ],
  dicas: [
    "Só ativa quem tem Exame Admissional APTO, Período de Teste aprovado e Cadastro Completo concluído; se faltar algo, o sistema diz o que falta.",
    "Ao ativar, a pessoa passa a constar como colaborador ativo e fica disponível em Ocorrências e Uniformes.",
    "Na lista Colaboradores entram ativos, inativos e candidatos prontos para ativar; os candidatos em andamento ficam no Acompanhamento da admissão.",
    "O desligamento não é feito aqui: iniciar, concluir e cancelar ficam só em DES - Demissão / Desligamento. Enquanto ele corre, a pessoa mostra o selo amarelo Desligamento em andamento.",
    "Reativar um inativo pede confirmação e mantém todo o histórico.",
    "Os exames só aparecem para quem tem acesso a dado de saúde, e os dados do Cadastro Completo na ficha só para quem edita colaboradores.",
    "No acompanhamento, selo verde é etapa concluída, amarelo é pendente ou em andamento e vermelho é etapa bloqueada, não aprovada ou que pede atenção.",
  ],
  ligadas: ["simples-colaborador", "completo-colaborador", "periodo-teste", "demissao", "exames"],
};
