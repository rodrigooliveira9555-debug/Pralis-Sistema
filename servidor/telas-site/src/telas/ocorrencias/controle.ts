import { ehFormalizacaoDoDp, MENSAGEM_SO_DP, situacaoDoRotulo, tipoDoRotulo } from "@cicluz/shared/dp/ocorrencias-regras.ts";
import { errosDaEtapa, podeIrPara, primeiraEtapaComErro } from "../../site/etapas.ts";
import { dataBR, hoje, lerData } from "../../site/formato.ts";
import { criarLoja } from "../../site/loja.ts";
import * as D from "./dados.ts";
import * as R from "./regras.ts";
import { doSite, type Achado, type Leitura, type Matriz, type PecaDaFalta } from "./site.ts";
import type { Anexo, DadosMedicos, Envio, Ocorrencia } from "./tipos.ts";

// Controle de DES - Ocorrências (antes dist/occurrences.js): o lançamento em cinco etapas, as peças do site que desenham os próprios
// campos (a matriz de categorias, o aviso de falta e o atestado, criadas uma vez e lidas por funções, como na tela antiga), gravar,
// cancelar e as janelas. Os campos simples são controlados pelo React (a loja); as peças do site leem a loja pelas funções.

export type CamposMedicos = Record<R.CampoMedico, string>;
const SEM_MEDICO: CamposMedicos = { clinic: "", cid: "", doctor: "", crm: "" };

export type JanelaOcorrencia =
  | { tipo: "detalhes"; id: string }
  | { tipo: "cancelar"; id: string }
  | { tipo: "descartar" }
  | { tipo: "arquivos"; anexos: Anexo[] }
  | { tipo: "leitura"; achado: Achado; leitura: Leitura; anexo: Anexo };

export type EstadoOcorrencias = {
  editando: string | null;
  titulo: string;
  pessoa: string;
  busca: string;
  /** DD/MM/AAAA, como digitado. */
  data: string;
  tipo: string;
  dias: string;
  motivo: string;
  observacao: string;
  medico: CamposMedicos;
  /** Campos médicos preenchidos pela leitura do documento (a nota diz quais) e os digitados à mão (a leitura não os troca sozinha). */
  lidos: R.CampoMedico[];
  manuais: R.CampoMedico[];
  situacao: string;
  comunicado: string;
  anexos: Anexo[];
  /** O documento sendo lido agora (a leitura local, com o andamento) e o aviso da área de anexos. */
  lendo: { id: string; pct: number } | null;
  avisoDosAnexos: string;
  passo: number;
  erro: string;
  aviso: string;
  salvando: boolean;
  sujo: boolean;
  /** Sobe quando uma peça do site muda (a matriz escolheu a linha, o aviso mudou): o resumo e o anel se refazem. */
  pintura: number;
  janela: JanelaOcorrencia | null;
};
const VAZIO = (): Omit<EstadoOcorrencias, "aviso" | "janela"> => ({
  editando: null,
  titulo: "Nova ocorrência",
  pessoa: "",
  busca: "",
  data: dataBR(hoje()),
  tipo: "",
  dias: "",
  motivo: "",
  observacao: "",
  medico: { ...SEM_MEDICO },
  lidos: [],
  manuais: [],
  situacao: "Pendente",
  comunicado: "",
  anexos: [],
  lendo: null,
  avisoDosAnexos: "",
  passo: 0,
  erro: "",
  salvando: false,
  sujo: false,
  pintura: 0,
});

type U = {
  openEditor(form: HTMLFormElement, titulo: string, aoCancelar: () => void): void;
  closeEditor(form: HTMLFormElement): void;
  button(texto: string, fazer: () => void, classe?: string): HTMLButtonElement;
};

