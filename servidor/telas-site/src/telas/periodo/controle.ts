import { createRef } from "react";
import { flushSync } from "react-dom";
import { criarLoja } from "../../site/loja.ts";
import { dataBR, hoje, lerData } from "../../site/formato.ts";
import { site, type CicluzPeople, type CicluzUniformUI, type Pessoa } from "../../site/globais.ts";
import * as R from "./regras.ts";

// Controle do Período de Teste: o estado compartilhado pelas duas raízes React da tela (o corpo e o <form>, que o site leva para a
// janela de edição) e os passos que o antigo dist/trial.js fazia (carregar um período, mudar as datas, gravar, decidir). Os campos
// de texto não são controlados (regra da ilha: o site mexe neles); por isso o controle guarda as refs e escreve/lê o valor por elas.

export type JanelaPeriodo = null | { tipo: "detalhes"; p: Pessoa } | { tipo: "decidir"; p: Pessoa; aprovado: boolean };

export type EstadoPeriodo = {
  /** Sobe a cada leitura das pessoas do site (P.load), para as duas raízes redesenharem. */
  versao: number;
  /** Sobe a cada vez que o antigo refazia o quadro da decisão (renderDecision): o nó é novo, sem as classes que o site pôs. 0 = ainda
   * não desenhado (como no carregamento do antigo). */
  decisao: number;
  candidato: string;
  busca: string;
  inicio: string;
  fim: string;
  situacao: string;
  /** Título do formulário (o h3 escondido e o título da janela de edição). */
  titulo: string;
  erro: string;
  aviso: string;
  salvando: boolean;
  janela: JanelaPeriodo;
};

export type ControlePeriodo = ReturnType<typeof criarControle>;

