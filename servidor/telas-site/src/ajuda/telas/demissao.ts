import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "demissao",
  nome: "DES - Demissão / Desligamento",
  rota: "#/saidas-despesas/lancamentos-colaboradores/dismissal",
  vistas: [{ id: "dismissal-view" }],
  serve:
    "Único lugar para iniciar, concluir e cancelar o desligamento de um colaborador. Traz também o checklist da demissão: exame demissional, uniformes, crachá, chave e EPI, patrimônio, lançamentos e dados da rescisão, com responsável e prazo.",
  passos: [
    "A tela tem duas abas: Em aberto e Por pessoa. Em aberto, o Resumo mostra os desligamentos em andamento, o exame demissional pendente, quem ainda tem uniforme ou crachá, chave e EPI a devolver, os concluídos com checklist em aberto, os itens sem responsável e os prazos vencidos.",
    "Toque na pessoa na lista Desligamentos em aberto, ou vá à aba Por pessoa e escolha no campo Colaborador.",
    "Com a pessoa escolhida, Situação mostra o exame demissional e as peças de uniforme que ela ainda tem a devolver, por peça.",
    "Toque em “Iniciar desligamento” e confirme; a pessoa continua ativa enquanto o desligamento está em andamento.",
    "Toque em “Exame Demissional” para lançar o exame na tela de Exames Ocupacionais.",
    "Em Crachá, chave e EPI, toque em “Lançar item a devolver” para cada item da empresa que a pessoa tem fora do DES - Uniformes; na devolução, toque no item e marque Devolvido, com a data, ou Não devolvido, com o motivo.",
    "Toque em cada item do checklist para definir Responsável pela pendência, Prazo e Observação; em Patrimônio devolvido, Lançamentos conferidos e Dados da rescisão ao contador, marque também Feito, com a data, ou Não aplicável.",
    "Toque em “Concluir desligamento”, informe a Data do desligamento e as Observações e confirme em “Concluir Desligamento”.",
    "Se o desligamento não vai acontecer, toque em “Cancelar desligamento” e confirme.",
  ],
  dicas: [
    "Iniciar não inativa ninguém: só a conclusão pelo DP marca a pessoa como inativa. Nada é excluído; cadastro, documentos, exames, ocorrências, uniformes e histórico ficam guardados.",
    "Só colaboradores ativos podem iniciar o desligamento.",
    "O checklist não impede a conclusão. Sem exame demissional APTO ou com item em aberto, a janela lista as pendências e só conclui com a caixa “Estou ciente e o DP analisou esta situação.” marcada.",
    "A data do desligamento não pode ser anterior ao dia em que o desligamento foi iniciado.",
    "Cancelar mantém o colaborador ativo, e os exames já registrados continuam no histórico.",
    "O checklist só pode ser editado depois de iniciar o desligamento; quem já foi desligado continua na tela até os itens da rescisão fecharem.",
    "Crachá, chave e EPI devolvidos sai da lista lançada nesta tela: fica feito quando todos os itens estão devolvidos ou não devolvidos com o motivo. Se a pessoa não tinha nenhum, marque o item como Não aplicável. O sistema não decide desconto.",
    "Item lançado por engano sai da lista em “Retirar … da lista”, na janela do item, enquanto estiver a devolver; a retirada fica registrada.",
    "Uniformes devolvidos vem da tela de Uniformes e mostra quantas peças ainda estão com o colaborador; sem acesso a dado de saúde, o item Exame Demissional aparece bloqueado.",
  ],
  ligadas: ["cadastro-colaborador", "exames", "uniformes-entrega"],
};
