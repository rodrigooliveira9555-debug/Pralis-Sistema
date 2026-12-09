import { useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent, JSX, PointerEvent as EventoPonteiro } from "react";
import { ScannerNucleo as N } from "@cicluz/shared";

// Escanear documento (porte para React de dist/scanner-documento.js, com o mesmo fluxo e as mesmas mensagens): fotografa ou escolhe
// fotos de um documento, ajusta cada página (recorte com os 4 cantos, correção de perspectiva, giro, tons de cinza, preto e branco,
// contraste), ordena as páginas e gera um único PDF. Tudo acontece neste aparelho: a câmera só é pedida quando a janela abre (depois do
// toque de quem abriu), nenhuma imagem é enviada a lugar nenhum, não há OCR e o conteúdo do documento nunca é reescrito. A decisão do
// recorte é do usuário (não há detecção automática de bordas). As regras de imagem e o PDF estão em shared/src/scanner-nucleo.ts.

type Imagem = N.Imagem;
type Ponto = N.Ponto;
type Pagina = { id: number; base: Imagem; filtro: N.IdFiltro };
type Vista = "paginas" | "camera" | "editar" | "pdf";

const LADO_MAX = 2200;
const BORDA = 18; // folga em volta da prévia para os cantos ficarem inteiros na tela

function paraCanvas(img: Imagem): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  c.getContext("2d")?.putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
  return c;
}
function deFonte(fonte: CanvasImageSource, w: number, h: number): Imagem {
  const k = Math.min(1, LADO_MAX / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(fonte, 0, 0, c.width, c.height);
  const d = ctx.getImageData(0, 0, c.width, c.height);
  return { width: d.width, height: d.height, data: d.data };
}
async function deArquivo(arq: File): Promise<Imagem> {
  if (typeof createImageBitmap === "function") {
    const bm = await createImageBitmap(arq);
    const r = deFonte(bm, bm.width, bm.height);
    bm.close();
    return r;
  }
  const url = URL.createObjectURL(arq);
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    return deFonte(im, im.naturalWidth, im.naturalHeight);
  } finally {
    URL.revokeObjectURL(url);
  }
}
const jpegDe = (img: Imagem): Promise<Uint8Array> =>
  new Promise((ok, falha) =>
    paraCanvas(img).toBlob(
      (b) => {
        if (!b) {
          falha(new Error("jpeg"));
          return;
        }
        b.arrayBuffer().then((buf) => ok(new Uint8Array(buf)), falha);
      },
      "image/jpeg",
      0.82,
    ),
  );
const quadTotal = (img: Imagem): Ponto[] => [
  { x: 0, y: 0 },
  { x: img.width, y: 0 },
  { x: img.width, y: img.height },
  { x: 0, y: img.height },
];

/** Desenha a prévia (com a folga) e o quadrilátero amarelo com os 4 cantos. */
function pintar(tela: HTMLCanvasElement, fundo: HTMLCanvasElement, quad: readonly Ponto[], larguraBase: number): void {
  const ctx = tela.getContext("2d");
  if (!ctx) return;
  const k = (tela.width - 2 * BORDA) / larguraBase;
  ctx.clearRect(0, 0, tela.width, tela.height);
  ctx.drawImage(fundo, BORDA, BORDA, tela.width - 2 * BORDA, tela.height - 2 * BORDA);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#ffd400";
  ctx.fillStyle = "rgba(255,212,0,.9)";
  ctx.beginPath();
  quad.forEach((p, i) =>
    i ? ctx.lineTo(BORDA + p.x * k, BORDA + p.y * k) : ctx.moveTo(BORDA + p.x * k, BORDA + p.y * k),
  );
  ctx.closePath();
  ctx.stroke();
  quad.forEach((p) => {
    ctx.beginPath();
    ctx.arc(BORDA + p.x * k, BORDA + p.y * k, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#333";
    ctx.stroke();
    ctx.strokeStyle = "#ffd400";
  });
}

function Miniatura(props: { img: Imagem; filtro: N.IdFiltro; rotulo: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { img, filtro } = props;
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const f = N.filtro(img, filtro);
    c.width = f.width;
    c.height = f.height;
    c.getContext("2d")?.putImageData(new ImageData(f.data, f.width, f.height), 0, 0);
  }, [img, filtro]);
  return <canvas ref={ref} className="escaner-miniatura" role="img" aria-label={props.rotulo} />;
}

