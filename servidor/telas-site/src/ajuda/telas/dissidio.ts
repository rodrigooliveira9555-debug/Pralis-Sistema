import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "dissidio",
  nome: "DES - Atualização Salários Dissídio Coletivo",
  rota: "#/saidas-despesas/cadastros-geral-colaboradores/salary-update",
  vistas: [{ id: "salary-view" }],
  serve:
    "Aqui o DP registra o novo salário de cada cargo quando sai o dissídio ou outro reajuste, com a data em que ele começa a valer. É desta tela que vem o salário mostrado em DES - Cargos C/Salários e no DES - Plano de Cargos.",
  passos: [
    "Confira a convenção aplicável e os valores antes de começar.",
    "Preencha o “Início da vigência”, a data em que os novos salários passam a valer.",
    "Em “Novo salário por cargo”, digite o valor de cada cargo que muda, em reais e centavos (ex.: 1.759,74).",
    "Aperte Enter para confirmar o valor e pular para o próximo cargo; no último, o Enter leva ao “Salvar atualização”.",
    "Toque em “Salvar atualização” e confira a mensagem com quantos cargos foram atualizados e a partir de quando.",
    "Veja em “Atualizações registradas” a data, os cargos e os valores de cada atualização gravada.",
  ],
  dicas: [
    "Cargo deixado em branco continua com o salário que já tinha.",
    "Depois de gravada, a atualização não muda, e não pode haver duas atualizações com o mesmo início: escolha outra data.",
    "Início antes de hoje é retroativo: o sistema pergunta antes de gravar e lembra de conferir a folha dos meses desde essa data.",
    "Se já existe uma atualização com data depois da escolhida, o sistema avisa: ela continua valendo da data dela em diante.",
    "Salário menor que o que vale na data é bloqueado (redução de salário não é permitida, CF art. 7º, VI): o aviso diz qual cargo e o campo fica marcado.",
    "No DES - Plano de Cargos, o degrau cujo salário sair da faixa de referência ganha um aviso.",
    "Atualização com início no futuro só passa a aparecer no cargo quando a data chega.",
    "Os salários são dado protegido: o sistema só os entrega e guarda para o administrador e para quem tem a permissão “Editar cargos e salários do DP”.",
    "No topo, o “Resumo” mostra a última atualização, a próxima já agendada, os cargos nunca atualizados e os sem salário.",
    "“Aplicar um percentual a todos (%)” e “Preencher os campos” preenchem só os campos vazios com o salário vigente na data de início mais o percentual, arredondado em centavos; nada é gravado sem o “Salvar atualização”.",
    "A “Prévia da atualização” mostra de quanto para quanto vai cada cargo; redução contra o salário vigente aparece em âmbar e o Salvar recusa.",
  ],
  ligadas: ["cargos", "plano-cargos"],
};
