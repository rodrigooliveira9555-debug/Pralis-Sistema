/* Era dist/doc-capture.js (23/12/2026). Publica window.CicluzDocCapture.
   Bloco padrão de foto e anexo de documento (padrão da Nova Transferência, Rodrigo 26/11/2026): GRUPO com o título acima, quadro com a linha "Tipo do documento" (seleção à direita) e UMA linha "Anexos" que abre o painel com as origens (Usar câmera, Selecionar arquivo); a ajuda e o estado ficam abaixo do quadro, em letra pequena. A tela só escuta o evento 'doc-capture'
   (detail: file, source, side, block). Nos blocos com frenteVerso, "Usar câmera" tira duas fotos seguidas: depois da frente o mesmo botão pede o verso (side: frente, verso, unica). */
type Origem = "camera" | "file";
type Opcoes = { tipos?: string[]; frenteVerso?: boolean };
/** O bloco na tela; _abrir abre e fecha o painel das origens (criado no primeiro toque). */
type Bloco = HTMLElement & { _abrir?: (sim: boolean) => void };
type Site = {
  CicluzComprasUI?: { flutuante?(ancora: HTMLElement, painel: HTMLElement): (sim: boolean) => void };
};

export function ligarCapturaDeDocumento() {
  const site = window as unknown as Site;
  const ICON = {
    camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
    file: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  };
  const ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";
  const svg = (d: string) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
  const LABEL = { camera: "Usar câmera", file: "Selecionar arquivo" };
  const SETA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
  const opHtml = (kind: Origem) =>
    '<button type="button" class="transferencia-linha transferencia-linha-acao transferencia-folha-op" data-doc-pick="' +
    kind +
    '"><span class="transferencia-linha-rotulo">' +
    LABEL[kind] +
    '</span><span class="transferencia-circulo" aria-hidden="true">' +
    svg(ICON[kind]) +
    "</span></button>";
  function markup(title: string, help: string, opts: Opcoes = {}) {
    const tipos = opts.tipos
      ? '<label class="doc-capture-type">Tipo do documento<select aria-label="Tipo do documento">' +
        opts.tipos.map((t) => "<option>" + t + "</option>").join("") +
        "</select></label>"
      : "";
    return (
      '<div class="doc-capture"' +
      (opts.frenteVerso ? " data-doc-sides" : "") +
      '><strong class="doc-capture-titulo">' +
      title +
      '</strong><div class="doc-capture-quadro">' +
      tipos +
      '<div class="doc-capture-anexos transferencia-tela"><button type="button" class="transferencia-linha transferencia-linha-acao doc-capture-abre"><span class="transferencia-linha-rotulo">Anexos</span><span class="transferencia-linha-valor">Nenhum</span><span class="transferencia-seta" aria-hidden="true">' +
      SETA +
      '</span></button><div class="doc-capture-painel transferencia-tela compras-escolha-painel compras-aniv-painel compras-data-painel transferencia-anexos-painel" hidden><p class="transferencia-folha-titulo">Anexar documento</p><div class="transferencia-quadro">' +
      opHtml("camera") +
      opHtml("file") +
      '<button type="button" class="transferencia-linha transferencia-linha-acao transferencia-folha-op doc-capture-skip" hidden><span class="transferencia-linha-rotulo">Só a frente</span></button></div></div></div></div><p class="doc-capture-ajuda">' +
      help +
      '</p><p class="doc-capture-status" role="status"></p></div>'
    );
  }
  function create(title: string, help: string, opts?: Opcoes) {
    const t = document.createElement("template");
    t.innerHTML = markup(title, help, opts);
    return t.content.firstElementChild as Bloco;
  }
  /* Texto da linha de estado e liga/desliga os dois botões. */
  function estado(block: Bloco, { texto, ativo = true }: { texto?: string; ativo?: boolean } = {}) {
    const s = block.querySelector<HTMLElement>(".doc-capture-status");
    if (s && texto !== undefined)
      s.textContent =
        texto + (block.dataset["docNext"] === "verso" && !/verso/.test(texto) ? " Agora o verso do documento." : "");
    block.querySelectorAll<HTMLButtonElement>("[data-doc-pick], .doc-capture-abre").forEach((b) => {
      b.disabled = !ativo;
    });
    if (!ativo && block._abrir) block._abrir(false);
  }
  const tipo = (block: Element) => block.querySelector<HTMLSelectElement>(".doc-capture-type select")?.value || "";
  /* Volta o bloco ao estado normal (sem verso pendente). */
  const rotulo = (b: Element) => b.querySelector<HTMLElement>(".transferencia-linha-rotulo") || b;
  function zerarLado(block: Bloco) {
    delete block.dataset["docNext"];
    const cam = block.querySelector<HTMLElement>("[data-doc-pick=camera]");
    if (cam) rotulo(cam).textContent = LABEL.camera;
    const skip = block.querySelector<HTMLElement>(".doc-capture-skip");
    if (skip) skip.hidden = true;
  }
  function pedirVerso(block: Bloco) {
    block.dataset["docNext"] = "verso";
    rotulo(block.querySelector<HTMLElement>("[data-doc-pick=camera]")!).textContent = "Tirar foto do verso";
    block.querySelector<HTMLElement>(".doc-capture-skip")!.hidden = false;
    estado(block, { texto: "Frente enviada. Agora o verso do documento." });
  }
  document.addEventListener("change", (e) => {
    const t = e.target as Element;
    if (t.matches && t.matches(".doc-capture-type select")) zerarLado(t.closest<Bloco>(".doc-capture")!);
  });
  /* Linha Anexos: abre o painel flutuante (o mesmo da Nova Transferência); escolher uma origem ou "Só a frente" fecha. */
  function abrirPainel(block: Bloco) {
    const U = site.CicluzComprasUI,
      abre = block.querySelector<HTMLElement>(".doc-capture-abre"),
      painel = block.querySelector<HTMLElement>(".doc-capture-painel");
    if (!abre || !painel) return;
    if (!block._abrir) {
      if (U && U.flutuante) block._abrir = U.flutuante(abre, painel);
      else
        block._abrir = (sim) => {
          painel.hidden = !sim;
        };
    }
    block._abrir(painel.hidden);
  }
  document.addEventListener("click", (e) => {
    const ab = (e.target as Element).closest<HTMLButtonElement>(".doc-capture-abre");
    if (ab) {
      if (!ab.disabled) abrirPainel(ab.closest<Bloco>(".doc-capture")!);
      return;
    }
    const skip = (e.target as Element).closest(".doc-capture-skip");
    if (skip) {
      const bl = skip.closest<Bloco>(".doc-capture")!;
      if (bl._abrir) bl._abrir(false);
      zerarLado(bl);
      estado(bl, { texto: "Só a frente foi enviada." });
      return;
    }
    const b = (e.target as Element).closest<HTMLButtonElement>(".doc-capture [data-doc-pick]");
    if (!b || b.disabled) return;
    const block = b.closest<Bloco>(".doc-capture")!;
    if (block._abrir) block._abrir(false);
    const source = b.dataset["docPick"],
      input = document.createElement("input");
    input.type = "file";
    input.accept = source === "camera" ? "image/*" : ACCEPT;
    if (source === "camera") input.setAttribute("capture", "environment");
    input.onchange = () => {
      const file = input.files && input.files[0];
      if (!file) return;
      const duplo = source === "camera" && block.hasAttribute("data-doc-sides"),
        side = !duplo ? "unica" : block.dataset["docNext"] === "verso" ? "verso" : "frente";
      if (side !== "frente") zerarLado(block);
      const val = block.querySelector<HTMLElement>(".doc-capture-abre .transferencia-linha-valor");
      if (val) val.textContent = side === "verso" ? "Frente e verso" : "1 arquivo";
      block.dispatchEvent(new CustomEvent("doc-capture", { bubbles: true, detail: { file, source, side, block } }));
      if (side === "frente") pedirVerso(block);
    };
    input.click();
  });
  const api = { markup, create, estado, tipo, ICON };
  (window as unknown as { CicluzDocCapture: typeof api }).CicluzDocCapture = api;
}
