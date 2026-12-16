import {
  ehFormalizacaoDoDp,
  MENSAGEM_SO_DP,
  situacaoDoRotulo,
  tipoDoRotulo,
} from "@cicluz/shared/dp/ocorrencias-regras.ts";
import { conferirLancamento } from "./conferencia.ts";
import { errosDaEtapa, podeIrPara, primeiraEtapaComErro } from "../../site/etapas.ts";
import { dataBR, hoje, lerData } from "../../site/formato.ts";
import { criarLoja } from "../../site/loja.ts";
import * as D from "./dados.ts";
import * as R from "./regras.ts";
import * as F from "./falta.ts";
import * as M from "./matriz.ts";
import { doSite, type Achado, type AudioNota, type Leitura } from "./site.ts";
import type { Anexo, DadosMedicos, Envio, Ocorrencia } from "./tipos.ts";

// Controle de DES - Ocorrências (antes dist/occurrences.js): o lançamento em cinco etapas, a categoria (matriz.ts), o aviso da falta e
// o atestado (falta.ts), gravar, cancelar e as janelas. Tudo fica na loja do React; do site, só o áudio (dist/audio-nota.js).

export type CamposMedicos = Record<R.CampoMedico, string>;
const SEM_MEDICO: CamposMedicos = { clinic: "", cid: "", doctor: "", crm: "" };

export type JanelaOcorrencia =
  | { tipo: "detalhes"; id: string }
  | { tipo: "cancelar"; id: string }
  | { tipo: "descartar" }
  | { tipo: "arquivos"; anexos: Anexo[] }
  | { tipo: "leitura"; achado: Achado; leitura: Leitura; anexo: Anexo }
  | { tipo: "previa" };

