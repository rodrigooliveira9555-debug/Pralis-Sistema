import { useId, useRef, useState, type ReactNode } from "react";

// Peças dos formulários de lançamento (DES, MER, RET e CNT) nas telas novas: o quadro de cada assunto, a escolha curta em barra, a linha
// só de leitura e os anexos. Antes eram CicluzTransferencias.padrao e quadroAnexar, no site; o desenho segue o padrão de referência
// (quadro com o título, linha com o nome dentro) com as classes de servidor/telas/src/tema/lancamentos.css.

export function Quadro({ titulo, children, classe }: { titulo: string; children: ReactNode; classe?: string }) {
  return (
    <section className={"bloco lancamento-quadro" + (classe ? " " + classe : "")} aria-label={titulo}>
      <h2 className="secao-titulo">{titulo}</h2>
      {children}
    </section>
  );
}

/** Linha só de leitura: o nome e, na ponta, o texto. */
export function Leitura({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="lancamento-leitura">
      <span className="rotulo">{rotulo}</span>
      <span className="lancamento-leitura-valor">{children}</span>
    </div>
  );
}

/**
 * Escolha curta em barra (R$ · %, À vista · A prazo…). Só a marcação mostra o escolhido; tocar de novo na opção marcada desmarca e a barra
 * fica toda cinza (valor ""), como no site.
 */