export function criarControle(P: CicluzPeople, U: CicluzUniformUI, form: HTMLFormElement) {
  const loja = criarLoja<EstadoPeriodo>({
    versao: 0,
    decisao: 0,
    candidato: "",
    busca: "",
    inicio: "",
    fim: "",
    situacao: "Aguardando início",
    titulo: "Registrar período de teste",
    erro: "",
    aviso: "",
    salvando: false,
    janela: null,
  });
  const campos = {
    busca: createRef<HTMLInputElement>(),
    inicio: createRef<HTMLInputElement>(),
    fim: createRef<HTMLInputElement>(),
    observacoes: createRef<HTMLTextAreaElement>(),
  };
  // Síncrono, como o JavaScript antigo: quem chama (o site, a janela de edição) já encontra o formulário desenhado.
  const mudar = (parcial: Partial<EstadoPeriodo>) => flushSync(() => loja.mudar(parcial));
  const iso = (c: "inicio" | "fim") => lerData(campos[c].current?.value ?? "");
  const porData = (c: "inicio" | "fim", data: string) => {
    const t = dataBR(data);
    if (campos[c].current) campos[c].current.value = t === "—" ? "" : t;
  };
  const limparBusca = () => {
    if (campos.busca.current) campos.busca.current.value = "";
  };

  /** As datas dão a quantidade de dias, o prazo e, enquanto não há decisão, a situação pelas datas (renderDates do antigo). */
  function recalcular() {
    const s = iso("inicio"),
      e = iso("fim");
    campos.fim.current?.setCustomValidity(s && e && e < s ? "A data final não pode ser anterior à inicial." : "");
    const { candidato, situacao } = loja.ler();
    const r = R.prazoDoFormulario(P, P.byId(candidato), s, e, situacao, hoje());
    mudar({ inicio: s, fim: e, situacao: r.situacao });
  }

  function resetar() {
    U.closeEditor(form);
    limparBusca();
    porData("inicio", "");
    porData("fim", "");
    if (campos.observacoes.current) campos.observacoes.current.value = "";
    mudar({
      busca: "",
      candidato: "",
      situacao: "Aguardando início",
      titulo: "Registrar período de teste",
      erro: "",
      decisao: loja.ler().decisao + 1,
    });
    recalcular();
  }

  function carregar(p: Pessoa) {
    limparBusca();
    const t = p.trial;
    porData("inicio", t?.start || "");
    porData("fim", t?.end || "");
    if (campos.observacoes.current) campos.observacoes.current.value = t?.notes || "";
    mudar({
      busca: "",
      candidato: p.id,
      decisao: loja.ler().decisao + 1,
      situacao: t?.status || "Aguardando início",
      titulo: R.tituloDoFormulario(p),
      erro: "",
    });
    recalcular();
  }

  const abrirEditor = () => U.openEditor(form, loja.ler().titulo, resetar);
  const editar = (p: Pessoa) => {
    carregar(p);
    abrirEditor();
  };
  function novo() {
    resetar();
    mudar({ aviso: "" });
    U.openEditor(form, "Registrar período de teste", resetar);
  }

  /** Relê as pessoas do site e redesenha alertas, candidatos e histórico (renderAll do antigo). */
  function repintar() {
    P.load();
    mudar({ versao: loja.ler().versao + 1 });
  }

  function escolherCandidato(id: string) {
    const p = P.byId(id);
    if (p?.trial) return carregar(p);
    mudar({ candidato: id, decisao: loja.ler().decisao + 1 });
    recalcular();
  }

  function salvar(e: Event) {
    e.preventDefault();
    mudar({ erro: "", aviso: "" });
    const p = P.byId(loja.ler().candidato),
      s = iso("inicio"),
      f = iso("fim");
    const erros = R.errosDaGravacao(P, p, s, f);
    if (erros || !p) return mudar({ erro: erros });
    // Grava no servidor (só candidato com exame admissional APTO; a situação sai das datas e da decisão do DP).
    const st = p.trial?.decision ? p.trial.status : loja.ler().situacao;
    const dias = P.trialDays(s, f),
      diasTexto = R.textoDosDias(dias);
    mudar({ salvando: true, aviso: "Gravando no servidor…" });
    void P.salvarPeriodo(p.id, {
      inicio: s,
      fim: f,
      cancelado: st === "Cancelado",
      observacoes: campos.observacoes.current?.value ?? "",
      versao: p.trial?.versao ?? null,
    }).then((r) => {
      mudar({ salvando: false, aviso: "" });
      if (r.erro) return mudar({ erro: r.erro });
      P.anotar(
        p.id,
        r.primeiro
          ? "Período de Teste registrado: " + dataBR(s) + " a " + dataBR(f) + " (" + dias + " dias corridos)."
          : "Período de Teste atualizado: " + dataBR(s) + " a " + dataBR(f) + " · " + st + ".",
      );
      // Agenda (P-46 item 2): Período de Teste registrado = colaborador novo começando; nasce "Integração de <nome>".
      if (r.primeiro)
        site().CicluzAgendaRotina?.integracaoDoColaborador({ colaboradorId: p.id, nome: p.name, inicio: s });
      carregar(P.byId(p.id)!);
      repintar();
      mudar({
        aviso:
          "Período de teste salvo: " + p.name + " · " + diasTexto + ". Registre a decisão do DP ao final do prazo.",
      });
    });
  }

  /** Grava a decisão do DP (a janela de confirmação chama); devolve o erro ou null. */
  const decidir = (p: Pessoa, aprovado: boolean) =>
    P.decidirPeriodo(p.id, aprovado).then((e) => {
      if (e) return e;
      P.anotar(p.id, R.anotacaoDaDecisao(aprovado));
      return null;
    });
  function depoisDaDecisao(p: Pessoa, aprovado: boolean) {
    carregar(P.byId(p.id)!);
    repintar();
    mudar({ aviso: R.avisoDepoisDaDecisao(aprovado, p) });
  }

  /** window.showTrial. */
  function abrir(o: { personId?: string } = {}) {
    P.load();
    resetar();
    mudar({ aviso: "" });
    const p = o.personId ? P.byId(o.personId) : undefined;
    if (p) editar(p);
    repintar();
  }

  return {
    P,
    loja,
    campos,
    mudar,
    recalcular,
    resetar,
    editar,
    novo,
    repintar,
    escolherCandidato,
    salvar,
    decidir,
    depoisDaDecisao,
    abrir,
    pedirDecisao: (p: Pessoa, aprovado: boolean) => mudar({ janela: { tipo: "decidir", p, aprovado } }),
    verDetalhes: (p: Pessoa) => mudar({ janela: { tipo: "detalhes", p } }),
    fecharJanela: () => mudar({ janela: null }),
  };
}
