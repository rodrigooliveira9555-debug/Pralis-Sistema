import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "admissao",
  nome: "DES - Admissão / Contratação",
  rota: "#/saidas-despesas/lancamentos-colaboradores/admission",
  vistas: [{ id: "admission-view" }],
  serve:
    "Checklist da admissão de cada pessoa: mostra o que já foi feito e o que falta, do Cadastro Simples até o colaborador ativado. O DP define quem responde por cada pendência, o prazo e uma observação.",
  passos: [
    "No alto, o Resumo mostra as admissões em aberto, os itens sem responsável, os prazos vencidos, o período de teste aguardando decisão e quem está pronto para ativar.",
    "Escolha a pessoa no campo Colaborador, ou toque no olho de uma linha da lista Admissões em aberto.",
    "Com a pessoa escolhida, Andamento mostra a etapa atual e o prazo do período de teste, e a barra mostra quantos itens do checklist já foram feitos.",
    "Confira a tabela da pessoa: as Pendências vêm primeiro (vencidas, depois sem responsável) e os Feitos ou não aplicáveis ficam abaixo.",
    "Toque no lápis do item, preencha Responsável pela pendência, Prazo e Observação e toque em “Salvar”.",
    "Em Capacitação inicial, escolha na Situação Feito, com a data em que foi feito, ou Não aplicável.",
    "Toque no olho do item para abrir a tela de origem (Exames, Período de Teste, Documentos ou Uniformes) e resolver a pendência lá.",
  ],
  dicas: [
    "A situação de cada item vem da tela dele e não se muda aqui; só a Capacitação inicial e o Uniforme do cargo (como Não aplicável) aceitam marcação do DP.",
    "Não aplicável exige escrever o motivo na Observação.",
    "Pendência sem dono mostra o selo vermelho Sem responsável, e item com prazo vencido deixa a linha destacada e escrito vencido ao lado do prazo.",
    "Na lista Admissões em aberto, o campo Mostrar filtra só quem tem prazo vencido ou item sem responsável.",
    "Selo verde é feito, amarelo é pendente ou em andamento, vermelho é bloqueado ou pede atenção; sem cor, não se aplica.",
    "Admissão regularizada é diferente de Cadastro Completo e não trava a ativação; ativar continua em DES - Cadastro Colaborador.",
    "Só quem tem permissão de editar colaboradores vê e grava o checklist, e no Responsável aparecem só contas ativas da empresa.",
    "Sem acesso a dado de saúde, o item Exame Admissional APTO aparece como Sem acesso a dado de saúde.",
  ],
  ligadas: ["simples-colaborador", "exames", "periodo-teste", "completo-colaborador", "cadastro-colaborador"],
};
