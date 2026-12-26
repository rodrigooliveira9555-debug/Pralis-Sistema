import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

// Peças do Design System em React (parte 1, 22/12/2026): as mesmas peças dos Modelos de Tela do site (telas-site/src/base/design-system/modelos, Rodrigo,
// 15–18/12/2026), com as medidas tiradas das telas em uso: quadro de canto 33 com a faixa de 5 na cor do menu; linha de 60 com o ícone de 18
// e o nome dentro do campo; redondo cinza de 36; chave Sim/Não e barra de escolha de 24; cartão de escolha de 68; data DD/MM/AA; cartão de
// etapas com o anel. Regra do Zé (21/12/2026): toda tela usa estas peças, sem peça própria. As cores vêm do tema (tema.css, bloco "ds-").

/** Desenho de 24×24 em traço (o mesmo formato dos ícones do site). */
export function Desenho({ d, tamanho = 18 }: { d: string | string[]; tamanho?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={tamanho} height={tamanho} aria-hidden="true">
      {(Array.isArray(d) ? d : [d]).map((x) => (
        <path key={x} d={x} />
      ))}
    </svg>
  );
}

/** Desenhos dos campos do site (os mesmos de dist/compras/ui.js › iconeDoCampo). */
export const ICONE = {
  pessoa: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  documento: "M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5M9 13h6M9 17h6",
  calendario: "M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
  telefone:
    "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z",
  email: "M4 6h16v12H4zM4 7l8 6 8-6",
  chave: "M8 12h8M16 8a4 4 0 0 1 0 8H8a4 4 0 0 1 0-8z",
  pasta: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  check: "m5 12.5 4.5 4.5L19 7.5",
  seta: "m9 6 6 6-6 6",
  voltar: "m15 6-6 6 6 6",
  fixar: "M9 4h6l-1 6 3 3H7l3-3zM12 13v7",
  relogio: "M12 8v4l3 2M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16z",
};

/** Quadro (compras-fieldset): o título em cima, a caixa de canto 33 com a faixa da cor do menu à esquerda e as linhas dentro. */
export function Quadro({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="ds-quadro">
      <legend>{titulo}</legend>
      {children}
    </fieldset>
  );
}

/** Redondo cinza de 36 (compras-redondo): a ação da ponta da linha. */
export function Redondo({ rotulo, d, aoTocar }: { rotulo: string; d: string | string[]; aoTocar: () => void }) {
  return (
    <button type="button" className="ds-redondo" aria-label={rotulo} title={rotulo} onClick={aoTocar}>
      <Desenho d={d} tamanho={22} />
    </button>
  );
}

type Linha = {
  icone: string;
  rotulo: string;
  obrigatorio?: boolean | undefined;
  children?: ReactNode;
  acao?: ReactNode;
  id?: string | undefined;
};

/** Linha do quadro (compras-campo): ícone de 18, o nome dentro do campo e o valor; na ponta, o redondo (opcional). */
export function Linha({ icone, rotulo, obrigatorio, children, acao, id }: Linha) {
  return (
    <div className="ds-linha">
      <span className="ds-linha-icone">
        <Desenho d={icone} />
      </span>
      {id ? (
        <label className="ds-rotulo" htmlFor={id}>
          {rotulo + (obrigatorio ? " *" : "")}
        </label>
      ) : (
        <span className="ds-rotulo">{rotulo + (obrigatorio ? " *" : "")}</span>
      )}
      <div className="ds-linha-valor">{children}</div>
      {acao ? <div className="ds-linha-acao">{acao}</div> : null}
    </div>
  );
}

/** Campo de texto na linha: o nome à esquerda e o que se digita à direita (16 px: o iPhone não amplia). */
export function CampoTexto({
  icone,
  rotulo,
  valor,
  aoMudar,
  obrigatorio,
  exemplo,
  tipo = "text",
  modo,
  maximo,
  mascara,
}: {
  icone: string;
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  obrigatorio?: boolean | undefined;
  exemplo?: string | undefined;
  tipo?: "text" | "email" | "tel";
  modo?: "numeric" | "text" | "email" | "tel" | undefined;
  maximo?: number | undefined;
  mascara?: ((v: string) => string) | undefined;
}) {
  const id = useId();
  return (
    <Linha icone={icone} rotulo={rotulo} obrigatorio={obrigatorio} id={id}>
      <input
        id={id}
        className="ds-entrada"
        type={tipo}
        inputMode={modo}
        maxLength={maximo}
        placeholder={exemplo}
        value={valor}
        autoComplete="off"
        onChange={(e) => aoMudar(mascara ? mascara(e.target.value) : e.target.value)}
      />
    </Linha>
  );
}

/** Chave Sim/Não em pílula (account-status-switch): a bolinha com o check e o texto (ex.: Ativo/Inativo, Sim/Não). */
export function Chave({
  rotulo,
  ligada,
  aoMudar,
  textos = ["Sim", "Não"],
  desabilitada,
}: {
  rotulo: string;
  ligada: boolean;
  aoMudar: (v: boolean) => void;
  textos?: [string, string];
  desabilitada?: boolean | undefined;
}) {
  return (
    <button
      type="button"
      role="switch"
      disabled={desabilitada}
      aria-checked={ligada}
      aria-label={rotulo}
      className="ds-chave"
      onClick={() => aoMudar(!ligada)}
    >
      <span className="ds-chave-bola">
        <Desenho d={ICONE.check} tamanho={14} />
      </span>
      <span className="ds-chave-texto">{ligada ? textos[0] : textos[1]}</span>
    </button>
  );
}

