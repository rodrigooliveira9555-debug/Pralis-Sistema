import type { Avaliacao, Etapa, Exame, Ocorrencia, Pessoa } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import type { IconeLinha } from "../../componentes/LinhaLista.tsx";
import { plural } from "../pessoas/regras.ts";

// A "pasta" do colaborador no alto da ficha do DES - Cadastro Colaborador (10/12/2026, pedido do Marco): um bloco por assunto, com
// a contagem e a situação, que leva à seção da ficha. Sem React e sem DOM (pasta.test.ts). Só conta o que a ficha já mostra.

export type Bloco = {
  /** Título da seção da ficha para onde o bloco leva (o h3 dela). */
  secao: string;
  icone: IconeLinha;
  titulo: string;
  texto: string;
  valor: string;
  alerta?: boolean;
};

export type DadosDaPasta = {
  p: Pessoa;
  etapa: Etapa | undefined;
  periodo: { texto: string; alerta: boolean } | null;
  documentos: { feitos: number; aplicaveis: number; revisao: number } | null;
  /** Do mais novo para o mais antigo. */
  exames: Exame[];
  /** Sem o acesso a dado de saúde, o site não lê os exames: o bloco diz isso em vez de "nenhum". */
  podeVerSaude: boolean;
  ocorrencias: Ocorrencia[];
  avaliacoes: Avaliacao[];
  pecas: number;
  contratos: number;
};

const ultimaData = (l: { date: string }[]) =>
  l.length ? " · a última em " + dataBR([...l].sort((a, b) => b.date.localeCompare(a.date))[0]!.date) : "";

export function blocosDaPasta(d: DadosDaPasta): Bloco[] {
  const { p } = d;
  const blocos: Bloco[] = [];
  const ativo = p.status === "ATIVO" || p.status === "INATIVO";
  blocos.push({
    secao: "Etapas de admissão",
    icone: "lista",
    titulo: "Admissão",
    texto: ativo
      ? p.activatedAt
        ? "Ativado em " + dataBR(p.activatedAt.slice(0, 10)) + "."
        : "Admissão concluída."
      : (d.etapa?.label ?? "—") + ": " + (d.etapa?.text ?? "—"),
    valor: ativo ? "Concluída" : "Em andamento",
    alerta: !ativo && (d.etapa?.state === "attention" || d.etapa?.state === "failed"),
  });
  if (d.periodo)
    blocos.push({
      secao: "Etapas de admissão",
      icone: "calendario",
      titulo: "Período de teste",
      texto: d.periodo.texto,
      valor: d.periodo.alerta ? "Decidir" : p.trial?.decision === "aprovado" ? "Aprovado" : p.trial?.status || "—",
      alerta: d.periodo.alerta,
    });
  const dm = p.dismissal;
  if (dm && dm.status !== "cancelado")
    blocos.push({
      secao: "Desligamento",
      icone: "saida",
      titulo: "Desligamento",
      texto:
        dm.status === "concluido"
          ? "Concluído em " + dataBR(dm.date) + "."
          : "Iniciado em " + dataBR(dm.startedDay) + ", aguardando conclusão do DP.",
      valor: dm.status === "concluido" ? "Concluído" : "Em andamento",
      alerta: dm.status !== "concluido",
    });
  blocos.push({
    secao: "Dados Pessoais",
    icone: "pessoa",
    titulo: "Dados pessoais",
    texto:
      p.complete?.status === "concluido" ? "Cadastro Completo concluído." : "Cadastro Completo ainda não concluído.",
    valor: p.complete?.status === "concluido" ? "Completo" : "Simples",
  });
  if (d.documentos) {
    const { feitos, aplicaveis, revisao } = d.documentos;
    blocos.push({
      secao: "Documentos",
      icone: "documento",
      titulo: "Documentos",
      texto: aplicaveis
        ? feitos +
          " de " +
          aplicaveis +
          " conferidos" +
          (revisao ? " · " + revisao + " aguardando conferência" : "") +
          "."
        : "Nenhum documento se aplica.",
      valor: aplicaveis ? feitos + "/" + aplicaveis : "—",
      alerta: aplicaveis > 0 && feitos < aplicaveis,
    });
  }
  const ex = d.exames.filter((e) => e.scheduleStatus !== "Cancelado");
  const ultimo = ex[0];
  blocos.push({
    secao: "Exames ocupacionais",
    icone: "exame",
    titulo: "Exames",
    texto: !d.podeVerSaude
      ? "Seu acesso não inclui dado de saúde (exames)."
      : ultimo
        ? "Último: " + ultimo.type + (ultimo.date ? " em " + dataBR(ultimo.date) : "") + " · " + ultimo.result + "."
        : "Nenhum exame registrado.",
    valor: d.podeVerSaude ? String(ex.length) : "—",
    alerta: !!ultimo && ultimo.result === "NÃO APTO",
  });
  const oc = d.ocorrencias.filter((r) => !/^Cancelad/.test(r.status));
  blocos.push({
    secao: "Ocorrências e medidas disciplinares",
    icone: "ocorrencia",
    titulo: "Ocorrências",
    texto: oc.length ? plural(oc.length, "registro", "registros") + ultimaData(oc) + "." : "Nenhuma ocorrência.",
    valor: String(oc.length),
  });
  const av = [...d.avaliacoes].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  blocos.push({
    secao: "Avaliações",
    icone: "estrela",
    titulo: "Avaliações",
    texto: av[0]
      ? "Última em " +
        dataBR(av[0].createdAt.slice(0, 10)) +
        (av[0].pct == null ? "" : " · " + String(av[0].pct).replace(".", ",") + "%") +
        "."
      : "Nenhuma avaliação.",
    valor: String(av.length),
  });
  blocos.push({
    secao: "Uniformes",
    icone: "camisa",
    titulo: "Uniformes",
    texto: d.pecas ? plural(d.pecas, "peça", "peças") + " com o colaborador." : "Nenhuma peça com o colaborador.",
    valor: String(d.pecas),
  });
  blocos.push({
    secao: "Contratos",
    icone: "contrato",
    titulo: "Contratos",
    texto: d.contratos
      ? plural(d.contratos, "versão gerada", "versões geradas") + "."
      : "Nenhuma versão de contrato gerada.",
    valor: String(d.contratos),
  });
  return blocos;
}
