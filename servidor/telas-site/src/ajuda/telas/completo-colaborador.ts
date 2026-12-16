import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "completo-colaborador",
  nome: "DES - Completo Colaborador C/Dependente",
  rota: "#/saidas-despesas/cadastros-geral-colaboradores/form",
  vistas: [{ id: "cadastro-completo" }],
  serve:
    "Etapa da admissão que vem depois do Exame Admissional APTO e do Período de Teste aprovado: dados pessoais, endereço e contato, outros documentos e dependentes. Com ela concluída, o DP pode ativar o colaborador.",
  passos: [
    "No alto, o Resumo mostra quem está pronto para o Cadastro Completo, quem ainda espera o período de teste e quem já concluiu e só falta ativar.",
    "Toque na linha do candidato na lista Colaboradores para abrir o cadastro dele; nome, CPF, nascimento e contato já vêm do Cadastro Simples.",
    "Se preferir, escolha a pessoa no campo Colaborador do Cadastro Simples (opcional); só aparecem quem tem Exame Admissional APTO e Período de Teste aprovado.",
    "O cadastro vai em seis etapas, uma de cada vez; o cartão no alto mostra em qual você está e quanto falta.",
    "Em Identificação, fotografe o documento de identificação se quiser e preencha nome, CPF, nascimento, sexo, estado civil e raça/cor. Em Origem e família vêm a nacionalidade, a naturalidade, a escolaridade e o nome da mãe.",
    "Toque em “Avançar” para seguir: com algum campo com asterisco vazio ou inválido, a etapa não passa e diz o que falta. Depois vêm Endereço e contato e Outros documentos.",
    "Em Dependentes, responda Você tem dependentes? e use “+ Adicionar dependente” para cada um, marcando para que ele é informado (Imposto de renda, Salário-família, Plano de saúde, Auxílio-creche).",
    "Em Revisar e salvar, confira o que foi preenchido em cada etapa (“Editar” volta à etapa) e toque em “Salvar”: o cadastro fica gravado e o próximo passo é a ativação pelo DP em DES - Cadastro Colaborador.",
  ],
  dicas: [
    "Os dados ficam gravados protegidos e só quem edita colaboradores vê. Fotos e arquivos anexados ainda não ficam guardados depois que a página é fechada.",
    "Campos com asterisco são obrigatórios: com algum vazio ou inválido, o cadastro não é gravado e a tela volta à etapa do campo.",
    "“Cancelar” volta à lista sem gravar.",
    "Pelo “Novo Colaborador”, sem escolher a pessoa, um CPF novo cria o candidato. Se o CPF já tem cadastro, nada é gravado e o sistema pergunta se deve completar o cadastro daquela pessoa, sem criar outra.",
    "O CPF aqui tem de ser o mesmo do Cadastro Simples; para corrigir o número, use o Cadastro Simples.",
    "A data de nascimento informada aqui passa a valer para a pessoa em todo o sistema.",
    "A lista mostra quem já está liberado para esta etapa ou já a fez, com a coluna Cadastro completo em Concluído ou Pendente.",
    "O link do Cadastro Completo gerado no Acompanhamento ou no Período de Teste é demonstrativo: só funciona no navegador em que foi gerado.",
  ],
  ligadas: ["simples-colaborador", "periodo-teste", "cadastro-colaborador", "exames", "admissao"],
};
