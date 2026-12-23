// Desenho de PDF com o pdf.js que vai com o site (dist/vendor/pdfjs): igual no computador e no celular.

type Pagina = {
  getViewport(o: { scale: number }): { width: number; height: number };
  render(o: { canvasContext: CanvasRenderingContext2D; viewport: unknown }): Tarefa;
};
type Tarefa = { promise: Promise<void>; cancel(): void };
type Pdf = { numPages: number; getPage(n: number): Promise<Pagina>; destroy(): void };
type PdfJs = { getDocument(endereco: string): { promise: Promise<Pdf> }; GlobalWorkerOptions: { workerSrc: string } };
const doSite = () => window as unknown as { pdfjsLib?: PdfJs };
const pasta = (arquivo: string) => new URL("vendor/pdfjs/" + arquivo, document.baseURI).href;

let lib: Promise<PdfJs> | null = null;
const carregar = () =>
  (lib ??= new Promise((ok, falha) => {
    const pronta = doSite().pdfjsLib;
    if (pronta) return ok(pronta);
    const s = document.createElement("script");
    s.src = pasta("pdf.min.js");
    s.onload = () => {
      const l = doSite().pdfjsLib!;
      l.GlobalWorkerOptions.workerSrc = pasta("pdf.worker.min.js");
      ok(l);
    };
    s.onerror = () => {
      lib = null;
      falha(new Error("pdfjs"));
    };
    document.head.append(s);
  }));

export type Visor = {
  paginas: HTMLCanvasElement[];
  zoom(): number;
  mudarZoom(z: number): Promise<void>;
  fechar(): void;
};
/** Desenha todas as páginas na caixa, na largura dela vezes o zoom. Volta assim que o arquivo abre; as páginas seguem uma a uma. */
export async function desenharPdf(caixa: HTMLElement, endereco: string): Promise<Visor> {
  const pdf = await (await carregar()).getDocument(endereco).promise;
  const paginas = Array.from({ length: pdf.numPages }, (_, i) => {
    const c = document.createElement("canvas");
    c.className = "docs-pdf-page";
    c.setAttribute("aria-label", "Página " + (i + 1) + " de " + pdf.numPages);
    caixa.append(c);
    return c;
  });
  let zoom = 1,
    vez = 0,
    tarefa: Tarefa | null = null;
  // Um desenho mais novo (zoom) ou fechar cancela a página da vez: esses cancelamentos são esperados.
  const desenhar = async () => {
    const minha = ++vez;
    tarefa?.cancel();
    const largura = Math.max(240, caixa.clientWidth - 16);
    try {
      // Todas ganham o tamanho final antes do desenho: ir a uma página nunca cai num layout que ainda muda.
      const lista: { pagina: Pagina; escala: number; c: HTMLCanvasElement }[] = [];
      for (const [i, c] of paginas.entries()) {
        const pagina = await pdf.getPage(i + 1);
        if (minha !== vez) return;
        const base = pagina.getViewport({ scale: 1 });
        const escala = (largura / base.width) * zoom;
        c.style.width = Math.round(base.width * escala) + "px";
        c.style.height = Math.round(base.height * escala) + "px";
        lista.push({ pagina, escala, c });
      }
      for (const { pagina, escala, c } of lista) {
        if (minha !== vez) return;
        const viewport = pagina.getViewport({ scale: escala * (window.devicePixelRatio || 1) });
        c.width = viewport.width;
        c.height = viewport.height;
        tarefa = pagina.render({ canvasContext: c.getContext("2d")!, viewport });
        await tarefa.promise;
        tarefa = null;
      }
    } catch {
      // A página que não desenhar fica em branco; as outras e os botões continuam.
    }
  };
  void desenhar();
  return {
    paginas,
    zoom: () => zoom,
    mudarZoom: (z) => {
      zoom = z;
      return desenhar();
    },
    fechar: () => {
      vez++;
      tarefa?.cancel();
      pdf.destroy();
    },
  };
}
