import {
  Children,
  cloneElement,
  isValidElement,
  useLayoutEffect,
  useRef,
  type ReactElement,
  type ReactNode,
  type Ref,
} from "react";

// Peças das telas dos grupos com o HTML exato das de dist/transferencias/transferencias.js (linha, linhaDe, quadro, seção) e a chave
// Ativo/Inativo dos cadastros financeiros. Onde uma caixa mistura linhas do React com nós prontos do site (a escolha que abre na linha,
// o campo de data, as Associações), a Caixa põe cada nó do site no lugar dele, entre os do React, depois de desenhar.

/** Uma peça da caixa: um elemento React (com key, que desenha UM nó), um nó pronto do site, ou nada. */
export type Peca = ReactElement | HTMLElement | null | undefined | false;

const doReact = (n: Element) => Object.keys(n).some((k) => k.startsWith("__reactFiber$"));

/**
 * Põe os nós do site no lugar, entre os nós que o React desenhou nesta caixa. Roda depois de cada desenho e só move o que está fora do
 * lugar (o campo em que se está digitando não sai do lugar e não perde o foco).
 */
export function useEncaixe(caixa: { current: HTMLElement | null }, ordem: (HTMLElement | true)[]) {
  useLayoutEffect(() => {
    const c = caixa.current;
    if (!c) return;
    const meus = [...c.children].filter(doReact);
    const desejado: Element[] = [];
    let k = 0;
    for (const p of ordem) {
      if (p !== true) desejado.push(p);
      else if (k < meus.length) desejado.push(meus[k++]!);
    }
    while (k < meus.length) desejado.push(meus[k++]!);
    const conjunto = new Set<Node>(desejado);
    const proximo = (n: Node | null) => {
      while (n && !conjunto.has(n)) n = n.nextSibling;
      return n;
    };
    let alvo = proximo(c.firstChild);
    for (const n of desejado) {
      if (n === alvo) {
        alvo = proximo(n.nextSibling);
        continue;
      }
      c.insertBefore(n, alvo);
    }
  });
}

/** Caixa (div, section, form…) com peças do React e do site, na ordem dada. */
export function Caixa({
  tag = "div",
  className,
  pecas,
  caixaRef,
  ...resto
}: {
  tag?: "div" | "section" | "form" | undefined;
  className?: string | undefined;
  pecas: Peca[];
  caixaRef?: Ref<HTMLElement> | undefined;
  hidden?: boolean | undefined;
  role?: string | undefined;
  onSubmit?: ((e: React.FormEvent<HTMLFormElement>) => void) | undefined;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const lista = pecas.filter((p): p is ReactElement | HTMLElement => !!p);
  useEncaixe(
    ref,
    lista.map((p) => (p instanceof HTMLElement ? p : true)),
  );
  const Tag = tag as "div";
  return (
    <Tag
      className={className}
      {...(resto as object)}
      ref={(n: HTMLElement | null) => {
        ref.current = n;
        if (typeof caixaRef === "function") caixaRef(n);
        else if (caixaRef) (caixaRef as { current: HTMLElement | null }).current = n;
      }}
    >
      {lista.filter((p): p is ReactElement => !(p instanceof HTMLElement))}
    </Tag>
  );
}

/** Seção com o título (secao). */
export const Secao = ({
  titulo,
  pecas,
  className,
}: {
  titulo: string;
  pecas: Peca[];
  className?: string | undefined;
}) => (
  <Caixa
    tag="section"
    className={"transferencia-secao" + (className ? " " + className : "")}
    pecas={[
      <h4 key="titulo" className="transferencia-secao-titulo">
        {titulo}
      </h4>,
      ...pecas,
    ]}
  />
);
/** O quadro branco (quadro). */
export const Quadro = ({
  pecas,
  className,
  caixaRef,
}: {
  pecas: Peca[];
  className?: string | undefined;
  caixaRef?: Ref<HTMLElement> | undefined;
}) => (
  <Caixa className={"transferencia-quadro" + (className ? " " + className : "")} pecas={pecas} caixaRef={caixaRef} />
);

/** Linha com controles prontos (linha). */
export function Linha({
  rotulo,
  iconeDe,
  className,
  children,
  hidden,
  linhaRef,
}: {
  rotulo: ReactNode;
  iconeDe?: string | undefined;
  className?: string | undefined;
  children?: ReactNode | undefined;
  hidden?: boolean | undefined;
  linhaRef?: Ref<HTMLDivElement> | undefined;
}) {
  return (
    <div
      ref={linhaRef}
      className={"transferencia-linha" + (className ? " " + className : "")}
      data-icone-de={iconeDe}
      hidden={hidden}
    >
      <span className="transferencia-linha-rotulo">{rotulo}</span>
      {children}
    </div>
  );
}

/** Linha com um campo (linhaDe): tocar na linha ou no nome leva ao campo, que ganha a classe e o nome acessível. */
export function LinhaDe({
  rotulo,
  iconeDe,
  children,
  hidden,
  linhaRef,
  depois,
  rotuloDoCampo,
}: {
  rotulo: string;
  /** O nome acessível do campo, quando não é o da linha (a antiga trocava depois). */
  rotuloDoCampo?: string | undefined;
  iconeDe?: string | undefined;
  children: ReactElement<Record<string, unknown>>;
  hidden?: boolean | undefined;
  linhaRef?: Ref<HTMLDivElement> | undefined;
  /** O que vem depois do campo na mesma linha (a nota). */
  depois?: ReactNode | undefined;
}) {
  const campo = Children.only(children);
  const classe = isValidElement(campo) ? (campo.props["className"] as string | undefined) : undefined;
  return (
    <div
      ref={linhaRef}
      className="transferencia-linha"
      data-icone-de={iconeDe}
      hidden={hidden}
      onClick={(e) => {
        const t = e.target as HTMLElement;
        if (
          t === e.currentTarget ||
          (t.classList.contains("transferencia-linha-rotulo") && t.parentElement === e.currentTarget)
        )
          e.currentTarget.querySelector<HTMLElement>(":scope > .transferencia-linha-controle")?.focus();
      }}
    >
      <span className="transferencia-linha-rotulo">{rotulo}</span>
      {cloneElement(campo, {
        className: (classe ? classe + " " : "") + "transferencia-linha-controle",
        "aria-label": rotuloDoCampo ?? rotulo.replace(" *", ""),
      })}
      {depois}
    </div>
  );
}

/** A chave Ativo/Inativo (ou Sim/Não) dos cadastros financeiros: .account-status-row. */
export function Interruptor({
  rotulo,
  ligado,
  textos,
  aoTocar,
  title,
}: {
  rotulo: string;
  ligado: boolean;
  textos: [string, string];
  aoTocar: () => void;
  title?: string | undefined;
}) {
  return (
    <div className="account-status-row">
      <button
        type="button"
        className="account-status-switch"
        role="switch"
        aria-label={rotulo}
        title={title}
        aria-checked={ligado}
        onClick={aoTocar}
      >
        <span />
      </button>
      <span className="account-status-text">{ligado ? textos[0] : textos[1]}</span>
    </div>
  );
}

/** Ícone redondo em SVG (o + do Aplicar aos subgrupos, a seta do atalho). */
export const Desenho = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);
