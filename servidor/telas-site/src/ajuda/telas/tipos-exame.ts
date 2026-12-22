import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "tipos-exame",
  nome: "DES - Tipos de Exame",
  rota: "#/saidas-despesas/cadastros-geral-colaboradores/exam-types",
  vistas: [{ id: "exam-types-view" }],
  serve:
    "Aqui o DP cadastra os exames ocupacionais, com o código do eSocial, o preparatório e a clínica de cada um. Também define, por cargo, de quantos em quantos meses é o exame periódico e quais exames complementares a guia já traz marcados.",
  passos: [
    "Na aba Tipos de exame, toque num exame para preencher o código do eSocial, o preparatório e a clínica.",
    "Toque em “Novo tipo de exame” para cadastrar um exame complementar que não está na lista.",
    "Para tirar um exame das guias novas, abra-o e desmarque “Ativo”; em Mostrar, escolha Desativados para reativar.",
    "Toque em “Clínicas” para cadastrar a clínica e os endereços dela; o Voltar traz de volta para cá.",
    "Na aba Por cargo, toque no lápis do cargo para definir o periódico, de 1 a 60 meses, e os exames complementares sugeridos.",
  ],
  dicas: [
    "O preparatório vai na guia e na mensagem para o colaborador, no lugar de cada exame.",
    "O código do eSocial e o preparatório são digitados pelo DP: o sistema não preenche nenhum dos dois.",
    "Quando os exames da guia têm uma clínica só no cadastro, a guia já vem com ela escolhida.",
    "Os cinco tipos da guia (admissional, periódico, retorno ao trabalho, mudança de riscos ocupacionais e demissional) não mudam de nome nem são desativados.",
    "Mudar o nome de um exame muda também nos exames por cargo e por vaga; as guias já lançadas ficam com o nome da época.",
    "Quem decide os exames é o PCMSO e o médico: a sugestão do cargo vem marcada na guia e o DP muda o que quiser.",
  ],
  ligadas: ["exames", "exames-resultado", "ficha-cargos"],
};
