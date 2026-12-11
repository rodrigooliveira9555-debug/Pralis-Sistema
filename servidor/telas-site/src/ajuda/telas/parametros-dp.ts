import type { AjudaDaTela } from "../tipos.ts";

export const AJUDA: AjudaDaTela = {
  id: "parametros-dp",
  nome: "DES - Parâmetros do DP",
  rota: "#/saidas-despesas/cadastros-geral-colaboradores/parametros-dp",
  vistas: [{ id: "parametros-dp" }],
  serve:
    "Guarda os números que as regras do DP usam: tolerância do ponto, prazos de aviso de atraso, falta e atestado, períodos de reincidência, descontos de uniforme e o aviso do exame periódico. Cada valor vale a partir de uma data, então o DP muda a regra sem alterar o que já passou.",
  passos: [
    "Procure o parâmetro no quadro do grupo: Ponto, Aviso de ausência, Reincidência de ocorrências, Uniformes, Exames ocupacionais ou Contrato de experiência.",
    "Toque na linha do parâmetro para abrir a janela com a explicação, a fonte e o “Histórico”.",
    "Em “Nova vigência”, escolha o “Valor” na roleta de números, dentro dos limites mostrados embaixo.",
    "Preencha “A partir de” com hoje ou uma data futura e escreva o “Motivo” da mudança.",
    "Toque em “Salvar”; para desistir, toque em “Cancelar”.",
    "Para desfazer uma mudança agendada, abra o parâmetro e toque em “Cancelar mudança” na vigência agendada.",
  ],
  dicas: [
    "Mudar cria uma vigência nova: o passado não muda, por isso a data é sempre hoje ou depois.",
    "Não pode haver duas mudanças do mesmo parâmetro na mesma data: escolha outra data.",
    "Com mudança agendada, a linha mostra “muda para … em …” e a situação “Mudança agendada” em âmbar.",
    "Os descontos de uniforme mostram “Validar com o contador” em âmbar: confirme o percentual com o contador antes de descontar.",
    "Sem mudança gravada, vale o padrão, com a fonte dele (por exemplo, CLT art. 58 §1º na tolerância do ponto).",
    "Mudar é do administrador e de quem tem a permissão de alterar parâmetros do DP; quem tem “Ver colaboradores” só consulta o histórico.",
    "O histórico mostra cada valor com a situação (agendada, valendo, valeu), o motivo, quem gravou e quando.",
    "No topo, o “Resumo” conta os parâmetros, as mudanças agendadas e os valores ainda no padrão que pedem confirmação (selo “A confirmar”).",
    "Cada grupo diz embaixo do título onde aquele valor é usado.",
  ],
  ligadas: ["ponto", "exames", "ocorrencias", "uniformes-entrega", "mapa-loja", "periodo-teste"],
};
