import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "exames",
  nome: "DES - Emissão da Guia",
  rota: "#/saidas-despesas/lancamentos-colaboradores/exams",
  vistas: [{ id: "exams-view" }],
  serve:
    "Aqui o DP prepara a guia de encaminhamento do exame ocupacional (admissional, periódico, retorno ao trabalho, mudança de riscos ocupacionais e demissional) e manda para o colaborador. O resultado e o ASO são registrados em DES - Resultado de Exames.",
  passos: [
    "A lista mostra as guias que ainda esperam resultado e as canceladas.",
    "Toque em “Lançamento de Exame Ocupacional”, ou no + do cabeçalho, para abrir a guia. Ela vem em cinco etapas, uma por vez, com o cartão de etapas no alto: Quem e qual exame, Empresa, Clínica e horário, Responsável e Revisar e enviar.",
    "Na etapa 1, escolha o colaborador e o tipo de exame; os dados da pessoa vêm do cadastro e só aparecem em “Conferir dados da pessoa”. “Avançar” só passa quando a etapa está certa e diz o que falta.",
    "Na etapa 3, escolha o prestador, o endereço, o dia, a hora e o status do agendamento. Se os exames têm uma clínica só no cadastro, ela já vem escolhida.",
    "Na revisão, confira cada bloco (“Editar” leva à etapa) e toque em “Salvar”, ou em “Salvar e enviar” para salvar e abrir o e-mail, o WhatsApp ou o SMS com a mensagem pronta. “Ver a guia como vai sair” mostra a guia.",
    "Na lista, toque no exame para abri-lo: ali estão “Editar exame”, o envio por WhatsApp e “Excluir exame”; “Registrar resultado” leva a DES - Resultado de Exames.",
    "Na lista, use Buscar e, em “Filtrar por tipo e andamento”, o Tipo e o Andamento; “Limpar os filtros” volta a lista inteira.",
  ],
  dicas: [
    "O preparatório de cada exame entra na guia e na mensagem; ele é escrito em DES - Tipos de Exame.",
    "Os exames complementares sugeridos vêm da vaga da pessoa ou do cargo dela (DES - Tipos de Exame, aba Por cargo). “Adicionar opção” cadastra o exame novo lá.",
    "Nada é enviado sozinho: o aplicativo abre com a mensagem e você confirma o envio. CPF e RG não entram na mensagem.",
    "Para marcar como Agendado é preciso informar dia e hora.",
    "O exame admissional é só para candidato com o Cadastro Simples OK, e cada pessoa tem um admissional APTO só.",
    "Quem não tem a permissão “Dado de saúde” na conta não vê os exames; ela é ligada em Configurações › Usuários › Pessoas com Acesso.",
  ],
  ligadas: ["exames-resultado", "tipos-exame", "exames-relatorio", "simples-colaborador"],
};
