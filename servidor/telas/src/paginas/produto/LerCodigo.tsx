import { useEffect, useRef, useState } from "react";

// Leitura do código de barras pela câmera (a mesma do formulário de antes): BarcodeDetector do navegador, câmera traseira.
// Nada é enviado: o número lido só preenche o campo. Sem suporte, avisa para usar o leitor USB ou digitar.

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type ComDetector = { BarcodeDetector?: new (o: { formats: string[] }) => Detector };

export function LerCodigo(props: { aoLer: (codigo: string) => void; aoFechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [erro, setErro] = useState("");
  const { aoLer } = props;

  useEffect(() => {
    ref.current?.showModal();
    let fluxo: MediaStream | null = null;
    let ativo = true;
    const Construtor = (window as unknown as ComDetector).BarcodeDetector;
    if (!Construtor || !navigator.mediaDevices?.getUserMedia) {
      setErro("Este navegador não lê código pela câmera. Use o leitor USB ou digite o código.");
      return;
    }
    const detector = new Construtor({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"] });
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then((f) => {
        fluxo = f;
        if (!ativo || !video.current) return;
        video.current.srcObject = f;
        const procurar = async () => {
          if (!ativo || !video.current) return;
          try {
            const [achado] = await detector.detect(video.current);
            if (achado?.rawValue) {
              ativo = false;
              aoLer(achado.rawValue);
              return;
            }
          } catch {
            /* quadro sem código: tenta o próximo */
          }
          window.setTimeout(() => void procurar(), 250);
        };
        void procurar();
      })
      .catch(() => setErro("Não foi possível abrir a câmera. Confira a permissão do navegador."));
    return () => {
      ativo = false;
      fluxo?.getTracks().forEach((t) => t.stop());
    };
  }, [aoLer]);

  return (
    <dialog ref={ref} className="janela" onClose={props.aoFechar} aria-label="Ler código de barras">
      <div className="janela-topo">
        <h2>Ler código de barras</h2>
        <button type="button" className="botao-icone" aria-label="Fechar" onClick={props.aoFechar}>
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <div className="janela-conteudo">
        <video ref={video} className="leitor-video" muted autoPlay playsInline />
        <p className="texto-suave">Aponte a câmera para o código de barras. Nada é enviado sem você confirmar.</p>
        {erro ? (
          <p className="aviso aviso-erro" role="alert">
            {erro}
          </p>
        ) : null}
      </div>
    </dialog>
  );
}
