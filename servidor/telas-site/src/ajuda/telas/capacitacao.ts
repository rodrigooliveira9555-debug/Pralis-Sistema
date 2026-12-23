import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "capacitacao",
  nome: "DES - Capacitação / Desenvolvimento",
  rota: "#/saidas-despesas/lancamentos-colaboradores/capacitacao",
  vistas: [{ id: "capacitacao-view" }],
  serve:
    "Aqui o DP cadastra os treinamentos da equipe, cada um com o link do vídeo e um quiz de múltipla escolha. Depois registra quem fez, quando e com que nota, e a nota fica guardada na pasta do colaborador.",
  passos: [
    "Toque em “Novo treinamento” e preencha o título, o link do vídeo e, se quiser, a descrição.",
    "Marque para quais cargos é o treinamento; sem nenhum marcado, ele vale para todos.",
    "Monte o quiz com “Incluir pergunta”: escreva o texto de cada pergunta, preencha as alternativas, escolha a alternativa certa e salve.",
    "Para registrar quem fez, toque em “Lançar quem fez” e escolha o colaborador, o treinamento e a data em que fez.",
    "Peça para a pessoa abrir o vídeo pelo link da janela, assistir e responder todas as perguntas ali mesmo, no aparelho, e salve.",
    "No alto, o Resumo mostra os treinamentos ativos, quantas pessoas já fizeram, quantos treinamentos do cargo ainda faltam e a nota média.",
    "Em Treinamentos, filtre por cargo ou situação; a coluna Quem fez mostra, dos colaboradores ativos do cargo, quantos já fizeram (por exemplo 2 de 5).",
    "Em Quem falta, veja cada colaborador com o que ainda não fez e toque no botão da linha para lançar já com a pessoa e o treinamento escolhidos.",
    "Em Quem fez, busque pela pessoa ou pelo treinamento e use o botão da linha para ver as respostas de cada um.",
  ],
  dicas: [
    "Quem corrige é o sistema: a nota vai de 0 a 100 e mostra os acertos, por exemplo 80 (4 de 5); a alternativa certa não aparece antes de gravar.",
    "Não existe nota mínima: o quiz só registra, nada é aprovado ou reprovado e cada nova tentativa vira um registro novo.",
    "O treinamento feito aparece na seção Capacitação da pasta do colaborador e pode ser exigido nos degraus do Plano de Cargos.",
    "Só se lança treinamento para colaborador ativo ou candidato, com a data até hoje, e só treinamentos ativos aparecem para lançar.",
    "Quem deve fazer é o colaborador ativo cujo posto é de um cargo do treinamento; treinamento inativo não entra em Quem falta. A nota média usa a última nota de cada pessoa.",
    "Treinamento não se apaga: na edição, mude a Situação para Inativo.",
    "O vídeo é só o link (YouTube, Google Drive…), começando com https://; enviar o arquivo do vídeo ainda não é possível.",
    "Cadastrar e lançar treinamentos é de quem edita pessoas; quem só vê pessoas consulta a tela.",
  ],
  ligadas: ["cadastro-colaborador", "plano-cargos", "cargos"],
};
