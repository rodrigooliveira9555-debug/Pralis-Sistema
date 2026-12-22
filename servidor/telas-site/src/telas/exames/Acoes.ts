import { site } from "../../site/globais.ts";
import type { ControleExames } from "./controle.ts";
import type { TelaDeExame } from "./estado.ts";
import * as R from "./regras.ts";
import type { ExameGravado } from "./tipos.ts";

// O que se faz com um exame da lista (15/12/2026): a linha abre o exame e as ações ficam na janela dele, por extenso, na ordem do
// trabalho. Desde 21/12/2026 cada ação mora numa tela só: na Emissão da Guia, editar, mandar e excluir a guia sem resultado; em
// Resultado de Exames, o resultado, o ASO e a continuação, e também editar e excluir o exame que já tem resultado.

export type AcaoDoExame = { rotulo: string; fazer: () => void; destaque?: boolean; perigo?: boolean };

export function acoesDoExame(ctl: ControleExames, x: ExameGravado, tela: TelaDeExame): AcaoDoExame[] {
  // As ações que abrem outra janela ou outra tela fecham a do exame antes.
  const fora = (f: () => void) => () => {
    ctl.fecharJanela();
    f();
  };
  const w = site();
  const acoes = tela === "guia" ? [] : doResultado(ctl, x, fora);
  if (tela === "resultado" && x.result === R.AGUARDANDO) return acoes;
  if (tela === "guia" && x.scheduleStatus !== "Cancelado")
    acoes.push({
      rotulo: "Registrar resultado",
      destaque: true,
      fazer: fora(() => w.showExamsResult?.({ examId: x.id })),
    });
  // A guia abre na janela de edição da tela dela.
  acoes.push({ rotulo: "Editar exame", fazer: fora(() => w.showExams?.({ editId: x.id })) });
  if (tela === "guia" && ctl.mensagem(x))
    acoes.push({ rotulo: "Enviar agendamento por WhatsApp", fazer: () => ctl.enviarPor(x, "whatsapp") });
  acoes.push({ rotulo: "Excluir exame", perigo: true, fazer: () => ctl.pedirExclusao(x) });
  return acoes;
}

function doResultado(ctl: ControleExames, x: ExameGravado, fora: (f: () => void) => () => void): AcaoDoExame[] {
  const { P } = ctl;
  const w = site();
  const F = w.CicluzExamFlow;
  const p = P.byId(x.personId);
  const repintar = () => ctl.repintar();
  const acoes: AcaoDoExame[] = [
    { rotulo: "Registrar resultado", destaque: true, fazer: () => ctl.abrirJanela({ tipo: "resultado", x }) },
  ];
  if (F) {
    if (!x.aso || !x.aso.checkedAt)
      acoes.push({
        rotulo: x.aso ? "Atualizar recebimento do ASO" : "Receber ASO",
        destaque: true,
        fazer: fora(() => F.openAso(x, repintar)),
      });
    if (x.aso && !x.aso.checkedAt)
      acoes.push({ rotulo: "Conferir ASO", destaque: true, fazer: fora(() => F.conferAso(x, repintar)) });
    if (x.aso?.file)
      acoes.push({
        rotulo: "Ver arquivo do ASO",
        fazer: () => w.CicluzGP?.viewFile("ASO — " + x.personName, x.aso!.file),
      });
  }
  // O APTO entrega o candidato ao Período de Teste; o link do Cadastro Completo só depois de o DP aprovar o período.
  if (x.type === "ADMISSIONAL" && x.result === "APTO" && p && p.status === "CANDIDATO") {
    if (P.trialReady(p) && !p.trial?.decision)
      acoes.push({
        rotulo: "Dar Continuidade — Período de Teste",
        destaque: true,
        fazer: fora(() => w.showTrial?.({ personId: p.id })),
      });
    if (P.completeReady(p))
      acoes.push({
        rotulo: p.complete?.token ? "Ver link do Cadastro Completo" : "Gerar Link de Cadastro Completo",
        destaque: true,
        fazer: () => ctl.janelaDoLink(p.id),
      });
  }
  // O resultado nunca conclui o desligamento: o DP conclui em DES - Demissão / Desligamento; daqui só se abre aquela tela.
  if (x.type === "DEMISSIONAL" && p && P.inDismissal(p) && P.dismissalExams(p)[0]?.id === x.id)
    acoes.push({
      rotulo: "Abrir desligamento de " + p.name,
      destaque: true,
      fazer: fora(() => w.showDismissal?.({ personId: p.id })),
    });
  return acoes;
}
