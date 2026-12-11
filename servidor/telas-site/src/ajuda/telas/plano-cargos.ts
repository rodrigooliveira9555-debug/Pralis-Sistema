import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "plano-cargos",
  nome: "DES - Plano de Cargos",
  rota: "#/saidas-despesas/cadastros-geral-colaboradores/plano-cargos",
  vistas: [{ id: "plano-cargos-view" }],
  serve:
    "Monta as carreiras da padaria em degraus (ex.: Padeiro I, Padeiro II, Padeiro III), cada degrau sendo um cargo do cadastro, com a faixa de salário de referência e a regra para subir. Mostra também quem já pode subir de degrau. Serve ao DP para planejar promoções sem mexer em salário por conta.",
  passos: [
    "Toque em “Nova carreira” e preencha o nome da carreira e, se quiser, a observação.",
    "Escolha o cargo do 1º degrau, a entrada da carreira, e use “Incluir degrau” para cada degrau seguinte, na ordem.",
    "Em cada degrau, se quiser, preencha a faixa mínima e a faixa máxima de salário de referência.",
    "Do 2º degrau em diante, defina a regra para chegar: meses mínimos no degrau anterior, treinamentos exigidos e nota mínima nos treinamentos.",
    "Salve e confira a tabela da carreira: Degrau, Cargo, Salário hoje, Faixa, Para chegar e Pessoas.",
    "Em “Quem pode subir”, busque por pessoa, carreira ou cargo e veja o que falta para cada um.",
    "Para promover quem cumpre a regra, toque no lápis da linha: abre o Cadastro Simples da pessoa para trocar o posto.",
  ],
  dicas: [
    "Nada aqui muda salário: o salário de cada degrau é o do cargo, definido na DES - Atualização Salários Dissídio Coletivo.",
    "A faixa só avisa (“Salário abaixo da faixa” ou “Salário acima da faixa”); não bloqueia nada.",
    "A lista de quem pode subir é só sugestão: a pessoa sobe quando o posto é trocado no Cadastro Simples, e depois é preciso avisar o DP da ConPlus da mudança de cargo.",
    "Um cargo só pode estar em uma carreira ativa, e não pode haver duas carreiras ativas com o mesmo nome.",
    "O 1º degrau não tem regra para subir; a nota mínima só vale junto com treinamento exigido; são no máximo 10 degraus.",
    "Os meses no degrau contam pelo posto: postos seguidos do mesmo cargo somam. Se o setor da pessoa não tem posto livre do próximo cargo, a tela só avisa.",
    "Carreira não se apaga: em “Situação”, escolha “Desativada” e o histórico fica. Ver e mudar esta tela é do administrador e de quem tem “Editar cargos e salários do DP”.",
    "Cada carreira aparece como uma escada de degraus numerados, com o salário de hoje, a faixa, a regra para chegar e quem está em cada degrau.",
    "No topo, o “Resumo” conta carreiras, cargos fora de carreira, salários fora da faixa e quem já cumpre a regra para subir.",
  ],
  ligadas: ["cargos", "dissidio", "capacitacao", "simples-colaborador"],
};