export type EstadoOcorrencias = {
  editando: string | null;
  titulo: string;
  pessoa: string;
  busca: string;
  /** DD/MM/AAAA, como digitado. */
  data: string;
  tipo: string;
  /** A categoria (lista do DP) e a linha do cadastro de DES - Tipos de Ocorrência (a subcategoria). */
  categoria: string;
  linha: string;
  /** O período do histórico da pessoa na categoria (De e Até em DD/MM/AAAA). */
  historico: { faixa: M.Faixa; de: string; ate: string };
  dias: string;
  motivo: string;
  observacao: string;
  medico: CamposMedicos;
  /** Campos médicos preenchidos pela leitura do documento (a nota diz quais) e os digitados à mão (a leitura não os troca sozinha). */
  lidos: R.CampoMedico[];
  manuais: R.CampoMedico[];
  situacao: string;
  comunicado: string;
  avisoFalta: F.FormAviso;
  atestado: F.FormAtestado;
  anexos: Anexo[];
  /** O documento sendo lido agora (a leitura local, com o andamento) e o aviso da área de anexos. */
  lendo: { id: string; pct: number } | null;
  avisoDosAnexos: string;
  passo: number;
  erro: string;
  aviso: string;
  salvando: boolean;
  sujo: boolean;
  /** Sobe quando algo de fora muda (o catálogo, o áudio, a janela abriu): o anel e os rótulos se repintam. */
  pintura: number;
  /** Sobe a cada formulário novo: as peças com estado próprio (os botões do WhatsApp) voltam ao início. */
  abertura: number;
  janela: JanelaOcorrencia | null;
};
const VAZIO = (): Omit<EstadoOcorrencias, "aviso" | "janela" | "abertura"> => ({
  editando: null,
  titulo: "Nova ocorrência",
  pessoa: "",
  busca: "",
  data: dataBR(hoje()),
  tipo: "",
  categoria: "",
  linha: "",
  historico: { faixa: "90", de: "", ate: "" },
  dias: "",
  motivo: "",
  observacao: "",
  medico: { ...SEM_MEDICO },
  lidos: [],
  manuais: [],
  situacao: "Pendente",
  comunicado: "",
  avisoFalta: { ...F.AVISO_VAZIO },
  atestado: { ...F.ATESTADO_VAZIO, gravado: { ciencia: "", prazo: "" } },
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
};

export function criarControle(U: U, form: HTMLFormElement) {
  const loja = criarLoja<EstadoOcorrencias>({ ...VAZIO(), aviso: "", janela: null, abertura: 0 });
  const ler = () => loja.ler();
  const mudar = (p: Partial<EstadoOcorrencias>) => loja.mudar(p);
  const repintar = () => mudar({ pintura: ler().pintura + 1 });
  const iso = () => lerData(ler().data);
  const editada = () => (ler().editando ? D.ocorrenciaPorId(ler().editando!) || null : null);
  const fluxo = () => doSite().CicluzMatrix?.FLOW || [];
  const S = doSite();

  /* ---------- O áudio do site (criado uma vez; fica só neste aparelho) ---------- */
  const audio: AudioNota | null =
    S.CicluzAudioNota?.criar({
      rotulo: "Observação por áudio (opcional)",
      classe: "uniforms-wide matrix-audio",
      aoSalvar: "a ocorrência",
    }) || null;

  /* ---------- Campos ---------- */
  function campo<K extends keyof EstadoOcorrencias>(k: K, v: EstadoOcorrencias[K]) {
    mudar({ [k]: v, sujo: true } as Partial<EstadoOcorrencias>);
    if (k === "tipo") {
      // Situação do fluxo do tipo: a de agora se valer para ele; senão Registrado (disciplinar) ou Pendente.
      const lista = R.ehDisciplinar(String(v)) && fluxo().length ? fluxo() : R.SITUACOES;
      if (!lista.some(([s]) => s === ler().situacao))
        mudar({ situacao: R.ehDisciplinar(String(v)) && fluxo().length ? "Registrado" : "Pendente" });
      // Tipo novo: a categoria e a subcategoria voltam ao início (as do tipo são outras).
      mudar({ categoria: "", linha: "" });
    } else if (k === "categoria") mudar({ linha: "" });
  }
  /** Os campos do aviso da falta e do atestado. */
  const avisoFalta = (p: Partial<F.FormAviso>) => mudar({ avisoFalta: { ...ler().avisoFalta, ...p }, sujo: true });
  const atestado = (p: Partial<F.FormAtestado>) => mudar({ atestado: { ...ler().atestado, ...p }, sujo: true });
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

  /* ---------- Conferência (conferencia.ts) ---------- */
  const conferir = () => conferirLancamento(ler());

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
    mudar({ ...VAZIO(), abertura: ler().abertura + 1 });
    audio?.limpar();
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
    // A linha do cadastro pelo id e, se ela não estiver mais no servidor, pelo tipo + categoria + subcategoria (como a matriz antiga).
    const linha =
      M.linhaPorId(r.categoryId) ||
      (r.matrixCatId && r.matrixSubId
        ? M.linhasDoTipo(r.type).find((x) => x.catId === r.matrixCatId && x.subId === r.matrixSubId) || null
        : null);
    mudar({
      editando: r.id,
      titulo: "Editar ocorrência de " + dataBR(r.date),
      pessoa: r.collaboratorId,
      data: dataBR(r.date),
      tipo: r.type,
      categoria: linha?.catId || r.matrixCatId || "",
      linha: linha?.id || "",
      dias: r.days ? String(r.days) : "",
      motivo: r.reason || "",
      observacao: r.note || "",
      medico: comMedico,
      manuais: R.MEDICOS.map(([k]) => k).filter((k) => comMedico[k]),
      situacao: r.status,
      comunicado: r.communicated === "SIM" || r.communicated === "NÃO" ? r.communicated : "",
      avisoFalta: F.formDoAviso(r.aviso),
      atestado: F.formDoAtestado(r.atestado),
      anexos: [...D.anexosDe(r.id)],
      janela: null,
      aviso:
        "Editando a ocorrência." +
        (r.hasMedical && !D.dados().podeVerSaude ? " Os dados médicos gravados ficam como estão." : ""),
    });
    abrirNaJanela(ler().titulo);
  }
  /** Medida pela falta de aviso (09a): uma advertência nova com a mesma pessoa e data; a categoria e a confirmação ficam com o DP. */
  function lancarMedida(r: Ocorrencia) {
    if (!D.dados().podeEditar) return;
    limpar();
    mudar({
      pessoa: r.collaboratorId,
      tipo: "ADVERTÊNCIA",
      situacao: fluxo().length ? "Registrado" : "Pendente",
      data: dataBR(r.date),
      motivo: F.motivoDaMedida(r.date),
      janela: null,
      aviso:
        "Medida pela falta de aviso de " +
        dataBR(r.date) +
        ": escolha a categoria e confira antes de salvar. Nada foi gravado ainda.",
    });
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
    let audioGravado = propria?.audio || null,
      novoAudio = false;
    if (audio?.temNovo()) {
      const sv = await audio.guardar();
      if (sv?.error) return mudar({ erro: sv.error });
      audioGravado = sv?.meta || null;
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
      document: M.documentoDaLinha(mx.rowId).texto,
      status: e.situacao,
      communicated: e.comunicado,
      reason: e.motivo,
      note: e.observacao,
      medical,
      exigeDp: !!sub?.needsDP,
      exigeJuridico: !!sub?.needsLegal,
      aviso: c.valorDoAviso,
      atestado: F.valorDoAtestado(e.tipo, e.atestado),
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
    if (gravada && audioGravado) {
      if (novoAudio || !propria) API.guardarAudio(res.id, audioGravado);
      gravada.audio = audioGravado;
    }
    D.guardarAnexos(res.id, e.anexos);
    const anexos = e.anexos.length;
    mudar({ anexos: [] });
    audio?.limpar();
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
    if (!D.dados().podeFormalizar && ehFormalizacaoDoDp(tipoDoRotulo(r.type) || "", situacaoDoRotulo(r.status) || ""))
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
    audio,
    avisoFalta,
    atestado,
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
