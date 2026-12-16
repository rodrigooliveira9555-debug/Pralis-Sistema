import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "exames",
  nome: "DES - Exames Ocupacionais",
  rota: "#/saidas-despesas/lancamentos-colaboradores/exams",
  vistas: [{ id: "exams-view" }],
  serve:
    "Aqui o DP prepara a guia de encaminhamento do exame ocupacional (admissional, periódico, retorno ao trabalho, mudança de riscos ocupacionais e demissional), acompanha o agendamento e registra o ASO e o resultado. Também define, por cargo, de quantos em quantos meses é o exame periódico e quais exames complementares a guia já traz marcados.",
  passos: [
    "A tela tem três abas: Exames (o que fazer agora e a lista dos exames), Vencimentos (o vencimento de cada pessoa) e Por cargo.",
    "Toque em “Lançamento de Exame Ocupacional”, ou no + do cabeçalho, para abrir a guia. Ela vem em cinco etapas, uma por vez, com o cartão de etapas no alto: Quem e qual exame, Empresa, Clínica e horário, Responsável e Revisar e enviar.",
    "Na etapa 1, escolha o colaborador e o tipo de exame; os dados da pessoa vêm do cadastro e só aparecem em “Conferir dados da pessoa”. “Avançar” só passa quando a etapa está certa e diz o que falta.",
    "Na etapa 3, escolha o prestador, o endereço, o dia, a hora e o status do agendamento.",
    "Na revisão, confira cada bloco (“Editar” leva à etapa) e toque em “Salvar”, ou em “Salvar e enviar” para salvar e abrir o e-mail, o WhatsApp ou o SMS com a mensagem pronta. “Ver a guia como vai sair” mostra a guia.",
    "Na lista, toque no exame para abri-lo: ali estão “Registrar resultado”, “Receber ASO”, “Conferir ASO”, “Editar exame”, o envio por WhatsApp e “Excluir exame”.",
    "Em Para fazer agora, veja os exames vencidos, os que vencem no prazo do aviso e os ASO para conferir; “Ver” abre a aba Vencimentos já filtrada.",
    "Em Vencimentos, toque em “Linha do tempo” para ver todos os exames da pessoa e em “Lançar exame periódico” para abrir a guia já com ela.",
    "Na lista, use Buscar e, em “Filtrar por tipo e andamento”, o Tipo e o Andamento; “Limpar os filtros” volta a lista inteira.",
    "Na aba Por cargo, toque no lápis do cargo para definir o periódico, de 1 a 60 meses, e os exames complementares sugeridos.",
  ],
  dicas: [
    "Em “Parâmetros: Exames ocupacionais”, no fim da tela, fica com quantos dias de antecedência o periódico aparece como a vencer. Mudar cria uma vigência nova, a partir de uma data, e não altera o que já passou; só muda quem tem a permissão “Editar parâmetros do DP”.",
    "Nada é enviado sozinho: o aplicativo abre com a mensagem e você confirma o envio. CPF e RG não entram na mensagem.",
    "Para marcar como Agendado é preciso informar dia e hora; para registrar APTO ou NÃO APTO o status precisa estar Realizado.",
    "O exame admissional é só para candidato com o Cadastro Simples OK, e cada pessoa tem um admissional APTO só.",
    "A aptidão só vale depois que o DP confere o ASO; sem a conferência, ele fica aguardando conferência. No recebimento físico, o médico e o CRM são obrigatórios.",
    "O APTO do admissional libera o Período de Teste ou o link do Cadastro Completo; depois disso esse exame não pode ser excluído nem ter o resultado trocado.",
    "O vencimento é o próximo periódico do ASO ou, sem ele, a periodicidade do cargo; o prazo de “A vencer” é o aviso de exames, nos Parâmetros do fim desta tela. Quem já tem o periódico lançado depois do exame que venceu aparece como Periódico já lançado.",
    "O resultado do demissional não conclui o desligamento: quem conclui é o DP, em DES - Demissão / Desligamento.",
    "Quem não tem a permissão “Dado de saúde” na conta não vê os exames; ela é ligada em Configurações › Usuários › Pessoas com Acesso.",
  ],
  ligadas: ["exames-relatorio", "periodo-teste", "demissao", "simples-colaborador"],
};