/** Linha com a chave na ponta (account-status). */
export function LinhaChave(props: {
  icone: string;
  rotulo: string;
  ligada: boolean;
  aoMudar: (v: boolean) => void;
  textos?: [string, string];
}) {
  const { icone, rotulo, ...chave } = props;
  return <Linha icone={icone} rotulo={rotulo} acao={<Chave rotulo={rotulo} {...chave} />} />;
}

/**
 * Barra de escolha de 24 (compras-barra-escolha barra-24): as opções lado a lado e a marca na cor do menu, que desliza para a escolhida.
 * Teclado: setas trocam (role radiogroup).
 */
export function Barra<T extends string>({
  rotulo,
  opcoes,
  valor,
  aoMudar,
}: {
  rotulo: string;
  opcoes: readonly (readonly [T, string])[];
  valor: T;
  aoMudar: (v: T) => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [marca, setMarca] = useState({ x: 0, w: 0, animar: false });
  useLayoutEffect(() => {
    const medir = () => {
      const b = ref.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]');
      // A primeira medida entra sem animação (senão a marca cresce desde a largura zero ao abrir a tela).
      if (b) setMarca((m) => ({ x: b.offsetLeft, w: b.offsetWidth, animar: m.w > 0 }));
    };
    medir();
    const obs = new ResizeObserver(medir);
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, [valor]);
  const i = Math.max(
    0,
    opcoes.findIndex(([v]) => v === valor),
  );
  return (
    <div
      ref={ref}
      className="ds-barra"
      data-animar={marca.animar || undefined}
      role="radiogroup"
      aria-label={rotulo}
      style={{ "--marca-x": marca.x + "px", "--marca-w": marca.w + "px" } as CSSProperties}
      onKeyDown={(e) => {
        const passo = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!passo) return;
        e.preventDefault();
        const prox = opcoes[(i + passo + opcoes.length) % opcoes.length];
        if (prox) {
          aoMudar(prox[0]);
          requestAnimationFrame(() => ref.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus());
        }
      }}
    >
      <span className="ds-barra-marca" aria-hidden="true" />
      {opcoes.map(([v, t]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={v === valor}
          tabIndex={v === valor ? 0 : -1}
          className="ds-barra-opcao"
          onClick={() => aoMudar(v)}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

/** Linha com a barra embaixo do nome (compras-campo-barra): o nome em cima e a barra de ponta a ponta. */
export function LinhaBarra<T extends string>(props: {
  icone: string;
  rotulo: string;
  opcoes: readonly (readonly [T, string])[];
  valor: T;
  aoMudar: (v: T) => void;
}) {
  return (
    <div className="ds-linha ds-linha-barra">
      <span className="ds-linha-icone">
        <Desenho d={props.icone} />
      </span>
      <span className="ds-rotulo">{props.rotulo}</span>
      <Barra rotulo={props.rotulo} opcoes={props.opcoes} valor={props.valor} aoMudar={props.aoMudar} />
    </div>
  );
}

export type OpcaoCartao<T extends string> = { valor: T; titulo: string; texto: string; icone: string };

/** Cartões de escolha (compras-cartao-escolha): ícone de 40, título e explicação, e a marca redonda; um só escolhido. */
export function CartoesEscolha<T extends string>({
  rotulo,
  opcoes,
  valor,
  aoMudar,
}: {
  rotulo: string;
  opcoes: OpcaoCartao<T>[];
  valor: T | null;
  aoMudar: (v: T) => void;
}) {
  return (
    <div className="ds-cartoes" role="radiogroup" aria-label={rotulo}>
      {opcoes.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={o.valor === valor}
          className="ds-cartao-escolha"
          onClick={() => aoMudar(o.valor)}
        >
          <span className="ds-cartao-icone">
            <Desenho d={o.icone} tamanho={22} />
          </span>
          <span className="ds-cartao-texto">
            <strong>{o.titulo}</strong>
            <small>{o.texto}</small>
          </span>
          <span className="ds-cartao-marca">
            <Desenho d={ICONE.check} tamanho={16} />
          </span>
        </button>
      ))}
    </div>
  );
}

/** Nota pequena (profiles-note): 11/16 no cinza. */
export function Nota({ children }: { children: ReactNode }) {
  return <p className="ds-nota">{children}</p>;
}

/** Botões do fim (Voltar e Avançar/Salvar): pílulas de 36; o principal na cor do menu, com a seta. */
export function BotoesDoFim({
  voltar,
  avancar,
}: {
  voltar?: { rotulo: string; aoTocar: () => void } | undefined;
  avancar: { rotulo: string; aoTocar: () => void };
}) {
  return (
    <div className="ds-fim">
      {voltar ? (
        <button type="button" className="ds-fim-voltar" onClick={voltar.aoTocar}>
          <Desenho d={ICONE.voltar} tamanho={18} />
          <span>{voltar.rotulo}</span>
        </button>
      ) : null}
      <button type="button" className="ds-fim-avancar" onClick={avancar.aoTocar}>
        <span>{avancar.rotulo}</span>
        <Desenho d={ICONE.seta} tamanho={18} />
      </button>
    </div>
  );
}
