import type { CicluzPeople } from "../../site/globais.ts";
import type { EstadoExames } from "./estado.ts";
import * as R from "./regras.ts";
import type { ExameGravado } from "./tipos.ts";

// O que se faz com o exame depois da guia (DES - Resultado de Exames): registrar o resultado, excluir e o link do Cadastro Completo.

/** O APTO do admissional que já abriu o Período de Teste, o Cadastro Completo ou a ativação: não muda nem sai. */
function jaLiberou(P: CicluzPeople, x: ExameGravado) {
  const p = P.byId(x.personId);
  return x.type === "ADMISSIONAL" && x.result === "APTO" && !!(p?.trial || p?.complete?.token || p?.status === "ATIVO");
}
/** O aviso quando a mudança tiraria esse APTO, ou "". */
export const avisoAptoPreso = (P: CicluzPeople, x: ExameGravado, resultado: string) =>
  resultado !== "APTO" && jaLiberou(P, x)
    ? "Este APTO já liberou as próximas etapas de " + x.personName + "; não é possível alterá-lo nesta demonstração."
    : "";

export function criarResultado(o: {
  P: CicluzPeople;
  mudar: (parcial: Partial<EstadoExames>) => void;
  repintar: () => void;
  exames: () => ExameGravado[];
  /** O exame saiu: a guia aberta nele e a assinatura desenhada saem também. */
  aoExcluir: (x: ExameGravado) => void;
}) {
  const { P, mudar, repintar, exames } = o;
  /** Registrar Resultado: devolve o erro, ou null depois de gravar. */
  function gravarResultado(x: ExameGravado, agenda: string, resultado: string) {
    if (resultado !== R.AGUARDANDO && agenda !== "Realizado")
      return "Para registrar APTO ou NÃO APTO, o status do agendamento deve ser Realizado.";
    const preso = avisoAptoPreso(P, x, resultado);
    if (preso) return preso;
    const atual = exames().find((y) => y.id === x.id) || x;
    const mudou = atual.result !== resultado || atual.scheduleStatus !== agenda;
    return P.salvarExame({ ...atual, scheduleStatus: agenda, result: resultado }).then((r) => {
      if (r.erro) return r.erro;
      const pp = P.byId(x.personId);
      const admApto = x.type === "ADMISSIONAL" && resultado === "APTO";
      if (mudou)
        P.anotar(
          x.personId,
          "Resultado do exame " +
            R.tipoBonito(x.type).toLowerCase() +
            ": " +
            resultado +
            " (" +
            agenda +
            ")." +
            (admApto
              ? pp && P.isFlow2(pp)
                ? " Período de Teste liberado."
                : " Cadastro Completo liberado."
              : x.type === "ADMISSIONAL" && resultado === "NÃO APTO"
                ? " Fluxo de admissão não avança automaticamente."
                : ""),
        );
      mudar({
        aviso:
          "Resultado registrado: " +
          x.personName +
          " · " +
          resultado +
          "." +
          (admApto
            ? pp && P.isFlow2(pp)
              ? " Use Dar Continuidade para seguir ao Período de Teste."
              : " Use Gerar Link para liberar o Cadastro Completo."
            : x.type === "DEMISSIONAL" && P.inDismissal(pp)
              ? " O desligamento não é concluído automaticamente: conclua em DES - Demissão / Desligamento quando o DP decidir."
              : ""),
      });
      return null;
    });
  }
  return {
    gravarResultado,
    /** Excluir: o APTO que já liberou as próximas etapas fica (janela de aviso); os outros pedem confirmação. */
    pedirExclusao(x: ExameGravado) {
      mudar({ janela: { tipo: jaLiberou(P, x) ? "proibido" : "excluir", x } });
    },
    excluir: (x: ExameGravado) =>
      P.excluirExame(exames().find((y) => y.id === x.id) || x).then((e) => {
        if (e) return e;
        P.anotar(x.personId, "Exame " + R.tipoBonito(x.type).toLowerCase() + " excluído do histórico.");
        mudar({ aviso: "Exame excluído." });
        return null;
      }),
    depoisDeExcluir(x: ExameGravado) {
      o.aoExcluir(x);
      repintar();
    },
    /** Link do Cadastro Completo (CicluzExams.linkDialog, também usado pelo Período de Teste e pelo Cadastro Colaborador). */
    janelaDoLink(pessoaId: string) {
      const link = P.generateLink(pessoaId);
      if (!link) return;
      repintar();
      const p = P.byId(pessoaId);
      if (p) mudar({ janela: { tipo: "link", p, link } });
    },
    /**
     * window.showExamsResult: relê os exames. Com examId (vindo da guia), abre o registro do resultado dele; com personId (vindo do
     * acompanhamento), abre o exame da pessoa que espera resultado ou, sem ele, o mais novo.
     */
    abrirResultado(q: { personId?: string; examId?: string } = {}) {
      mudar({ aviso: "", janela: null });
      repintar();
      const vivos = exames().filter((x) => x.scheduleStatus !== "Cancelado");
      const pedido = q.examId ? vivos.find((x) => x.id === q.examId) : undefined;
      if (pedido) return mudar({ janela: { tipo: "resultado", x: pedido } });
      const x = q.personId ? R.exameDaPessoa(vivos, q.personId) : undefined;
      if (x) mudar({ janela: { tipo: "detalhes", x, tela: "resultado" } });
    },
  };
}
