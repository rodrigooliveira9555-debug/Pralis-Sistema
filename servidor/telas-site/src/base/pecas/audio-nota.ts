/*
 * Era dist/audio-nota.js (23/12/2026). Publica window.CicluzAudioNota.
 * Observação em áudio: peça única de gravação, usada em Ocorrências e em RET - Patrimônios.
 * O áudio fica no IndexedDB de Documentações (nunca no localStorage) e não sai do aparelho:
 * não sincroniza com o servidor e não tem transcrição automática. O cadastro guarda só a
 * referência { id, type, size, seconds }.
 */

/** A referência do áudio guardada no cadastro. */
type Referencia = { id: string; type: string; size: number; seconds: number };
type Gravacao = { blob: Blob; segundos: number };
type Site = {
  /** Os arquivos de Documentações neste aparelho (src/telas/documentos, IndexedDB). */
  CicluzDocuments?: {
    files?: { get(id: string): Promise<Blob | null | undefined>; put(id: string, b: Blob): Promise<unknown> };
  };
};

export function ligarAudioNota() {
  const site = window as unknown as Site;
  function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, texto?: string | null) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (texto !== undefined && texto !== null) n.textContent = texto;
    return n;
  }
  function botao(texto: string, acao: () => void) {
    const b = el("button", "btn secondary", texto);
    b.type = "button";
    b.onclick = acao;
    return b;
  }
  const novoId = () =>
    crypto.randomUUID ? crypto.randomUUID() : "a" + Date.now().toString(36) + Math.random().toString(36).slice(2);
  const arquivos = () => site.CicluzDocuments && site.CicluzDocuments.files;

  /** Endereço temporário para ouvir um áudio já guardado; null se não estiver neste aparelho. */
  async function ouvir(meta: Referencia | null | undefined) {
    try {
      const b = meta && arquivos() ? await arquivos()!.get(meta.id) : null;
      return b ? URL.createObjectURL(b) : null;
    } catch {
      return null;
    }
  }

  /**
   * Só a gravação, sem tela (13/12/2026): usada aqui no criar() e na mensagem do Enviar, que tem o desenho novo.
   * Devolve { suporta, iniciar() (pede o microfone), parar() → Promise<{ blob, segundos } | null>, gravando(), segundos() }.
   */
  function gravador() {
    // Navegador antigo, ou página sem https, não tem o microfone: o tipo diz que sempre existe, por isso o Partial.
    const midia: Partial<MediaDevices> | undefined = navigator.mediaDevices;
    const suporta = !!(midia && midia.getUserMedia && (window as Partial<typeof globalThis>).MediaRecorder);
    let rec: MediaRecorder | null = null;
    let inicio = 0;
    let pronto: Promise<Gravacao> | null = null;
    async function iniciar() {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const partes: Blob[] = [];
      const r = new MediaRecorder(stream);
      r.ondataavailable = (e) => {
        if (e.data.size) partes.push(e.data);
      };
      pronto = new Promise((resolve) => {
        r.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          const segundos = Math.max(1, Math.round((Date.now() - inicio) / 1000));
          rec = null;
          pronto = null;
          resolve({ blob: new Blob(partes, { type: r.mimeType || "audio/webm" }), segundos });
        };
      });
      inicio = Date.now();
      rec = r;
      r.start();
    }
    function parar(): Promise<Gravacao | null> {
      const p = pronto || Promise.resolve(null);
      try {
        if (rec) rec.stop();
      } catch {
        /* já parado */
      }
      return p;
    }
    return {
      suporta,
      iniciar,
      parar,
      gravando: () => !!rec,
      segundos: () => (rec ? Math.floor((Date.now() - inicio) / 1000) : 0),
    };
  }

  /**
   * rotulo: título do bloco ('' quando a seção já tem o título); classe: classes extras da caixa; aoSalvar: o que salva o áudio
   * ("a ocorrência", "o bem"), usado na frase de orientação.
   */
  function criar({ rotulo = "Observação em áudio (opcional)", classe = "", aoSalvar = "o cadastro" } = {}) {
    const caixa = el("div", ("audio-nota " + classe).trim());
    const g = gravador();
    let blob: Blob | null = null;
    let url = "";
    let segundos = 0;
    let guardado: Referencia | null = null; // áudio já salvo no cadastro (referência)
    const msg = el("p", "profiles-note");
    msg.setAttribute("role", "status");
    const player = el("audio");
    player.controls = true;
    player.hidden = true;
    const bGravar = botao("Gravar áudio", gravar);
    const bParar = botao("Parar gravação", parar);
    const bDescartar = botao("Descartar áudio", descartar);
    const bOuvir = botao("Ouvir áudio", tocarGuardado);
    bParar.hidden = bDescartar.hidden = bOuvir.hidden = true;
    const suporta = g.suporta;
    const ferramentas = el("div", "people-banner-tools");
    ferramentas.append(bGravar, bParar, bOuvir, bDescartar);
    if (rotulo) caixa.append(el("span", "uniforms-enum-label", rotulo));
    caixa.append(ferramentas, msg, player);
    const info = suporta
      ? "O áudio é gravado e guardado só neste aparelho. Não há transcrição automática: digite ou revise o texto da observação à mão."
      : "Gravação de áudio indisponível neste navegador: digite a observação.";
    msg.textContent = info;
    bGravar.disabled = !suporta;

    function soltarUrl() {
      if (url) URL.revokeObjectURL(url);
      url = "";
      player.removeAttribute("src");
      player.hidden = true;
    }
    async function gravar() {
      msg.textContent = "";
      try {
        await g.iniciar();
        bGravar.hidden = true;
        bParar.hidden = false;
        bOuvir.hidden = true;
        bDescartar.hidden = true;
        msg.textContent = "Gravando…";
      } catch {
        msg.textContent =
          "Não foi possível acessar o microfone. Verifique a permissão do navegador ou digite a observação.";
      }
    }
    async function parar() {
      const r = await g.parar();
      if (!r) return;
      segundos = r.segundos;
      blob = r.blob;
      soltarUrl();
      url = URL.createObjectURL(blob);
      player.src = url;
      player.hidden = false;
      bDescartar.hidden = false;
      bGravar.hidden = false;
      bParar.hidden = true;
      bOuvir.hidden = true;
      msg.textContent = "Áudio gravado (" + segundos + " s). Ouça, descarte ou salve " + aoSalvar + " para guardá-lo.";
    }
    function descartar() {
      blob = null;
      guardado = null;
      soltarUrl();
      bDescartar.hidden = true;
      bOuvir.hidden = true;
      msg.textContent = "Áudio descartado.";
    }
    async function tocarGuardado() {
      const u = await ouvir(guardado);
      if (!u) {
        msg.textContent = "Este áudio foi gravado em outro aparelho e não está disponível aqui.";
        return;
      }
      soltarUrl();
      url = u;
      player.src = u;
      player.hidden = false;
      player.play().catch(() => {});
    }
    /** Mostra o áudio que o cadastro já tem (edição). */
    function definir(meta: Referencia | null | undefined) {
      blob = null;
      soltarUrl();
      guardado = meta || null;
      bOuvir.hidden = bDescartar.hidden = !guardado;
      msg.textContent = guardado
        ? "Áudio guardado (" + guardado.seconds + " s). Ouça, descarte ou grave outro no lugar."
        : info;
    }
    /**
     * Guarda a gravação nova e devolve { meta }; sem gravação nova devolve { meta: a referência
     * que já existia (ou null, se foi descartada) }. Falha: { error }.
     */
    async function guardar(): Promise<{ meta: Referencia | null } | { error: string }> {
      if (!blob) return { meta: guardado };
      const id = novoId();
      try {
        await arquivos()!.put(id, blob);
      } catch {
        return { error: "Não foi possível guardar o áudio neste navegador." };
      }
      return { meta: { id, type: blob.type, size: blob.size, seconds: segundos } };
    }
    function limpar() {
      parar();
      blob = null;
      guardado = null;
      soltarUrl();
      bDescartar.hidden = true;
      bOuvir.hidden = true;
      bGravar.hidden = false;
      bParar.hidden = true;
      msg.textContent = info;
    }

    return { no: caixa, temNovo: () => !!blob, gravando: () => !bParar.hidden, guardar, definir, limpar };
  }

  const api = { criar, ouvir, gravador };
  (window as unknown as { CicluzAudioNota: typeof api }).CicluzAudioNota = api;
}
