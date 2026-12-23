import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "despesas-colaboradores",
  nome: "DES - Despesas Colaboradores",
  rota: "#/saidas-despesas/lancamentos-colaboradores/despesas-colaboradores",
  vistas: [{ id: "despesas-colaboradores" }],
  serve:
    "Mostra as despesas de cada colaborador, mês a mês: hora extra, vale, adiantamento e tudo o que foi lançado em DES - Despesas com ele como credor. Daqui também sai a despesa nova, com o colaborador já escolhido.",
  passos: [
    "Escolha a pessoa no campo Colaborador.",
    "Use as setas ao lado do mês para ir para o mês anterior ou o próximo; a lista segue o vencimento da despesa.",
    "Toque em “Nova despesa” para abrir a janela de DES - Despesas com o credor Colaborador já preenchido; digite o valor, as datas e a observação e salve.",
    "Toque numa linha para abrir e editar a despesa; ao salvar, a lista do mês é lida de novo.",
  ],
  dicas: [
    "A hora extra entra como despesa com o valor já calculado: o sistema não faz a conta da hora extra.",
    "Atestado, falta e advertência não são despesa: ficam em DES - Ocorrências.",
    "Candidatos e desligados também aparecem na lista, para o exame admissional e a rescisão; cadastro cancelado não recebe despesa.",
    "Em DES - Despesas, o credor Colaborador é gravado; o credor Fornecedor ainda não.",
    "Só quem tem acesso ao DP vê de quem é cada despesa e liga a despesa a um colaborador; nas listas de Despesas, os outros veem só que ela é de um colaborador.",
  ],
  ligadas: ["cadastro-colaborador", "ocorrencias"],
};
