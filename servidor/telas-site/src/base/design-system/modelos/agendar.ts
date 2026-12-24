// Agendar (Rodrigo, 20/12/2026), no Modelo de lançamento: um bloco só, um embaixo do outro: a data, os horários e a Repetição (a mesma peça, dentro do bloco).
import { U, type PadraoDoFormulario } from "../site.ts";
import { DESENHO_RELOGIO } from "./conferencia-e-grupos.ts";
import { dataComPilula } from "./data-com-pilula.ts";
import { quadroDeLista } from "./lista.ts";
import { repeticao } from "./repeticao.ts";

export function agendar(P: PadraoDoFormulario, repintar: () => void) {
  // Data: a pílula fixa e cinza Anteontem · Ontem · Hoje · Amanhã · Depois de amanhã (tocar marca, tocar de novo desmarca); outro dia pelo calendário da linha.
  const dataAgendar = dataComPilula(
    P,
    "Data",
    [
      ["anteontem", "Anteontem"],
      ["ontem", "Ontem"],
      ["hoje", "Hoje"],
      ["amanha", "Amanhã"],
      ["depois", "Depois de amanhã"],
    ],
    true,
  );
  const qAgendar = repeticao(P, repintar);
  const legenda = qAgendar.querySelector(":scope > legend");
  if (legenda) legenda.textContent = "Agendar";
  const linhaRepeticao = qAgendar.querySelector<HTMLElement>(":scope > .repetir-chave")!; // a data e os horários entram antes da Repetição
  linhaRepeticao.before(dataAgendar);
  // Horários (Rodrigo, 20/12/2026), no funcionamento do Lacre: + Adicionar abre a roleta da hora (a mesma do campo de hora do sistema); a hora escolhida
  // desce para a lista ("Horário 1 · 08:00", "Horário 2"…). Cada horário, o primeiro também, tem a setinha com Excluir e Editar (Editar abre a roleta na hora dele).
  // Sem nenhum horário, o agendamento fica sem hora (não há chave Sim/Não: a lista vazia é o "não"). Hora repetida não entra.
  type Horario = { hora: string };
  let editando: Horario | null = null;
  let mexeu = false; // só entra o que a pessoa escolheu: abrir e fechar sem mexer não cria 00:00
  const roleta = U.campoHora({
    rotulo: "Horário",
    aoFechar: () => {
      const v = roleta.input.value;
      const item = editando;
      editando = null;
      if (!mexeu) return;
      mexeu = false;
      if (!/^\d\d:\d\d$/.test(v) || roleta.input.validationMessage) return;
      if (horarios.itens.some((h) => h !== item && h.hora === v)) {
        U.avisar("O horário " + v + " já está na lista.");
        return;
      }
      if (item) {
        item.hora = v;
        horarios.desenhar();
      } else horarios.adicionar({ hora: v });
    },
  });
  const abrirRoleta = (item: Horario | null) => {
    editando = item;
    mexeu = false;
    roleta.input.value = item ? item.hora : "";
    roleta.input.dispatchEvent(new Event("input"));
    roleta.input.click();
  };
  const horarios = quadroDeLista<Horario>(P, repintar, {
    quadro: qAgendar,
    antes: linhaRepeticao,
    rotulo: "Horários",
    ariaAdicionar: "Adicionar horário",
    singular: "Horário",
    plural: "Horários",
    desenho: DESENHO_RELOGIO,
    nomeDoItem: (k) => "Horário " + (k + 1),
    textoDoItem: (h) => h.hora,
    aoAdicionar: () => abrirRoleta(null),
    aoEditar: (h) => abrirRoleta(h),
  });
  (["pointerdown", "wheel", "keydown", "input"] as const).forEach((ev) =>
    roleta.painel.addEventListener(
      ev,
      () => {
        mexeu = true;
      },
      { passive: true, capture: true },
    ),
  );
  roleta.caixa.hidden = true;
  horarios.linha.append(roleta.caixa, roleta.painel); // a roleta não tem linha própria: abre pela linha Horários
  return qAgendar;
}
