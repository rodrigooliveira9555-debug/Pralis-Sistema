import { useEffect, useRef, useState } from "react";

// "Ditar texto" (13/12/2026, Rodrigo): a fala vira texto no fim da mensagem, pelo reconhecimento do próprio navegador (Chrome e Safari).
type Resultado = { isFinal: boolean; 0: { transcript: string } };
type Reconhecedor = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: (e: { resultIndex: number; results: ArrayLike<Resultado> }) => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
};
type Janela = { SpeechRecognition?: new () => Reconhecedor; webkitSpeechRecognition?: new () => Reconhecedor };

export function BotaoDitar({ aoOuvir }: { aoOuvir: (trecho: string) => void }) {
  const atual = useRef<Reconhecedor | null>(null);
  const [ouvindo, setOuvindo] = useState(false);
  const [aviso, setAviso] = useState("");
  useEffect(() => () => atual.current?.stop(), []);

  function tocar() {
    if (atual.current) return atual.current.stop();
    const w = window as unknown as Janela;
    const Reconhecer = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Reconhecer)
      return setAviso("Este navegador não transforma voz em texto. Use o Chrome ou o Safari, ou digite.");
    const r = new Reconhecer();
    r.lang = "pt-BR";
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++)
        if (e.results[i]!.isFinal) aoOuvir(e.results[i]![0].transcript.trim());
    };
    r.onerror = (e) =>
      setAviso(
        e.error === "not-allowed"
          ? "Sem permissão para o microfone. Libere no navegador ou digite."
          : "O ditado parou. Toque de novo para continuar.",
      );
    r.onend = () => {
      atual.current = null;
      setOuvindo(false);
    };
    try {
      r.start();
      atual.current = r;
      setOuvindo(true);
      setAviso("Fale: o texto entra no fim da mensagem.");
    } catch {
      setAviso("Não foi possível começar o ditado.");
    }
  }
  return (
    <>
      <div className="item-acoes">
        <button type="button" className="botao" onClick={tocar}>
          {ouvindo ? "Parar ditado" : "Ditar texto"}
        </button>
      </div>
      {aviso ? (
        <p className="texto-suave" role="status">
          {aviso}
        </p>
      ) : null}
    </>
  );
}
