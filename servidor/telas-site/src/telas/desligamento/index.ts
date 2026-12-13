import { ITENS } from "@cicluz/shared/dp/checklist-itens.ts";
import { site } from "../../site/globais.ts";
import { itensDaTela } from "../checklist/regras.ts";
import type { ConfigChecklist } from "../checklist/tipos.ts";
import { atual, situacao } from "./regras.ts";
import { ResumoDesligamento } from "./Resumo.tsx";
import { TopoDesligamento } from "./Topo.tsx";

// DES - Demissão / Desligamento (DP bloco 05c): o único lugar para iniciar, concluir e cancelar o desligamento (decisão do Marco:
// os botões saíram da ficha de DES - Cadastro Colaborador, que só mostra a situação) e o checklist da demissão. Concluir inativa a
// pessoa. O checklist não trava a conclusão: a janela mostra o que está em aberto e o DP confirma que analisou.

export const DESLIGAMENTO: ConfigChecklist = {
  viewId: "dismissal-view",
  titulo: "DES - Demissão / Desligamento",
  tituloCurto: "Demissão / Desligamento",
  processo: "demissao",
  nota: "Início, conclusão e cancelamento do desligamento, a devolução de crachá, chave e EPI fora do Uniformes, e o checklist da demissão. A situação de cada item vem da tela dele; aqui o DP define quem responde pela pendência, o prazo e a observação. O checklist não impede a conclusão: o DP confirma que analisou o que estiver em aberto.",
  itens: itensDaTela(ITENS.demissao, {
    exame: { abrir: (p) => site().showExams?.({ personId: p.id, type: "DEMISSIONAL" }) },
    uniforme: {
      segue: "Segue os lançamentos de uniforme",
      abrir: (p) => site().showUniforms?.("launch", { collaboratorId: p.id }),
    },
    lancamentos: { abrir: (p) => site().showCollaborators?.({ personId: p.id }) },
    devolucao: { segue: "Segue a lista de devolução (acima)" },
  }),
  situacao: (P, p, def, m, extra) =>
    situacao(P, p, def, m, (id) => site().CicluzUniformStore?.pecasComColaborador(id) ?? 0, extra.devolucoes),
  // Quem aparece: ativos (para iniciar) e inativos com desligamento concluído (a rescisão pode fechar depois).
  pessoas: (P) =>
    P.get().people.filter(
      (p) => !p.demo && (p.status === "ATIVO" || (p.status === "INATIVO" && p.dismissal?.status === "concluido")),
    ),
  rotulo: (P, p) =>
    p.name + (p.status === "INATIVO" ? " (desligado)" : P.inDismissal(p) ? " (em desligamento)" : " (ativo)"),
  podeEditar: (p) => !!atual(p),
  emAberto: (p, r) => !!atual(p) && (atual(p)!.status === "andamento" || !r.completo),
  tituloLista: "Desligamentos em aberto",
  vazio: "Nenhum desligamento em aberto.",
  textoCompleto: "Desligamento encerrado: todos os itens feitos ou não aplicáveis.",
  rotuloCompleto: "Encerrado",
  rotuloProgresso: "Progresso do desligamento",
  Topo: TopoDesligamento,
  Resumo: ResumoDesligamento,
};
