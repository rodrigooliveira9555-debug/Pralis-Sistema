import { createRef } from "react";
import { flushSync } from "react-dom";
import { criarLoja } from "../../site/loja.ts";
import { dataBR, hoje, lerData } from "../../site/formato.ts";
import { site, type CicluzPeople, type CicluzUniformUI, type Pessoa } from "../../site/globais.ts";
import * as R from "./regras.ts";
import { errosDaEtapa, podeIrPara, primeiraEtapaComErro } from "../../site/etapas.ts";

// Controle do Período de Teste: o estado compartilhado pelas duas raízes React da tela (o corpo e o <form>, que o site leva para a
// janela de edição) e os passos que o antigo dist/trial.js fazia (carregar um período, mudar as datas, gravar, decidir). Os campos
// de texto não são controlados (regra da ilha: o site mexe neles); por isso o controle guarda as refs e escreve/lê o valor por elas.
// Desde 16/12/2026 (Marco: "trabalhar por etapa"), o lançamento vai em três etapas (R.ETAPAS) e a decisão do DP fica na janela do
// período (tocar na linha da lista), não mais no formulário.

export type JanelaPeriodo = null | { tipo: "detalhes"; p: Pessoa } | { tipo: "decidir"; p: Pessoa; aprovado: boolean };

export type EstadoPeriodo = {
  /** Sobe a cada leitura das pessoas do site (P.load), para as duas raízes redesenharem. */
  versao: number;
  candidato: string;
  inicio: string;
  fim: string;
  situacao: string;
  /** Título da janela do lançamento. */
  titulo: string;
  erro: string;
  aviso: string;
  salvando: boolean;
  janela: JanelaPeriodo;
  /** A etapa à vista (R.ETAPAS). */
  passo: number;
};

export type ControlePeriodo = ReturnType<typeof criarControle>;

export function criarControle(P: CicluzPeople, U: CicluzUniformUI, form: HTMLFormElement) {
  const loja = criarLoja<EstadoPeriodo>({
    versao: 0,
    candidato: "",
    inicio: "",
    fim: "",
    situacao: "Aguardando início",
    titulo: "Registrar período de teste",
    erro: "",
    aviso: "",
    salvando: false,
    janela: null,
    passo: R.ETAPA.candidato,
  });
  const campos = {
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
    porData("inicio", "");
    porData("fim", "");
    if (campos.observacoes.current) campos.observacoes.current.value = "";
    mudar({
      candidato: "",
      situacao: "Aguardando início",
      titulo: "Registrar período de teste",
      erro: "",
      passo: R.ETAPA.candidato,
    });
    recalcular();
  }

  function carregar(p: Pessoa) {
    const t = p.trial;
    porData("inicio", t?.start || "");
    porData("fim", t?.end || "");
    if (campos.observacoes.current) campos.observacoes.current.value = t?.notes || "";
    mudar({
      candidato: p.id,
      situacao: t?.status || "Aguardando início",
      titulo: R.tituloDoFormulario(p),
      erro: "",
    });
    recalcular();
  }

  /** A janela do lançamento (a do site) no padrão de referência: o cabeçalho na cor da tela e o cartão de etapas por cima dele. */
  function abrirNaJanela(titulo: string) {
    U.openEditor(form, titulo, resetar);
    // A janela é criada a cada abertura (e some ao fechar): ganha as classes da janela do padrão (compras.css só vale dentro delas).
    form.closest("dialog")?.classList.add("compras-dialog", "largo", "compras-form-padrao");
    (site() as { CicluzComprasUI?: { topoDoCartao?(no: HTMLElement): void } }).CicluzComprasUI?.topoDoCartao?.(form);
  }
  /** Editar: o período já gravado abre na revisão (tudo à vista, o anel leva a qualquer etapa); o candidato sem período, nas datas. */
  const editar = (p: Pessoa) => {
    mudar({ janela: null, aviso: "" });
    carregar(p);
    mudar({ passo: p.trial ? R.ETAPA.revisao : R.ETAPA.datas });
    abrirNaJanela(loja.ler().titulo);
  };
  function novo() {
    resetar();
    mudar({ aviso: "" });
    abrirNaJanela("Registrar período de teste");
  }

  /** Quem é o candidato e se as datas estão certas, com a etapa de cada erro. */
  const conferir = () => {
    const st = loja.ler();
    return R.errosPorEtapa(P, P.byId(st.candidato), iso("inicio"), iso("fim"));
  };
  /** Editando um período gravado, o anel leva a qualquer etapa; no novo, só até a primeira etapa com o que falta. */
  const podeIr = (i: number) => podeIrPara(i, loja.ler().passo, !!P.byId(loja.ler().candidato)?.trial, conferir());
  const irPara = (i: number) => mudar({ passo: Math.max(0, Math.min(R.ETAPAS.length - 1, i)), erro: "" });
  /** Avançar: confere só a etapa de agora; com erro, fica nela e diz o que falta. Devolve se avançou. */
  function avancar() {
    const st = loja.ler();
    const falta = errosDaEtapa(conferir(), st.passo);
    if (falta) {
      mudar({ erro: falta });
      return false;
    }
    irPara(st.passo + 1);
    return true;
  }

  /** Relê as pessoas do site e redesenha alertas, candidatos e histórico (renderAll do antigo). */
  function repintar() {
    P.load();
    mudar({ versao: loja.ler().versao + 1 });
  }

  function escolherCandidato(id: string) {
    const p = P.byId(id);
    if (p?.trial) return carregar(p);
    mudar({ candidato: id });
    recalcular();
  }

  function salvar(e: Event) {
    e.preventDefault();
    mudar({ erro: "", aviso: "" });
    const p = P.byId(loja.ler().candidato),
      s = iso("inicio"),
      f = iso("fim");
    // Com erro, o lançamento volta à primeira etapa que tem erro e mostra o que falta nela.
    const erros = R.errosPorEtapa(P, p, s, f);
    const etapa = primeiraEtapaComErro(erros);
    if (etapa >= 0 || !p) return mudar({ erro: errosDaEtapa(erros, Math.max(etapa, 0)), passo: Math.max(etapa, 0) });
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
      // Gravado: a janela fecha e o aviso aparece na página, acima da lista (como em DES - Exames Ocupacionais).
      resetar();
      repintar();
      mudar({
        aviso:
          "Período de teste salvo: " +
          p.name +
          " · " +
          diasTexto +
          ". Ao final do prazo, toque no período na lista para registrar a decisão do DP.",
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
  /** Depois da decisão, a janela do período volta (com o link do Cadastro Completo, se aprovado) e o aviso fica na página. */
  function depoisDaDecisao(p: Pessoa, aprovado: boolean) {
    repintar();
    const atual = P.byId(p.id);
    mudar({ aviso: R.avisoDepoisDaDecisao(aprovado, p), janela: atual?.trial ? { tipo: "detalhes", p: atual } : null });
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
    form,
    loja,
    campos,
    mudar,
    recalcular,
    resetar,
    editar,
    novo,
    podeIr,
    irPara,
    avancar,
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