export function criarControle(U: U, form: HTMLFormElement) {
  const loja = criarLoja<EstadoOcorrencias>({ ...VAZIO(), aviso: "", janela: null });
  const ler = () => loja.ler();
  const mudar = (p: Partial<EstadoOcorrencias>) => loja.mudar(p);
  const repintar = () => mudar({ pintura: ler().pintura + 1 });
  const iso = () => lerData(ler().data);
  const editada = () => (ler().editando ? D.ocorrenciaPorId(ler().editando!) || null : null);
  const fluxo = () => doSite().CicluzMatrix?.FLOW || [];
  const S = doSite();

  /* ---------- As peças do site (criadas uma vez; leem a loja pelas funções) ---------- */
  const matriz: Matriz | null =
    S.CicluzMatrix?.create({
      collab: () => ler().pessoa,
      date: iso,
      type: () => ler().tipo,
      days: () => Number(ler().dias) || 0,
      reason: () => ler().motivo.trim(),
      note: () => ler().observacao.trim(),
      records: D.registros,
      editingId: () => ler().editando,
      modelName: () => {
        const C = doSite().CicluzOccurrenceCatalog,
          r = matriz?.row();
        return (r && C?.docInfo(r)?.name) || "";
      },
      onRow: () => repintar(),
    }) || null;
  const opcoes = {
    id: () => ler().editando || "",
    tipo: () => ler().tipo,
    data: iso,
    pessoa: () => ler().pessoa,
    button: U.button,
    aoMudar: repintar,
  };
  const aviso: PecaDaFalta | null =
    S.CicluzOcorrenciasAvisoTela?.criar({ ...opcoes, comunicado: () => ler().comunicado }) || null;
  const atestado: PecaDaFalta | null = S.CicluzOcorrenciasAtestadoTela?.criar(opcoes) || null;
  /** Depois de mudar o que as peças do site leem: a matriz, o aviso e o atestado se repintam. */
  function pintarPecas(o: { tipo?: boolean; pessoa?: boolean } = {}) {
    if (o.tipo) matriz?.refresh();
    if (o.tipo || o.pessoa) matriz?.paintHistory();
    aviso?.pintar();
    atestado?.pintar();
  }

  /* ---------- Campos ---------- */
  function campo<K extends keyof EstadoOcorrencias>(k: K, v: EstadoOcorrencias[K]) {
    mudar({ [k]: v, sujo: true } as Partial<EstadoOcorrencias>);
    if (k === "tipo") {
      // Situação do fluxo do tipo: a de agora se valer para ele; senão Registrado (disciplinar) ou Pendente.
      const lista = R.ehDisciplinar(String(v)) && fluxo().length ? fluxo() : R.SITUACOES;
      if (!lista.some(([s]) => s === ler().situacao))
        mudar({ situacao: R.ehDisciplinar(String(v)) && fluxo().length ? "Registrado" : "Pendente" });
      pintarPecas({ tipo: true });
    } else if (k === "pessoa" || k === "data") pintarPecas({ pessoa: true });
    else if (k === "comunicado") pintarPecas();
  }
  function medico(k: R.CampoMedico, v: string) {
    const e = ler();
    mudar({
      medico: { ...e.medico, [k]: k === "crm" ? v.toUpperCase() : v },
      lidos: e.lidos.filter((x) => x !== k),
      manuais: [...new Set([...e.manuais, k])],
      sujo: true,
    });
  }
  const passoDeDias = (d: number) => campo("dias", String(Math.max(1, (parseInt(ler().dias, 10) || 0) + d)));

  /* ---------- Conferência ---------- */
  function conferir() {
    const e = ler(),
      propria = editada(),
      C = doSite().CicluzOccurrenceCatalog,
      tipo = tipoDoRotulo(e.tipo);
    const linha = matriz?.row() || null,
      mx = matriz?.value() || { matrixCatId: "", matrixSubId: "", matrixLabel: "", rowId: "" },
      sub = matriz?.sub() || null,
      data = iso();
    const dias = e.dias.trim() === "" ? null : Number(e.dias);
    const valorDoAviso = aviso?.valor() || null;
    const errosDoAviso = [...(aviso?.erros() || [])];
    if (valorDoAviso && tipo)
      errosDoAviso.push(
        ...((
          window as unknown as {
            CicluzOcorrenciasAviso?: { errosDoAviso(v: Record<string, unknown>): string[] };
          }
        ).CicluzOcorrenciasAviso?.errosDoAviso({
          tipo,
          comunicado: e.comunicado === "SIM",
          avisoEm: valorDoAviso["em"] || null,
          avisoCanal: valorDoAviso["canal"] || null,
          entradaPrevista: valorDoAviso["entrada"] || null,
          excecaoGrave: valorDoAviso["excecao"],
          excecaoJustificativa: valorDoAviso["justificativa"] || null,
        }) || []),
      );
    const duplicada =
      R.ehDisciplinar(e.tipo) && !R.ehCancelada(e.situacao)
        ? D.registros().find(
            (r) =>
              r.id !== propria?.id &&
              R.ehDisciplinar(r.type) &&
              !R.ehCancelada(r.status) &&
              r.collaboratorId === e.pessoa &&
              r.date === data &&
              !!r.matrixSubId &&
              r.matrixSubId === mx.matrixSubId,
          ) || null
        : null;
    const erros = R.errosPorEtapa({
      pessoa: e.pessoa,
      tipo: e.tipo,
      data,
      dias,
      situacao: e.situacao,
      comunicado: e.comunicado,
      motivo: e.motivo,
      propria,
      pedeCategoria: !!matriz && (R.ehDisciplinar(e.tipo) || !!C?.catsOf(e.tipo).length),
      linhaEscolhida: mx.rowId,
      linhaInvalida: !!linha && (!linha.active || linha.type !== e.tipo) && !(propria && propria.categoryId === linha.id),
      exigeDp: !!sub?.needsDP,
      exigeJuridico: !!sub?.needsLegal,
      podeFormalizar: D.dados().podeFormalizar,
      errosDoAviso,
      errosDoAtestado: atestado?.erros() || [],
      duplicada,
    });
    return { e, propria, linha, mx, sub, data, dias, valorDoAviso, erros };
  }

  /* ---------- Etapas ---------- */
  const podeIr = (i: number) => podeIrPara(i, ler().passo, !!ler().editando, conferir().erros);
  const irPara = (i: number) => mudar({ passo: Math.max(0, Math.min(R.ETAPAS.length - 1, i)), erro: "" });
  function avancar() {
    const falta = errosDaEtapa(conferir().erros, ler().passo);
    if (falta) {
      mudar({ erro: falta });
      return false;
    }
    irPara(ler().passo + 1);
    return true;
  }

  /* ---------- Abrir, fechar ---------- */
  function limpar() {
    for (const a of ler().anexos) D.soltar(a);
    mudar({ ...VAZIO() });
    matriz?.fillRow("", "", "");
    matriz?.clearAudio();
    aviso?.limpar();
    atestado?.limpar();
    pintarPecas({ tipo: true });
  }
  /** Fechar a janela pelo X ou pelo Esc: o site devolve o formulário; aqui só se limpa. */
  const resetar = () => {
    U.closeEditor(form);
    limpar();
  };
  function abrirNaJanela(titulo: string) {
    U.openEditor(form, titulo, resetar);
    form.closest("dialog")?.classList.add("compras-dialog", "largo", "compras-form-padrao");
    (
      window as unknown as { CicluzComprasUI?: { topoDoCartao?(no: HTMLElement): void } }
    ).CicluzComprasUI?.topoDoCartao?.(form);
    // Na janela, o anel e os rótulos dentro do campo se pintam de novo (o CSS da janela muda as larguras).
    repintar();
  }
  function novo(pessoa = "") {
    if (D.lojaDosDados.ler().carregado && !D.dados().podeEditar) {
      mudar({ aviso: "Registrar ocorrência é de quem tem a permissão de editar pessoas." });
      return;
    }
    limpar();
    mudar({ aviso: "", pessoa });
    if (pessoa) pintarPecas({ pessoa: true });
    abrirNaJanela("Nova ocorrência");
  }
  /** Cancelar do rodapé: sem nada escrito, fecha; com algo, pergunta antes de descartar. */
  function cancelar() {
    if (!ler().sujo) {
      resetar();
      mudar({ aviso: "Nada a descartar." });
    } else mudar({ janela: { tipo: "descartar" } });
  }
  function descartar() {
    resetar();
    mudar({ janela: null, aviso: "Alterações descartadas. Nenhuma ocorrência salva foi alterada." });
  }
  function editar(r: Ocorrencia) {
    limpar();
    const comMedico = { ...SEM_MEDICO, ...(r.medical || {}) };
    mudar({
      editando: r.id,
      titulo: "Editar ocorrência de " + dataBR(r.date),
      pessoa: r.collaboratorId,
      data: dataBR(r.date),
      tipo: r.type,
      dias: r.days ? String(r.days) : "",
      motivo: r.reason || "",
      observacao: r.note || "",
      medico: comMedico,
      manuais: R.MEDICOS.map(([k]) => k).filter((k) => comMedico[k]),
      situacao: r.status,
      comunicado: r.communicated === "SIM" || r.communicated === "NÃO" ? r.communicated : "",
      anexos: [...D.anexosDe(r.id)],
      janela: null,
      aviso:
        "Editando a ocorrência." +
        (r.hasMedical && !D.dados().podeVerSaude ? " Os dados médicos gravados ficam como estão." : ""),
    });
    aviso?.preencher(r.aviso);
    atestado?.preencher(r.atestado);
    pintarPecas({ tipo: true });
    matriz?.fillRow(r.categoryId || "", r.matrixCatId || "", r.matrixSubId || "");
    abrirNaJanela(ler().titulo);
  }
  /** Medida pela falta de aviso (09a): uma advertência nova com a mesma pessoa e data; a categoria e a confirmação ficam com o DP. */
  function lancarMedida(r: Ocorrencia) {
    if (!D.dados().podeEditar) return;
    limpar();
    const AV = (window as unknown as { CicluzOcorrenciasAviso?: { motivoDaMedida(d: string): string } })
      .CicluzOcorrenciasAviso;
    mudar({
      pessoa: r.collaboratorId,
      tipo: "ADVERTÊNCIA",
      situacao: fluxo().length ? "Registrado" : "Pendente",
      data: dataBR(r.date),
      motivo: AV?.motivoDaMedida(r.date) || "",
      janela: null,
      aviso:
        "Medida pela falta de aviso de " +
        dataBR(r.date) +
        ": escolha a categoria e confira antes de salvar. Nada foi gravado ainda.",
    });
    pintarPecas({ tipo: true });
    abrirNaJanela("Nova ocorrência");
  }

  /* ---------- Gravar ---------- */
  async function gravar() {
    const API = doSite().CicluzOcorrenciasApi;
    if (!API) return mudar({ erro: "A tela não carregou por completo. Recarregue a página." });
    const c = conferir();
    const etapa = primeiraEtapaComErro(c.erros);
    // Com erro, o lançamento volta à primeira etapa que tem erro e mostra o que falta nela.
    if (etapa >= 0) return mudar({ erro: errosDaEtapa(c.erros, etapa), passo: etapa });
    const { e, propria, linha, mx, sub } = c;
    let audio = propria?.audio || null,
      novoAudio = false;
    if (matriz?.hasAudio()) {
      const sv = await matriz.saveAudio();
      if (sv?.error) return mudar({ erro: sv.error });
      audio = sv?.meta || null;
      novoAudio = true;
    }
    // Dado médico só de quem vê saúde (undefined = não manda e o servidor mantém o gravado); tipo sem dado médico apaga.
    const medical: DadosMedicos | null | undefined = D.dados().podeVerSaude
      ? R.configDoTipo(e.tipo).medical
        ? (Object.fromEntries(R.MEDICOS.map(([k]) => [k, e.medico[k].trim()])) as DadosMedicos)
        : null
      : undefined;
    const f: Envio = {
      collaboratorId: e.pessoa,
      type: e.tipo,
      date: c.data,
      days: c.dias,
      rowId: mx.rowId || "",
      matrixCatId: mx.matrixCatId,
      matrixSubId: mx.matrixSubId,
      category: linha?.name || (mx.matrixLabel || "").split(" · ")[0] || "",
      subcategory: linha?.subcategory || "",
      document: matriz?.docText() || "",
      status: e.situacao,
      communicated: e.comunicado,
      reason: e.motivo,
      note: e.observacao,
      medical,
      exigeDp: !!sub?.needsDP,
      exigeJuridico: !!sub?.needsLegal,
      aviso: c.valorDoAviso,
      atestado: atestado?.valor() || null,
      versao: propria?.versao ?? null,
    };
    const res = await API.gravar(propria?.id || null, f);
    if ("erro" in res) {
      if (res.codigo === "OCORRENCIA_VERSAO") {
        mudar({ erro: res.erro });
        void D.recarregar();
      } else mudar({ erro: res.erro + " O formulário foi mantido." });
      return;
    }
    const gravada = res.estado.records.find((r) => r.id === res.id);
    if (gravada && audio) {
      if (novoAudio || !propria) API.guardarAudio(res.id, audio);
      gravada.audio = audio;
    }
    D.guardarAnexos(res.id, e.anexos);
    const anexos = e.anexos.length;
    mudar({ anexos: [] });
    matriz?.clearAudio();
    D.aplicar(res.estado);
    const msg = R.mensagemDeGravado(!!propria, e.tipo, gravada?.collaboratorName || "", c.data, c.dias, anexos);
    resetar();
    mudar({ aviso: msg });
  }
  async function salvar(ev: Event) {
    ev.preventDefault();
    if (ler().salvando) return;
    if (!D.dados().podeEditar || D.lojaDosDados.ler().falhou)
      return mudar({ erro: "Sem a lista do servidor ou sem permissão de editar: nada foi gravado." });
    mudar({ salvando: true, erro: "" });
    try {
      await gravar();
    } finally {
      mudar({ salvando: false });
    }
  }

  /** Cancelar a ocorrência (fica no histórico como Cancelada). Devolve a mensagem que impede, ou null. */
  async function cancelarOcorrencia(r: Ocorrencia): Promise<string | null> {
    const API = doSite().CicluzOcorrenciasApi;
    if (!API) return "A tela não carregou por completo. Recarregue a página.";
    if (
      !D.dados().podeFormalizar &&
      ehFormalizacaoDoDp(tipoDoRotulo(r.type) || "", situacaoDoRotulo(r.status) || "")
    )
      return MENSAGEM_SO_DP;
    const res = await API.cancelar(r);
    if ("erro" in res) {
      if (res.codigo === "OCORRENCIA_VERSAO") void D.recarregar();
      return res.erro;
    }
    D.aplicar(res.estado);
    // A ocorrência que se editava sumiu da lista: o formulário se limpa.
    if (ler().editando && !D.ocorrenciaPorId(ler().editando!)) resetar();
    mudar({ aviso: "Ocorrência cancelada." });
    return null;
  }

  return {
    loja,
    form,
    matriz,
    pecaAviso: aviso,
    pecaAtestado: atestado,
    fluxo,
    iso,
    editada,
    campo,
    medico,
    passoDeDias,
    conferir,
    podeIr,
    irPara,
    avancar,
    novo,
    cancelar,
    descartar,
    editar,
    lancarMedida,
    salvar,
    cancelarOcorrencia,
    repintar,
    mudar,
    abrirJanela: (janela: JanelaOcorrencia) => mudar({ janela }),
    fecharJanela: () => mudar({ janela: null }),
  };
}
export type ControleOcorrencias = ReturnType<typeof criarControle>;
