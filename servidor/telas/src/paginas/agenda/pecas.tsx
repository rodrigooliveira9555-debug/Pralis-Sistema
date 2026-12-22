import { useId, useState, type ReactNode } from "react";
import { Janela } from "../../componentes/Arvore";
import { ICONE, Linha, Desenho } from "../../ds/Pecas";

// Linhas de formulário da Agenda, montadas com a Linha do Design System (ds/Pecas.tsx): a escolha numa lista, o número, a linha que abre
// outra janela, as escolhas em pílulas e a confirmação.

export const TRACO = {
  mais: "M12 5v14M5 12h14",
  lixeira: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  repetir: "M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4",
  sino: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  tela: "M4 4h16v12H4zM8 20h8M12 16v4M9 9l2 2 4-4",
  local: ["M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11Z", "M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"],
  bandeira: "M5 21V4M5 4h11l-2 4 2 4H5",
  chat: "M4 5h16v11H8l-4 4z",
  lista: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  estrela: "m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z",
  numero: "M5 9h14M5 15h14M10 4 8 20M16 4l-2 16",
  editar: "M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4",
};

export type Opcoes = readonly (readonly [string, string])[];

/** Escolha numa lista. `vazio`: o texto da opção sem escolha (sem ele, sempre há uma escolhida). */
export function Selecao(p: {
  icone: string;
  rotulo: string;
  /** Nome para o leitor de tela, quando a mesma linha se repete (ex.: "Executor da subatividade 2"). */
  nome?: string | undefined;
  opcoes: Opcoes;
  valor: string;
  aoMudar: (v: string) => void;
  vazio?: string | undefined;
  desabilitado?: boolean | undefined;
}) {
  const id = useId();
  return (
    <Linha icone={p.icone} rotulo={p.rotulo} id={id}>
      <select
        id={id}
        className="ds-entrada ag-selecao"
        aria-label={p.nome}
        value={p.valor}
        disabled={p.desabilitado}
        onChange={(e) => p.aoMudar(e.target.value)}
      >
        {p.vazio !== undefined ? <option value="">{p.vazio}</option> : null}
        {p.opcoes.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </Linha>
  );
}

/** Número inteiro entre min e max; vazio = null. */
export function CampoNumero(p: {
  rotulo: string;
  nome?: string | undefined;
  valor: number | null;
  min: number;
  max: number;
  aoMudar: (v: number | null) => void;
  exemplo?: string | undefined;
  desabilitado?: boolean | undefined;
}) {
  const id = useId();
  return (
    <Linha icone={TRACO.numero} rotulo={p.rotulo} id={id}>
      <input
        id={id}
        className="ds-entrada"
        inputMode="numeric"
        aria-label={p.nome}
        placeholder={p.exemplo}
        disabled={p.desabilitado}
        value={p.valor === null ? "" : String(p.valor)}
        onChange={(e) => {
          const n = e.target.value.replace(/\D/g, "").slice(0, 4);
          p.aoMudar(n === "" ? null : Math.min(p.max, Math.max(p.min, Number(n))));
        }}
      />
    </Linha>
  );
}

/** Linha que abre outra janela: o nome, o resumo e a seta. */
export function Leva(p: {
  icone: string;
  rotulo: string;
  resumo: string;
  aoTocar: () => void;
  desabilitado?: boolean;
}) {
  return (
    <Linha icone={p.icone} rotulo={p.rotulo}>
      <button
        type="button"
        className="ag-leva"
        aria-label={p.rotulo + ": " + p.resumo}
        disabled={p.desabilitado}
        onClick={p.aoTocar}
      >
        <span>{p.resumo}</span>
        <Desenho d={ICONE.seta} />
      </button>
    </Linha>
  );
}

/** Pílulas que ligam e desligam (várias ao mesmo tempo). */
export function Pilulas(p: {
  rotulo: string;
  opcoes: readonly { id: string; texto: ReactNode; nome?: string | undefined; dica?: string | undefined }[];
  marcadas: readonly string[];
  aoTocar: (id: string) => void;
  desabilitado?: boolean | undefined;
}) {
  return (
    <div className="ag-pilulas" role="group" aria-label={p.rotulo}>
      {p.opcoes.map((o) => (
        <button
          key={o.id}
          type="button"
          className="ag-pilula"
          aria-pressed={p.marcadas.includes(o.id)}
          aria-label={o.nome}
          title={o.dica}
          disabled={p.desabilitado}
          onClick={() => p.aoTocar(o.id)}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}

/** Linha com pílulas embaixo do nome. */
export function LinhaPilulas(p: Parameters<typeof Pilulas>[0] & { icone: string; titulo: string }) {
  return (
    <div className="ds-linha ds-linha-barra ag-linha-pilulas">
      <span className="ds-linha-icone">
        <Desenho d={p.icone} />
      </span>
      <span className="ds-rotulo">{p.titulo}</span>
      <Pilulas {...p} />
    </div>
  );
}

/** Botão de ponta a ponta dentro do quadro (Adicionar…, Excluir…). */
export function LinhaBotao(p: {
  texto: string;
  nome?: string;
  perigo?: boolean;
  desabilitado?: boolean;
  aoTocar: () => void;
}) {
  return (
    <button
      type="button"
      className={"ds-linha ag-linha-botao" + (p.perigo ? " perigo" : "")}
      aria-label={p.nome}
      disabled={p.desabilitado}
      onClick={p.aoTocar}
    >
      <span className="ds-linha-icone">
        <Desenho d={p.perigo ? TRACO.lixeira : TRACO.mais} />
      </span>
      <span className="ds-rotulo">{p.texto}</span>
    </button>
  );
}

/** Janela com Cancelar e o botão que faz: `aoFazer` devolve a mensagem de erro (fica aberta) ou "" (fecha). */
export function JanelaAcao(p: {
  titulo: string;
  subtitulo?: string | undefined;
  fazer?: string | undefined;
  perigo?: boolean;
  aoFazer?: () => string | Promise<string>;
  aoFechar: () => void;
  children: ReactNode;
}) {
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  async function fazer() {
    if (ocupado || !p.aoFazer) return;
    setOcupado(true);
    setErro("");
    const msg = await p.aoFazer();
    setOcupado(false);
    if (msg) setErro(msg);
    else p.aoFechar();
  }
  return (
    <Janela
      titulo={p.titulo}
      aberta
      aoFechar={p.aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={p.aoFechar}>
            {p.fazer ? "Cancelar" : "Fechar"}
          </button>
          {p.fazer ? (
            <button
              type="button"
              className={"botao " + (p.perigo ? "botao-perigo" : "botao-cheio")}
              disabled={ocupado}
              onClick={() => void fazer()}
            >
              {ocupado ? "Salvando…" : p.fazer}
            </button>
          ) : null}
        </>
      }
    >
      <div className="ag-form">
        {p.subtitulo ? <p className="ds-nota">{p.subtitulo}</p> : null}
        {p.children}
        {erro ? (
          <p className="aviso aviso-erro" role="alert">
            {erro}
          </p>
        ) : null}
      </div>
    </Janela>
  );
}