export function EscanerDocumento(props: {
  titulo: string; // ex.: "Escanear documento"
  nomeBase: string; // ex.: "Documento digitalizado" (nome do PDF)
  aoConcluir: (arquivo: File) => Promise<string | undefined>; // devolve mensagem de erro ou undefined
  aoFechar: () => void;
}): JSX.Element {
  const janela = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const arqIn = useRef<HTMLInputElement>(null);
  const fluxo = useRef<MediaStream | null>(null);
  const geracao = useRef(0); // cada pedido de câmera tem um número: a resposta de um pedido antigo é descartada
  const proximoId = useRef(1);
  const pdfFeito = useRef<Blob | null>(null);
  const urlPdfRef = useRef("");
  const fundo = useRef<HTMLCanvasElement | null>(null);
  const quad = useRef<Ponto[]>([]);
  const arrastando = useRef(-1);

  const [paginas, setPaginas] = useState<Pagina[]>([]);
  const [vista, setVista] = useState<Vista>("paginas");
  const [msg, setMsg] = useState("");
  const [msgEd, setMsgEd] = useState("");
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [urlPdf, setUrlPdf] = useState("");
  const [atualId, setAtualId] = useState<number | null>(null);

  const atual = paginas.find((p) => p.id === atualId) ?? null;
  const atualBase = atual?.base;
  const atualFiltro = atual?.filtro;

  /** Toda mudança nas páginas invalida o PDF já gerado. */
  const mudarPaginas = (f: (ps: Pagina[]) => Pagina[]) => {
    pdfFeito.current = null;
    setPaginas(f);
  };
  const novaPagina = (img: Imagem) => {
    const id = proximoId.current++;
    mudarPaginas((ps) => [...ps, { id, base: img, filtro: "original" }]);
  };

  /* ---- Câmera (só abre depois do toque) ---- */
  const pararCamera = useCallback(() => {
    geracao.current++;
    fluxo.current?.getTracks().forEach((t) => t.stop());
    fluxo.current = null;
    if (video.current) video.current.srcObject = null;
  }, []);
  const abrirCamera = useCallback(async () => {
    setMsg("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setMsg('A câmera não está disponível neste navegador. Use "Escolher foto".');
      setVista("paginas");
      return;
    }
    pararCamera();
    const minha = ++geracao.current;
    try {
      const f = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 } },
        audio: false,
      });
      if (minha !== geracao.current) {
        f.getTracks().forEach((t) => t.stop());
        return;
      }
      fluxo.current = f;
      const v = video.current;
      if (v) {
        v.srcObject = f;
        await v.play().catch(() => {});
      }
      setVista("camera");
    } catch {
      if (minha !== geracao.current) return;
      pararCamera();
      setMsg("Não foi possível usar a câmera (permissão negada ou câmera ausente). Escolha uma foto já tirada.");
      setVista("paginas");
    }
  }, [pararCamera]);

  // A janela abre já pedindo a câmera: quem a mostra o faz depois do toque em "Escanear". Ao fechar, a câmera para e a prévia do PDF
  // sai da memória.
  useEffect(() => {
    const d = janela.current;
    if (d && !d.open) d.showModal();
    void abrirCamera();
    return () => {
      pararCamera();
      if (urlPdfRef.current) URL.revokeObjectURL(urlPdfRef.current);
      urlPdfRef.current = "";
    };
  }, [abrirCamera, pararCamera]);

  function capturar() {
    const v = video.current;
    if (!v || !v.videoWidth) {
      setMsg("A câmera ainda não está pronta.");
      return;
    }
    novaPagina(deFonte(v, v.videoWidth, v.videoHeight));
    pararCamera();
    setVista("paginas");
    setMsg('Página capturada. Use "Ajustar" para recortar e melhorar a leitura.');
  }

  async function escolheuArquivos(e: ChangeEvent<HTMLInputElement>) {
    const lista = [...(e.currentTarget.files ?? [])];
    e.currentTarget.value = "";
    setMsg("");
    for (const a of lista) {
      if (!/^image\//.test(a.type)) {
        setMsg(a.name + ": escolha uma foto (JPEG, PNG ou WebP).");
        continue;
      }
      try {
        novaPagina(await deArquivo(a));
      } catch {
        setMsg("Não foi possível abrir " + a.name + ".");
      }
    }
    setVista("paginas");
  }

  /* ---- Ajustar uma página ---- */
  useEffect(() => {
    const t = tela.current;
    if (!t || !atualBase || !atualFiltro) return;
    const f = paraCanvas(N.filtro(atualBase, atualFiltro));
    fundo.current = f;
    const k = Math.min(1, 900 / f.width);
    t.width = Math.round(f.width * k) + 2 * BORDA;
    t.height = Math.round(f.height * k) + 2 * BORDA;
    pintar(t, f, quad.current, atualBase.width);
  }, [atualBase, atualFiltro]);

  const repintar = () => {
    if (tela.current && fundo.current && atual) pintar(tela.current, fundo.current, quad.current, atual.base.width);
  };
  const ponto = (e: EventoPonteiro<HTMLCanvasElement>, base: Imagem) => {
    const t = e.currentTarget;
    const r = t.getBoundingClientRect();
    const cx = t.width / r.width;
    const cy = t.height / r.height;
    const k = (t.width - 2 * BORDA) / base.width;
    return {
      x: Math.min(base.width, Math.max(0, ((e.clientX - r.left) * cx - BORDA) / k)),
      y: Math.min(base.height, Math.max(0, ((e.clientY - r.top) * cy - BORDA) / k)),
      k: cx / k,
    };
  };
  function tocouTela(e: EventoPonteiro<HTMLCanvasElement>) {
    if (!atual) return;
    const p = ponto(e, atual.base);
    let melhor = -1;
    let dMin = 36 * p.k;
    quad.current.forEach((q, i) => {
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < dMin) {
        dMin = d;
        melhor = i;
      }
    });
    if (melhor >= 0) {
      arrastando.current = melhor;
      e.currentTarget.setPointerCapture(e.pointerId);
      e.preventDefault();
    }
  }
  function arrastou(e: EventoPonteiro<HTMLCanvasElement>) {
    if (arrastando.current < 0 || !atual) return;
    const p = ponto(e, atual.base);
    const i = arrastando.current;
    quad.current = quad.current.map((q, j) => (j === i ? { x: p.x, y: p.y } : q));
    repintar();
  }
  const soltou = () => {
    arrastando.current = -1;
  };

  function editar(p: Pagina) {
    quad.current = quadTotal(p.base);
    setMsgEd("");
    setAtualId(p.id);
    setVista("editar");
  }
  const mudaBase = (nova: Imagem) => {
    if (!atual) return;
    const id = atual.id;
    quad.current = quadTotal(nova);
    mudarPaginas((ps) => ps.map((p) => (p.id === id ? { ...p, base: nova } : p)));
  };
  function aplicarRecorte() {
    if (!atual) return;
    setMsgEd("");
    const r = N.recortar(atual.base, quad.current, LADO_MAX);
    if (!r) {
      setMsgEd("Os 4 cantos precisam formar uma área válida (sem cruzar).");
      return;
    }
    mudaBase(r);
  }
  function escolherFiltro(id: N.IdFiltro) {
    if (!atual) return;
    const alvo = atual.id;
    mudarPaginas((ps) => ps.map((p) => (p.id === alvo ? { ...p, filtro: id } : p)));
  }

  /* ---- PDF ---- */
  async function gerarPdf(): Promise<Blob> {
    if (!paginas.length) throw new Error("Adicione ao menos uma página.");
    const itens: N.PaginaPdf[] = [];
    for (const p of paginas) {
      const f = N.filtro(p.base, p.filtro);
      itens.push({ jpeg: await jpegDe(f), largura: f.width, altura: f.height });
    }
    return new Blob([N.gerarPdf(itens)], { type: "application/pdf" });
  }
  async function preparar(): Promise<Blob> {
    const pdf = pdfFeito.current ?? (await gerarPdf());
    pdfFeito.current = pdf;
    if (urlPdfRef.current) URL.revokeObjectURL(urlPdfRef.current);
    urlPdfRef.current = URL.createObjectURL(pdf);
    setUrlPdf(urlPdfRef.current);
    return pdf;
  }
  const nomeArquivo = () => props.nomeBase + " " + new Date().toISOString().slice(0, 10) + ".pdf";
  async function visualizar() {
    setMsg("Gerando o PDF…");
    try {
      await preparar();
      setMsg("PDF com " + paginas.length + (paginas.length === 1 ? " página." : " páginas."));
      setVista("pdf");
    } catch (e) {
      setMsg((e instanceof Error && e.message) || "Não foi possível gerar o PDF.");
    }
  }
  async function baixar() {
    try {
      await preparar();
      const a = document.createElement("a");
      a.href = urlPdfRef.current;
      a.download = nomeArquivo();
      document.body.append(a);
      a.click();
      a.remove();
    } catch {
      setMsg("Não foi possível baixar o PDF.");
    }
  }

  /* ---- Usar PDF: entrega o arquivo a quem abriu; com erro, a janela fica aberta ---- */
  async function usarPdf() {
    if (salvando) return;
    if (!paginas.length) {
      setErro("Adicione ao menos uma página.");
      return;
    }
    setSalvando(true);
    setErro("");
    let falha: string | undefined;
    try {
      let blob: Blob | null = null;
      try {
        blob = await preparar();
      } catch {
        falha = "Não foi possível gerar o PDF.";
      }
      if (blob) falha = await props.aoConcluir(new File([blob], nomeArquivo(), { type: "application/pdf" }));
    } catch {
      falha = "Não foi possível salvar. Tente de novo.";
    } finally {
      setSalvando(false);
    }
    if (falha) {
      setErro(falha);
      return;
    }
    fechar();
  }
  /** Fecha a janela: a câmera para na hora, mesmo que quem abriu demore a tirar o componente da tela. */
  function fechar() {
    pararCamera();
    props.aoFechar();
  }

  const conta = paginas.length
    ? paginas.length + (paginas.length === 1 ? " página" : " páginas") + " no documento."
    : "Nenhuma página ainda.";

  return (
    <dialog
      ref={janela}
      className="janela escaner-janela"
      aria-label={props.titulo}
      onClose={(e) => {
        if (e.target === e.currentTarget) fechar();
      }}
    >
      <div className="janela-topo">
        <h2>{props.titulo}</h2>
        <button type="button" className="botao-icone" aria-label="Fechar" onClick={fechar}>
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <div className="janela-conteudo">
        <p className="texto-suave escaner-msg" role="status">
          {msg}
        </p>

        <div className="escaner-vista" hidden={vista !== "paginas"}>
          <div className="botoes">
            <button type="button" className="botao" onClick={() => void abrirCamera()}>
              Tirar foto
            </button>
            <button type="button" className="botao" onClick={() => arqIn.current?.click()}>
              Escolher foto
            </button>
            <button type="button" className="botao" disabled={!paginas.length} onClick={() => void visualizar()}>
              Visualizar PDF
            </button>
          </div>
          <p className="texto-suave">{conta}</p>
          {paginas.length ? (
            <div className="escaner-paginas">
              {paginas.map((p, k) => {
                const rot = (r: string) => r + " (página " + (k + 1) + ")";
                const mover = (para: number) =>
                  mudarPaginas((ps) => {
                    const novo = [...ps];
                    const [tirada] = novo.splice(k, 1);
                    if (tirada) novo.splice(para, 0, tirada);
                    return novo;
                  });
                return (
                  <div key={p.id} className="escaner-pagina">
                    <Miniatura img={p.base} filtro={p.filtro} rotulo={"Página " + (k + 1)} />
                    <b>Página {k + 1}</b>
                    <div className="escaner-acoes">
                      <button type="button" className="botao" aria-label={rot("Ajustar")} onClick={() => editar(p)}>
                        Ajustar
                      </button>
                      <button
                        type="button"
                        className="botao"
                        aria-label={rot("Subir")}
                        disabled={k === 0}
                        onClick={() => mover(k - 1)}
                      >
                        Subir
                      </button>
                      <button
                        type="button"
                        className="botao"
                        aria-label={rot("Descer")}
                        disabled={k === paginas.length - 1}
                        onClick={() => mover(k + 1)}
                      >
                        Descer
                      </button>
                      <button
                        type="button"
                        className="botao"
                        aria-label={rot("Remover")}
                        onClick={() => mudarPaginas((ps) => ps.filter((x) => x.id !== p.id))}
                      >
                        Remover
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
          <input
            ref={arqIn}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/*"
            multiple
            hidden
            onChange={(e) => void escolheuArquivos(e)}
          />
          <small className="texto-suave">
            Fotografe cada folha ou escolha fotos já tiradas. Ajuste, ordene e gere um PDF único. Nada sai deste
            aparelho.
          </small>
        </div>

        <div className="escaner-vista" hidden={vista !== "camera"}>
          <video ref={video} className="escaner-video" muted playsInline />
          <div className="botoes">
            <button
              type="button"
              className="botao"
              onClick={() => {
                pararCamera();
                setVista("paginas");
              }}
            >
              Voltar
            </button>
            <button type="button" className="botao botao-cheio" onClick={capturar}>
              Capturar
            </button>
          </div>
        </div>

        <div className="escaner-vista" hidden={vista !== "editar"}>
          <small className="texto-suave">
            Arraste os 4 cantos até as bordas do documento e toque em &quot;Aplicar recorte&quot;: a perspectiva é
            corrigida.
          </small>
          <canvas
            ref={tela}
            className="escaner-tela"
            aria-label="Prévia da página: arraste os cantos para enquadrar"
            onPointerDown={tocouTela}
            onPointerMove={arrastou}
            onPointerUp={soltou}
            onPointerCancel={soltou}
          />
          <div className="botoes">
            <button type="button" className="botao" onClick={aplicarRecorte}>
              Aplicar recorte
            </button>
            <button type="button" className="botao" onClick={() => atual && mudaBase(N.girar(atual.base, -1))}>
              Girar à esquerda
            </button>
            <button type="button" className="botao" onClick={() => atual && mudaBase(N.girar(atual.base, 1))}>
              Girar à direita
            </button>
            <button
              type="button"
              className="botao botao-cheio"
              onClick={() => {
                setAtualId(null);
                setVista("paginas");
              }}
            >
              Concluir página
            </button>
          </div>
          {msgEd ? (
            <p className="aviso aviso-erro" role="alert">
              {msgEd}
            </p>
          ) : null}
          <div className="escaner-filtros" role="group" aria-label="Ajuste da imagem">
            <span className="rotulo">Ajuste da imagem</span>
            {N.FILTROS.map(([id, texto]) => (
              <button
                key={id}
                type="button"
                className={"aba" + (atualFiltro === id ? " aba-ativa" : "")}
                aria-pressed={atualFiltro === id}
                onClick={() => escolherFiltro(id)}
              >
                {texto}
              </button>
            ))}
          </div>
        </div>

        <div className="escaner-vista" hidden={vista !== "pdf"}>
          <div className="botoes">
            <button type="button" className="botao" onClick={() => setVista("paginas")}>
              Voltar às páginas
            </button>
            <button type="button" className="botao" onClick={() => void baixar()}>
              Baixar PDF
            </button>
          </div>
          {vista === "pdf" && urlPdf ? <iframe className="escaner-pdf" title="Prévia do PDF" src={urlPdf} /> : null}
        </div>
      </div>
      {erro || salvando ? (
        <p className={salvando ? "texto-suave escaner-erro" : "aviso aviso-erro escaner-erro"} role="alert">
          {salvando ? "Salvando…" : erro}
        </p>
      ) : null}
      <div className="janela-rodape escaner-rodape">
        <button type="button" className="botao" onClick={fechar}>
          Cancelar
        </button>
        <button type="button" className="botao botao-cheio" disabled={salvando} onClick={() => void usarPdf()}>
          Usar PDF
        </button>
      </div>
    </dialog>
  );
}