export function Barra<T extends string>(props: {
  rotulo: string;
  opcoes: readonly (readonly [T, string])[];
  valor: T | "";
  aoMudar: (v: T | "") => void;
  desabilitada?: boolean;
  semRotulo?: boolean;
}) {
  const id = useId();
  return (
    <div className={"lancamento-barra-linha" + (props.semRotulo ? " sem-rotulo" : "")}>
      {props.semRotulo ? null : (
        <span id={id} className="rotulo">
          {props.rotulo}
        </span>
      )}
      <div
        className="lancamento-barra"
        role="radiogroup"
        aria-labelledby={props.semRotulo ? undefined : id}
        aria-label={props.semRotulo ? props.rotulo : undefined}
      >
        {props.opcoes.map(([v, t]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={props.valor === v}
            disabled={props.desabilitada}
            className="lancamento-barra-opcao"
            onClick={() => props.aoMudar(props.valor === v ? "" : v)}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}

/** O botão redondo com a exclamação que abre e fecha os avisos do bloco (Rodrigo, 14/12/2026). */
export function AvisosDoBloco({ textos, grave }: { textos: string[]; grave?: boolean }) {
  const [aberto, setAberto] = useState(false);
  if (!textos.length) return null;
  const rotulo = (aberto ? "Fechar" : "Ver") + " " + textos.length + (textos.length > 1 ? " avisos" : " aviso");
  return (
    <div className={"lancamento-avisos" + (grave ? " grave" : "")}>
      <button
        type="button"
        className="lancamento-avisos-botao"
        aria-expanded={aberto}
        aria-label={rotulo}
        title={rotulo}
        onClick={() => setAberto(!aberto)}
      >
        !
      </button>
      {aberto ? (
        <div className="lancamento-avisos-textos" role="status">
          {textos.map((t) => (
            <p key={t}>{t}</p>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------ Anexos ------------------------------------------------------------ */
export type Anexo = { id: string; nome: string; tamanho: string; url: string | null; foto: boolean };
const tamanho = (b: number) =>
  b < 1024 * 1024 ? Math.max(1, Math.round(b / 1024)) + " KB" : (b / 1024 / 1024).toFixed(1).replace(".", ",") + " MB";
const DOCUMENTOS = ".pdf,.doc,.docx,.xls,.xlsx,.ods,.odt,.csv,.txt,.xml,application/pdf";
export const AVISO_FOTO = "Foto anexada. O preenchimento automático liga quando a Leitura por IA for configurada.";

type LinhaDeAnexo = { rotulo: string; naLinha?: ReactNode };
/**
 * Quadro "Anexar": o PRIMEIRO quadro do lançamento, logo depois do cartão do valor. Cada linha tem o botão redondo da câmera (abre a
 * câmera do aparelho ou a escolha de imagem); "Anexar outros" abre a escolha de imagem, vídeo e documento. NADA é gravado nem enviado
 * ainda (P-47): os arquivos ficam só na tela. A leitura por IA não existe (P-66): a foto só mostra o aviso neutro.
 */
export function QuadroAnexar(props: {
  linhas: LinhaDeAnexo[];
  arquivos?: string[];
  aoMudar?: (n: number) => void;
  desabilitado?: boolean;
}) {
  const [anexos, setAnexos] = useState<Anexo[]>([]);
  const [nomes, setNomes] = useState<Record<string, string>>({});
  const seq = useRef(0);
  const camera = useRef<HTMLInputElement | null>(null);
  const outros = useRef<HTMLInputElement | null>(null);

  function mudar(lista: Anexo[]) {
    setAnexos(lista);
    props.aoMudar?.(lista.length + Object.values(nomes).filter(Boolean).length);
  }
  function entrar(arquivos: FileList | null, foto: boolean) {
    if (!arquivos?.length) return;
    const novos = [...arquivos].map((f) => {
      seq.current += 1;
      return {
        id: "a" + seq.current,
        nome: f.name,
        tamanho: tamanho(f.size),
        url: f.type.startsWith("image/") ? URL.createObjectURL(f) : null,
        foto,
      };
    });
    mudar([...anexos, ...novos]);
  }
  function tirar(a: Anexo) {
    if (a.url) URL.revokeObjectURL(a.url);
    mudar(anexos.filter((x) => x !== a));
  }
  const temFoto = anexos.some((a) => a.foto);
  return (
    <Quadro titulo="Anexar" classe="lancamento-anexar">
      {props.linhas.map((l) => (
        <div key={l.rotulo} className={"lancamento-anexar-linha" + (l.naLinha ? " com-barra" : "")}>
          <span className="rotulo">{l.rotulo}</span>
          {l.naLinha}
          <button
            type="button"
            className="lancamento-redondo"
            aria-label={l.rotulo + ": foto"}
            title="Abrir a câmera ou escolher uma imagem"
            disabled={props.desabilitado}
            onClick={() => camera.current?.click()}
          >
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 8h3.5l1.5-2.5h6L16.5 8H20v11H4zM12 9.8a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8" />
            </svg>
          </button>
        </div>
      ))}
      {(props.arquivos ?? []).map((rotulo) => (
        <label key={rotulo} className="lancamento-anexar-linha">
          <span className="rotulo">{rotulo}</span>
          <span className="lancamento-leitura-valor">{nomes[rotulo] || "Nenhum arquivo"}</span>
          <input
            type="file"
            className="lancamento-arquivo"
            accept="image/*,application/pdf,.xml"
            aria-label={rotulo + ": escolher o arquivo"}
            disabled={props.desabilitado}
            onChange={(e) => {
              const n = { ...nomes, [rotulo]: e.target.files?.[0]?.name ?? "" };
              setNomes(n);
              props.aoMudar?.(anexos.length + Object.values(n).filter(Boolean).length);
            }}
          />
        </label>
      ))}
      <div className="lancamento-anexar-linha">
        <span className="rotulo">Anexar outros</span>
        <button
          type="button"
          className="lancamento-redondo"
          aria-label="Anexar outros: imagem, vídeo ou documento"
          disabled={props.desabilitado}
          onClick={() => outros.current?.click()}
        >
          +
        </button>
      </div>
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => entrar(e.target.files, true)}
      />
      <input
        ref={outros}
        type="file"
        accept={"image/*,video/*," + DOCUMENTOS}
        multiple
        hidden
        onChange={(e) => entrar(e.target.files, false)}
      />
      {anexos.map((a) => (
        <div key={a.id} className="lancamento-anexo">
          {a.url ? <img src={a.url} alt="" className="lancamento-anexo-img" /> : null}
          <span className="lancamento-anexo-nome">
            {a.nome}
            <small>{a.tamanho}</small>
          </span>
          <button
            type="button"
            className="lancamento-redondo perigo"
            aria-label={"Remover " + a.nome}
            onClick={() => tirar(a)}
          >
            ×
          </button>
        </div>
      ))}
      {temFoto ? (
        <p className="texto-suave" role="status">
          {AVISO_FOTO}
        </p>
      ) : null}
    </Quadro>
  );
}
