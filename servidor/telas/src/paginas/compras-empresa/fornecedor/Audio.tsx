import { useEffect, useRef, useState } from "react";

// O áudio opcional do convite (13/12/2026, Rodrigo): gravado no aparelho, vai junto pela tela de compartilhar; não é guardado em lugar nenhum.
export type Audio = { blob: Blob; url: string };
export function GravadorDeAudio(p: { audio: Audio | null; aoMudar: (a: Audio | null) => void }) {
  const gravador = useRef<MediaRecorder | null>(null);
  const [gravando, setGravando] = useState(false);
  const [aviso, setAviso] = useState("");
  // Saiu da tela gravando: solta o microfone.
  useEffect(() => () => gravador.current?.stream.getTracks().forEach((t) => t.stop()), []);

  async function gravar() {
    if (!("MediaRecorder" in window) || !navigator.mediaDevices)
      return setAviso("Este navegador não grava áudio. Mande só o texto.");
    try {
      const r = new MediaRecorder(await navigator.mediaDevices.getUserMedia({ audio: true }));
      const partes: Blob[] = [];
      r.ondataavailable = (e) => {
        if (e.data.size) partes.push(e.data);
      };
      r.onstop = () => {
        r.stream.getTracks().forEach((t) => t.stop());
        setGravando(false);
        const blob = new Blob(partes, { type: r.mimeType || "audio/webm" });
        p.aoMudar({ blob, url: URL.createObjectURL(blob) });
      };
      gravador.current = r;
      r.start();
      setAviso("");
      setGravando(true);
    } catch {
      setAviso("Sem permissão para o microfone. Libere no navegador ou mande só o texto.");
    }
  }
  return (
    <>
      <div className="item-acoes">
        <button type="button" className="botao" onClick={() => (gravando ? gravador.current?.stop() : void gravar())}>
          {gravando ? "Parar gravação" : p.audio ? "Gravar de novo" : "Gravar áudio (opcional)"}
        </button>
        {p.audio && !gravando ? (
          <button
            type="button"
            className="botao"
            onClick={() => {
              URL.revokeObjectURL(p.audio!.url);
              p.aoMudar(null);
            }}
          >
            Tirar o áudio
          </button>
        ) : null}
      </div>
      {p.audio && !gravando ? <audio controls src={p.audio.url} aria-label="Áudio gravado" /> : null}
      {aviso || gravando ? (
        <p className="texto-suave" role="status">
          {gravando ? "Gravando…" : aviso}
        </p>
      ) : null}
    </>
  );
}

/** Compartilha o texto com o áudio pela tela do aparelho. Sem suporte (computador), baixa o áudio para a pessoa anexar. */
export async function compartilharComAudio(
  texto: string,
  audio: Audio,
): Promise<"compartilhado" | "cancelado" | "precisa-toque" | "baixado"> {
  const tipo = audio.blob.type || "audio/webm";
  const fim = /mp4|m4a|aac/.test(tipo) ? "m4a" : /ogg/.test(tipo) ? "ogg" : "webm";
  const arquivo = new File([audio.blob], "mensagem-de-audio." + fim, { type: tipo });
  if (navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], text: texto });
      return "compartilhado";
    } catch (e) {
      return e instanceof Error && e.name === "AbortError" ? "cancelado" : "precisa-toque";
    }
  }
  const a = document.createElement("a");
  a.href = audio.url;
  a.download = arquivo.name;
  a.click();
  return "baixado";
}
