import { PatrimonioDominio as PD } from "@cicluz/shared";
import { useEffect, useRef, useState } from "react";
import {
  baixarArquivo,
  conferirArquivo,
  enderecoDoArquivo,
  guardarArquivo,
} from "../../componentes/arquivosDoAparelho";
import { EscanerDocumento } from "../../componentes/EscanerDocumento";
import { Secao } from "../produto/Partes";
import { CampoData, CampoLista, CampoTexto } from "./campos";
import type { Audio } from "./estado";
import type { Ctx } from "./FormBem";

// Fotos, documentos, ficha técnica e áudio do bem (migração entrega 4, parte 5, 09/12/2026). Como no site (dist/producao/telas-patrimonio-
// form.js), os arquivos ficam SÓ neste aparelho (IndexedDB "cicluz-documentos", decisão do Zé: até a ida para o R2) e o bem guarda a
// referência { id, name, type, size } de cada um. O arquivo é guardado na hora em que é escolhido; a referência só vale quando o bem é salvo.

const novoIdArquivo = () => `arq-${crypto.randomUUID()}`;
const NAO_ESTA = "O arquivo não está neste aparelho.";

/** Confere e guarda um arquivo escolhido; devolve a referência ou a mensagem do problema. */
async function receber(arq: File): Promise<{ meta: PD.Arquivo } | { erro: string }> {
  const ruim = await conferirArquivo(arq);
  if (ruim) return { erro: ruim };
  const id = novoIdArquivo();
  try {
    await guardarArquivo(id, arq);
  } catch {
    return { erro: `Não foi possível guardar ${arq.name} neste navegador.` };
  }
  return { meta: { id, name: arq.name, type: arq.type, size: arq.size } };
}

function ver(id: string, aviso: (t: string) => void) {
  void enderecoDoArquivo(id).then((u) => (u ? void window.open(u, "_blank", "noopener") : aviso(NAO_ESTA)));
}
function baixar(a: PD.Arquivo, aviso: (t: string) => void) {
  void baixarArquivo(a.id, a.name).then((ok) => (ok ? undefined : aviso(NAO_ESTA)));
}

/** Botão que abre a escolha de arquivo (escondida), com câmera quando pedida. */
function BotaoArquivo(p: {
  texto: string;
  aceitos: string[];
  multiplo?: boolean;
  camera?: boolean;
  rotulo?: string;
  aoEscolher: (l: File[]) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className="botao" aria-label={p.rotulo} onClick={() => ref.current?.click()}>
        {p.texto}
      </button>
      <input
        ref={ref}
        type="file"
        hidden
        accept={p.aceitos.join(",")}
        multiple={Boolean(p.multiplo)}
        {...(p.camera ? { capture: "environment" as const } : {})}
        onChange={(e) => {
          const l = [...(e.target.files ?? [])];
          e.target.value = "";
          if (l.length) p.aoEscolher(l);
        }}
      />
    </>
  );
}

function Miniatura({ im, n, aoAbrir }: { im: PD.Imagem; n: number; aoAbrir: () => void }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let vivo = true;
    void enderecoDoArquivo(im.id).then((u) => vivo && setSrc(u));
    return () => {
      vivo = false;
    };
  }, [im.id]);
  return (
    <button
      type="button"
      className={src ? "foto-bem-miniatura" : "foto-bem-miniatura sem-arquivo"}
      aria-label={`Ampliar imagem ${n}`}
      onClick={aoAbrir}
    >
      {src ? <img src={src} alt={im.name || "Imagem do patrimônio"} /> : <span>Não está neste aparelho</span>}
    </button>
  );
}

