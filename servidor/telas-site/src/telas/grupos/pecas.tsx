import {
  Children,
  useState,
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
  tag?: "div" | "section" | "form" | "fieldset" | undefined;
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

/* ===================== Padrão de referência (Novo cliente, Rodrigo 13/12/2026) ===================== */
// As mesmas classes que dist/compras/ui.js monta (campo, campoEmBarra, barraDeEscolha, quadroSituacao) e o CSS de compras.css: o
// quadro com o título (legend), a linha com o ícone e o nome dentro do campo, a barra de escolha e a chave na ponta direita.

type UXdoSite = { iconeDoCampo?: (rotulo: string) => string };
/** O ícone da linha pelo nome do campo (U.iconeDoCampo), como o iconarLinhas poria. */
export const IconeDoCampo = ({ de }: { de: string }) => {
  const U = (window as unknown as { CicluzComprasUI?: UXdoSite }).CicluzComprasUI;
  const d = U?.iconeDoCampo ? U.iconeDoCampo(de) : "";
  return (
    <span
      className="compras-campo-icone"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + "</svg>" }}
    />
  );
};

/** O quadro do cadastro com o título (fieldset.compras-fieldset > legend). */
export const QuadroDoCadastro = ({
  titulo,
  pecas,
  caixaRef,
}: {
  titulo: string;
  pecas: Peca[];
  caixaRef?: Ref<HTMLElement> | undefined;
}) => (
  <Caixa
    tag="fieldset"
    className="compras-fieldset compras-largo"
    caixaRef={caixaRef}
    pecas={[<legend key="titulo">{titulo}</legend>, ...pecas]}
  />
);

/** Linha com um campo (U.campo): ícone, nome e o campo, que recebe o nome acessível. Tocar na linha leva ao campo. */
export function Campo({
  rotulo,
  iconeDe,
  children,
  rotuloDoCampo,
  depois,
  hidden,
}: {
  rotulo: string;
  iconeDe?: string | undefined;
  rotuloDoCampo?: string | undefined;
  children: ReactElement<Record<string, unknown>>;
  depois?: ReactNode | undefined;
  hidden?: boolean | undefined;
}) {
  const campo = Children.only(children);
  return (
    <label className={"compras-campo" + (depois ? " compras-linha-com-nota" : "")} hidden={hidden}>
      <IconeDoCampo de={iconeDe ?? rotulo} />
      <span className="compras-rotulo">{rotulo}</span>
      {cloneElement(campo, { "aria-label": rotuloDoCampo ?? rotulo.replace(" *", "") })}
      {depois}
    </label>
  );
}

/** Linha com controles prontos (div.compras-campo): o "Aplicar aos subgrupos", a prévia do Identificador. */
export function LinhaDoCadastro({
  rotulo,
  iconeDe,
  icone,
  className,
  children,
}: {
  rotulo: ReactNode;
  iconeDe?: string | undefined;
  /** No lugar do ícone pelo nome (ex.: o selo da prévia). */
  icone?: ReactNode | undefined;
  className?: string | undefined;
  children?: ReactNode | undefined;
}) {
  return (
    <div className={"compras-campo" + (className ? " " + className : "")}>
      {icone ?? <IconeDoCampo de={iconeDe ?? String(rotulo)} />}
      <span className="compras-rotulo">{rotulo}</span>
      {children}
    </div>
  );
}

/** Uma opção da barra: [valor, nome] e, quando o nome é longo, o texto curto da barra. */
export type OpcaoDaBarra = [string, string] | [string, string, string];

/**
 * Barra de escolha (U.barraDeEscolha, Rodrigo 13/12/2026): pílula cinza de 30 com as opções lado a lado; a marca na cor da origem anda
 * até a escolhida e cada opção fica na cor ao passar o mouse. O <select> escondido continua sendo a fonte do valor (quem lê .value e
 * ouve "change" não muda); a barra só escreve nele.
 */
export function BarraDeEscolha({
  rotulo,
  opcoes,
  inicial,
  aoMudar,
  selectRef,
  desenhos,
}: {
  rotulo: string;
  opcoes: OpcaoDaBarra[];
  inicial: string;
  aoMudar?: ((valor: string) => void) | undefined;
  selectRef?: ((n: HTMLSelectElement | null) => void) | undefined;
  /** O ícone de cada opção (o desenho do SVG, texto fixo do código), como na barra do site (U.barraDeEscolha). */
  desenhos?: Record<string, string> | undefined;
}) {
  const [valor, setValor] = useState(() => (opcoes.some(([v]) => v === inicial) ? inicial : ""));
  const barra = useRef<HTMLDivElement>(null);
  const sel = useRef<HTMLSelectElement | null>(null);
  useLayoutEffect(() => {
    const b = barra.current!;
    const pintar = () => {
      const o = b.querySelector<HTMLElement>('.compras-barra-opcao[aria-checked="true"]');
      if (!o) return;
      b.style.setProperty("--marca-y", o.offsetTop + "px");
      b.style.setProperty("--marca-x", o.offsetLeft + "px");
      b.style.setProperty("--marca-w", o.offsetWidth + "px");
    };
    pintar();
    if (!window.ResizeObserver) return;
    const obs = new ResizeObserver(pintar);
    obs.observe(b);
    return () => obs.disconnect();
  }, [valor]);
  const escolher = (v: string) => {
    if (v === sel.current!.value) return;
    sel.current!.value = v;
    setValor(v);
    sel.current!.dispatchEvent(new Event("change", { bubbles: true }));
    aoMudar?.(v);
  };
  const marcada = opcoes.some(([v]) => v === valor);
  return (
    <>
      <div className="compras-barra-escolha" role="radiogroup" aria-label={rotulo} ref={barra}>
        <span className="compras-barra-marca" aria-hidden="true" hidden={!marcada} />
        {opcoes.map(([v, nome, curto]) => (
          <button
            key={v}
            type="button"
            className={desenhos?.[v] ? "compras-barra-opcao com-icone" : "compras-barra-opcao"}
            role="radio"
            data-valor={v}
            data-texto={curto || nome}
            aria-checked={v === valor}
            aria-label={curto ? nome : undefined}
            onClick={() => escolher(v)}
          >
            {desenhos?.[v] ? (
              <>
                <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: desenhos[v] }} />
                <span>{curto || nome}</span>
              </>
            ) : (
              curto || nome
            )}
          </button>
        ))}
      </div>
      <select
        hidden
        tabIndex={-1}
        aria-hidden="true"
        defaultValue={marcada ? valor : ""}
        ref={(n) => {
          // Valor que não é opção: o select fica sem escolha, como o select de antes (lê "").
          if (n && n !== sel.current && !opcoes.some(([v]) => v === inicial)) n.value = inicial;
          sel.current = n;
          selectRef?.(n);
        }}
      >
        {opcoes.map(([v, nome]) => (
          <option key={v} value={v}>
            {nome}
          </option>
        ))}
      </select>
    </>
  );
}

/** Linha do cadastro com a barra de escolha (U.campoEmBarra): ícone e nome em cima, a barra de ponta a ponta embaixo. */
export const CampoEmBarra = ({
  rotulo,
  iconeDe,
  ...barra
}: Parameters<typeof BarraDeEscolha>[0] & { iconeDe?: string | undefined }) => (
  <div className="compras-campo compras-campo-barra">
    <IconeDoCampo de={iconeDe ?? rotulo} />
    <span className="compras-rotulo">{rotulo}</span>
    <BarraDeEscolha rotulo={rotulo} {...barra} />
  </div>
);

/** Linha com a chave Ativo/Inativo ou Sim/Não (U.quadroSituacao): nome à esquerda, a chave a 12 da lateral direita do quadro. */
export function Situacao({
  rotulo,
  rotuloDaChave,
  ligado,
  textos,
  aoTocar,
  title,
  dica,
}: {
  rotulo: string;
  rotuloDaChave?: string | undefined;
  ligado: boolean;
  textos: [string, string];
  aoTocar: () => void;
  title?: string | undefined;
  dica?: string | undefined;
}) {
  return (
    <div className="account-status compras-situacao-quadro">
      <span>
        <IconeDoCampo de={rotulo} />
        {rotulo}
      </span>
      <Interruptor rotulo={rotuloDaChave ?? rotulo} ligado={ligado} textos={textos} aoTocar={aoTocar} title={title} />
      {dica ? <small className="profiles-note">{dica}</small> : null}
    </div>
  );
}

const X = "m6 6 12 12M18 6 6 18";
const CHECK = "m5 12 4 4L19 6";
/** Botão do rodapé no padrão do Novo cliente (standard-form-action com o círculo): Cancelar (círculo à esquerda) e Salvar. */
export function BotaoDoRodape({ tipo, onClick }: { tipo: "cancelar" | "salvar"; onClick?: (() => void) | undefined }) {
  const salvar = tipo === "salvar";
  return (
    <button
      type={salvar ? "submit" : "button"}
      className={
        salvar
          ? "btn standard-form-action footer-save-accent acao-com-circulo"
          : "btn ghost standard-form-action footer-cancel-accent acao-com-circulo"
      }
      onClick={onClick}
    >
      {salvar ? "Salvar" : "Cancelar"}
      <svg className="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d={salvar ? CHECK : X} />
      </svg>
    </button>
  );
}

/**
 * Bloco nas linhas da Transferência dentro do cadastro no padrão de referência (horário, equipamento e fechamento do subgrupo de
 * vendas, Taxas da bandeira, máquinas e custos da operadora): as regras delas moram no escopo .transferencia-tela; o título e o
 * quadro seguem o do cadastro (compras.css, "Bloco de linhas no padrão").
 */
export const BlocoDeLinhas = ({ children }: { children: ReactNode }) => (
  <div className="transferencia-tela transferencia-corpo">{children}</div>
);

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