/* ---------------------------------------- Fotos (bloco 1) ---------------------------------------- */
export function FotosDoBem({ r, mudar }: Ctx) {
  const [msg, setMsg] = useState("");
  const imagens = r.imagens;
  async function adicionar(l: File[]) {
    setMsg("");
    let lista = imagens;
    for (const arq of l) {
      if (!PD.TIPOS_ARQUIVO_IMAGEM.includes(arq.type)) {
        setMsg(`${arq.name}: use JPEG, PNG ou WebP.`);
        continue;
      }
      if (lista.length >= PD.LIMITES.imagens) {
        setMsg(`No máximo ${PD.LIMITES.imagens} imagens por patrimônio.`);
        break;
      }
      const x = await receber(arq);
      if ("erro" in x) {
        setMsg(x.erro);
        continue;
      }
      lista = [...lista, { ...x.meta, tipo: "", principal: !lista.length }];
    }
    mudar({ imagens: lista });
  }
  async function substituir(k: number, arq: File) {
    setMsg("");
    if (!PD.TIPOS_ARQUIVO_IMAGEM.includes(arq.type)) {
      setMsg(`${arq.name}: use JPEG, PNG ou WebP.`);
      return;
    }
    const x = await receber(arq);
    if ("erro" in x) {
      setMsg(x.erro);
      return;
    }
    mudar({ imagens: imagens.map((im, i) => (i === k ? { ...x.meta, tipo: im.tipo, principal: im.principal } : im)) });
  }
  function remover(k: number) {
    const l = imagens.filter((_, i) => i !== k);
    const [primeira, ...resto] = l;
    mudar({ imagens: primeira && !l.some((x) => x.principal) ? [{ ...primeira, principal: true }, ...resto] : l });
  }
  return (
    <Secao
      titulo="Fotos"
      sub="Frente, verso, laterais, etiqueta do fabricante e plaqueta. JPEG, PNG ou WebP, até 10 MB. A principal aparece na lista e na ficha. Os arquivos ficam neste aparelho."
    >
      <div className="botoes">
        <BotaoArquivo texto="Adicionar imagens" aceitos={PD.TIPOS_ARQUIVO_IMAGEM} multiplo aoEscolher={adicionar} />
        <BotaoArquivo texto="Tirar foto" aceitos={["image/*"]} camera aoEscolher={adicionar} />
      </div>
      <p className="texto-suave" aria-live="polite">
        {imagens.length
          ? imagens.length === 1
            ? "1 imagem anexada."
            : `${imagens.length} imagens anexadas.`
          : "Nenhuma imagem anexada. Sem imagem, a lista mostra o ícone da categoria."}
      </p>
      {imagens.length ? (
        <ul className="fotos-bem" aria-label="Fotos do patrimônio">
          {imagens.map((im, k) => (
            <li key={im.id} className={im.principal ? "foto-bem principal" : "foto-bem"}>
              <Miniatura im={im} n={k + 1} aoAbrir={() => ver(im.id, setMsg)} />
              <small>{im.principal ? "Principal" : im.name}</small>
              <CampoLista
                rotulo={`Tipo da imagem ${k + 1}`}
                valor={im.tipo}
                vazio="Tipo (opcional)"
                opcoes={PD.TIPOS_IMAGEM}
                aoMudar={(v) => mudar({ imagens: imagens.map((x, i) => (i === k ? { ...x, tipo: v } : x)) })}
              />
              <div className="botoes">
                <button
                  type="button"
                  className={im.principal ? "botao botao-cheio" : "botao"}
                  aria-pressed={im.principal}
                  onClick={() => mudar({ imagens: imagens.map((x, i) => ({ ...x, principal: i === k })) })}
                >
                  {im.principal ? "Principal" : "Definir como principal"}
                </button>
                <BotaoArquivo
                  texto="Substituir"
                  rotulo={`Substituir imagem ${k + 1}`}
                  aceitos={PD.TIPOS_ARQUIVO_IMAGEM}
                  aoEscolher={([a]) => a && void substituir(k, a)}
                />
                <button
                  type="button"
                  className="botao botao-perigo"
                  aria-label={`Remover imagem ${k + 1}`}
                  onClick={() => remover(k)}
                >
                  Remover
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {msg ? (
        <p className="aviso aviso-erro" role="alert">
          {msg}
        </p>
      ) : null}
    </Secao>
  );
}

/* ---------------------------------------- Documentos (bloco 4) ---------------------------------------- */
export function DocumentosDoBem({ r, mudar }: Ctx) {
  const [msg, setMsg] = useState("");
  const [escaner, setEscaner] = useState(false);
  const docs = r.documentos;
  const cheio = `No máximo ${PD.LIMITES.documentos} documentos por patrimônio.`;
  async function anexar(l: File[]) {
    setMsg("");
    let lista = docs;
    for (const arq of l) {
      if (lista.length >= PD.LIMITES.documentos) {
        setMsg(cheio);
        break;
      }
      const x = await receber(arq);
      if ("erro" in x) {
        setMsg(x.erro);
        continue;
      }
      lista = [...lista, { ...x.meta, tipo: "", data: "", descricao: "" }];
    }
    mudar({ documentos: lista });
  }
  const mudarDoc = (k: number, m: Partial<PD.Documento>) =>
    mudar({ documentos: docs.map((x, i) => (i === k ? { ...x, ...m } : x)) });
  return (
    <Secao
      titulo="Documentos"
      sub="Nota fiscal, garantia, manual, laudos e contratos (PDF, JPEG, PNG ou WebP, até 10 MB). Ficam só neste aparelho."
    >
      <div className="botoes">
        <BotaoArquivo
          texto="Anexar documento"
          aceitos={PD.TIPOS_ARQUIVO_DOCUMENTO}
          multiplo
          aoEscolher={(l) => void anexar(l)}
        />
        <button type="button" className="botao" onClick={() => setEscaner(true)}>
          Escanear Documento
        </button>
      </div>
      {docs.length ? (
        <ul className="lista" aria-label="Documentos do patrimônio">
          {docs.map((x, k) => (
            <li key={x.id} className="bloco-bem-item">
              <strong>{x.name || "documento"}</strong>
              <CampoLista
                rotulo={`Tipo do documento ${k + 1}`}
                valor={x.tipo}
                vazio="Tipo do documento"
                opcoes={PD.TIPOS_DOCUMENTO}
                aoMudar={(v) => mudarDoc(k, { tipo: v })}
              />
              <CampoData
                rotulo={`Data do documento ${k + 1}`}
                valor={x.data}
                aoMudar={(v) => mudarDoc(k, { data: v })}
              />
              <CampoTexto
                rotulo={`Descrição do documento ${k + 1}`}
                max={200}
                placeholder="Descrição (opcional)"
                valor={x.descricao}
                aoMudar={(v) => mudarDoc(k, { descricao: v })}
              />
              <div className="botoes">
                <button
                  type="button"
                  className="botao"
                  aria-label={`Visualizar documento ${k + 1}`}
                  onClick={() => ver(x.id, setMsg)}
                >
                  Ver
                </button>
                <button
                  type="button"
                  className="botao"
                  aria-label={`Baixar documento ${k + 1}`}
                  onClick={() => baixar(x, setMsg)}
                >
                  Baixar
                </button>
                <button
                  type="button"
                  className="botao botao-perigo"
                  aria-label={`Remover documento ${k + 1}`}
                  onClick={() => mudar({ documentos: docs.filter((_, i) => i !== k) })}
                >
                  Remover
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="texto-suave">Nenhum documento anexado.</p>
      )}
      {msg ? (
        <p className="aviso aviso-erro" role="alert">
          {msg}
        </p>
      ) : null}
      {escaner ? (
        <EscanerDocumento
          titulo="Escanear documento"
          nomeBase="Documento digitalizado"
          aoFechar={() => setEscaner(false)}
          aoConcluir={async (arq) => {
            if (docs.length >= PD.LIMITES.documentos) return cheio;
            const x = await receber(arq);
            if ("erro" in x) return x.erro;
            mudar({ documentos: [...docs, { ...x.meta, tipo: "", data: "", descricao: "" }] });
            return undefined;
          }}
        />
      ) : null}
    </Secao>
  );
}

/* ---------------------------------------- Ficha técnica (bloco 2) ---------------------------------------- */
export function FichaTecnicaDoBem({ r, mudar }: Ctx) {
  const [msg, setMsg] = useState("");
  const [escaner, setEscaner] = useState(false);
  const ficha = r.fichaTecnica;
  async function anexar(arq: File) {
    setMsg("");
    if (!PD.TIPOS_ARQUIVO_DOCUMENTO.includes(arq.type)) {
      setMsg(`${arq.name}: use PDF, JPEG, PNG ou WebP.`);
      return;
    }
    const x = await receber(arq);
    if ("erro" in x) setMsg(x.erro);
    else mudar({ fichaTecnica: x.meta });
  }
  return (
    <Secao titulo="Ficha Técnica do Equipamento">
      {ficha ? (
        <div className="bloco-bem-item">
          <strong>{ficha.name || "ficha técnica"}</strong>
          <div className="botoes">
            <button
              type="button"
              className="botao"
              aria-label="Visualizar ficha técnica"
              onClick={() => ver(ficha.id, setMsg)}
            >
              Ver
            </button>
            <button
              type="button"
              className="botao"
              aria-label="Baixar ficha técnica"
              onClick={() => baixar(ficha, setMsg)}
            >
              Baixar
            </button>
            <button
              type="button"
              className="botao botao-perigo"
              aria-label="Remover ficha técnica"
              onClick={() => mudar({ fichaTecnica: null })}
            >
              Remover
            </button>
          </div>
        </div>
      ) : (
        <p className="texto-suave">Nenhuma ficha técnica anexada.</p>
      )}
      <div className="botoes">
        <BotaoArquivo
          texto={ficha ? "Substituir documento" : "Anexar documento"}
          rotulo={ficha ? "Substituir ficha técnica" : "Anexar ficha técnica"}
          aceitos={PD.TIPOS_ARQUIVO_DOCUMENTO}
          aoEscolher={([a]) => a && void anexar(a)}
        />
        <button type="button" className="botao" onClick={() => setEscaner(true)}>
          Escanear Ficha Técnica
        </button>
      </div>
      {msg ? (
        <p className="aviso aviso-erro" role="alert">
          {msg}
        </p>
      ) : null}
      {escaner ? (
        <EscanerDocumento
          titulo="Escanear ficha técnica"
          nomeBase="Ficha técnica"
          aoFechar={() => setEscaner(false)}
          aoConcluir={async (arq) => {
            const x = await receber(arq);
            if ("erro" in x) return x.erro;
            mudar({ fichaTecnica: x.meta });
            return undefined;
          }}
        />
      ) : null}
    </Secao>
  );
}

/* ---------------------------------------- Observação em áudio (bloco 1) ---------------------------------------- */
// O mesmo que base/pecas/audio-nota.ts: grava pelo microfone (só depois do toque), guarda neste aparelho, sem transcrição automática.
export function AudioDoBem({ r, mudar }: Ctx) {
  const suporta =
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== "undefined";
  const info = suporta
    ? "O áudio é gravado e guardado só neste aparelho. Não há transcrição automática: digite ou revise o texto da observação à mão."
    : "Gravação de áudio indisponível neste navegador: digite a observação.";
  const [msg, setMsg] = useState(
    r.audio ? `Áudio guardado (${r.audio.seconds} s). Ouça, descarte ou grave outro no lugar.` : info,
  );
  const [src, setSrc] = useState("");
  const gravador = useRef<MediaRecorder | null>(null);
  const urlTemp = useRef("");
  const soltar = () => {
    if (urlTemp.current) URL.revokeObjectURL(urlTemp.current);
    urlTemp.current = "";
    setSrc("");
  };
  useEffect(
    () => () => {
      try {
        gravador.current?.stop();
      } catch {
        /* já parado */
      }
      if (urlTemp.current) URL.revokeObjectURL(urlTemp.current);
    },
    [],
  );

  async function gravar() {
    setMsg("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const partes: Blob[] = [];
      const rec = new MediaRecorder(stream);
      const inicio = Date.now();
      rec.ondataavailable = (e) => {
        if (e.data.size) partes.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        gravador.current = null;
        const segundos = Math.max(1, Math.round((Date.now() - inicio) / 1000));
        const blob = new Blob(partes, { type: rec.mimeType || "audio/webm" });
        const id = `a${crypto.randomUUID()}`;
        void guardarArquivo(id, blob).then(
          () => {
            const meta: Audio = { id, type: blob.type, size: blob.size, seconds: segundos };
            soltar();
            urlTemp.current = URL.createObjectURL(blob);
            setSrc(urlTemp.current);
            mudar({ audio: meta, gravandoAudio: false });
            setMsg(`Áudio gravado (${segundos} s). Ouça, descarte ou salve o bem para guardá-lo.`);
          },
          () => {
            mudar({ gravandoAudio: false });
            setMsg("Não foi possível guardar o áudio neste navegador.");
          },
        );
      };
      gravador.current = rec;
      rec.start();
      mudar({ gravandoAudio: true });
      setMsg("Gravando…");
    } catch {
      setMsg("Não foi possível acessar o microfone. Verifique a permissão do navegador ou digite a observação.");
    }
  }
  async function ouvir() {
    if (!r.audio) return;
    const u = await enderecoDoArquivo(r.audio.id);
    if (!u) {
      setMsg("Este áudio foi gravado em outro aparelho e não está disponível aqui.");
      return;
    }
    soltar();
    setSrc(u);
  }
  return (
    <div className="campo" role="group" aria-label="Observação em áudio">
      <span className="rotulo">Observação em áudio (opcional)</span>
      <div className="botoes">
        {r.gravandoAudio ? (
          <button
            type="button"
            className="botao botao-cheio"
            onClick={() => {
              try {
                gravador.current?.stop();
              } catch {
                /* já parado */
              }
            }}
          >
            Parar gravação
          </button>
        ) : (
          <button type="button" className="botao" disabled={!suporta} onClick={() => void gravar()}>
            Gravar áudio
          </button>
        )}
        {r.audio && !r.gravandoAudio && !src ? (
          <button type="button" className="botao" onClick={() => void ouvir()}>
            Ouvir áudio
          </button>
        ) : null}
        {r.audio && !r.gravandoAudio ? (
          <button
            type="button"
            className="botao botao-perigo"
            onClick={() => {
              soltar();
              mudar({ audio: null });
              setMsg("Áudio descartado.");
            }}
          >
            Descartar áudio
          </button>
        ) : null}
      </div>
      <p className="texto-suave" role="status">
        {msg}
      </p>
      {src ? <audio controls src={src} aria-label="Áudio do patrimônio" /> : null}
    </div>
  );
}
