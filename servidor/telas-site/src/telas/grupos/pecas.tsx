import {
  Children,
  Fragment,
  useCallback,
  useState,
  cloneElement,
  isValidElement,
  useLayoutEffect,
  useRef,
  type ReactElement,
  type ReactNode,
  type Ref,
} from "react";

// Peças das telas dos grupos com o HTML exato das de dist/transferencias/pecas.js (linha, linhaDe, quadro, seção: o padrão novo) e a chave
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
const CIFRAO = '<path d="M12 2v13M15 4.5h-4.5a2.2 2.2 0 0 0 0 4.4h3a2.2 2.2 0 0 1 0 4.4H9"/>';
/**
 * Ícones de valor fixo e variável (Rodrigo, 23/12/2026): o cifrão sobre a linha reta (fixo, estável) ou sobre o zigue-zague de linhas retas,
 * como o traço do batimento cardíaco (variável); e o cadeado fechado (fixo) ou aberto (variável). Na Referência de custo vão os dois,
 * "cifrão / cadeado" antes da palavra: o cifrão para o R$ e o cadeado para o grupo.
 */
const LINHA_FIXA = '<path d="M3 20h18"/>';
const LINHA_VARIAVEL = '<path d="M2 20h5l2-1.8 3 3.3 2-2.5 1.5 1H22"/>';
export const DESENHOS_VALOR = {
  cifraoFixo: CIFRAO + LINHA_FIXA,
  cifraoVariavel: CIFRAO + LINHA_VARIAVEL,
  cadeadoFechado: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  cadeadoAberto: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.8-1.2"/>',
  /** Nenhuma (Rodrigo, 23/12/2026): o tracinho. */
  nenhuma: '<path d="M5 12h14"/>',
  percentual: '<path d="M19 5 5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  /** "fixo/variavel" → [cifrão do R$, cadeado do grupo]. */
  referencia: (valor: string): string[] => {
    const [rs, grupo] = valor.split("/");
    return [
      rs === "fixo" ? CIFRAO + LINHA_FIXA : CIFRAO + LINHA_VARIAVEL,
      grupo === "fixo" ? DESENHOS_VALOR.cadeadoFechado : DESENHOS_VALOR.cadeadoAberto,
    ];
  },
};

/** Ícones das demais pílulas dos grupos (Rodrigo, 23/12/2026). */
export const DESENHOS_OPCAO = {
  /** Referência documental: DOC/F o papel escrito, DOC/NF o papel em branco, DOC/F/NF os dois papéis, um sobre o outro. */
  documento: {
    "DOC/F":
      '<path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2zM9 9h1M9 13h6M9 17h6"/>',
    "DOC/NF":
      '<path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z"/>',
    "DOC/F/NF":
      '<path d="M15 3v4a1 1 0 0 0 1 1h4"/><path d="M18 17h-7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4l5 5v7a2 2 0 0 1-2 2z"/><path d="M16 17v2a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h2"/>',
  } as Record<string, string>,
  /** Tipo do identificador: a figura e o "A13" (letra e números) no quadrinho. */
  figura:
    '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M15 8h.01M3 16l5-5c.9-.9 2.1-.9 3 0l5 5M14 14l1-1c.9-.9 2.1-.9 3 0l3 3"/>',
  caracteres:
    '<rect x="1.5" y="5" width="21" height="14" rx="3"/><text x="12" y="15.4" text-anchor="middle" font-size="9" font-weight="700" style="fill:currentColor;stroke:none">A13</text>',
  /** Finalidade da mercadoria: Venda a etiqueta, Transformação o chapéu de chef. */
  finalidade: {
    VENDA:
      '<path d="M12.6 2.6a2 2 0 0 0-1.4-.6H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4zM7.5 7.5h.01"/>',
    TRANSFORMAÇÃO:
      '<path d="M12 3c1.9 0 3.4 1.2 3.9 2.8A4 4 0 0 1 18 13.5V21H6v-7.5A4 4 0 0 1 8.1 5.8C8.6 4.2 10.1 3 12 3zM6 17h12"/>',
  } as Record<string, string>,
  /** Quem paga: Por máquina a maquininha de cartão (o desenho de VND - Tipos de Operadoras Cartões), Operadora toda o prédio. */
  maquininha:
    '<path d="M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM9 5.5h6v3H9zM9.5 12.5h.01M12 12.5h.01M14.5 12.5h.01M9.5 15.5h.01M12 15.5h.01M14.5 15.5h.01M9.5 18.5h5"/>',
  predio: '<path d="M3 21h18M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16M9 7h1M9 11h1M9 15h1M14 7h1M14 11h1M14 15h1"/>',
  /** Exibição: a lista em árvore (grupos e subgrupos) e a lista simples (completa). */
  arvore: '<path d="M9 6h11M12 12h8M15 18h5M5 4v4h4M5 8v6h7M12 14v4h3"/>',
  lista: '<path d="M9 6h11M9 12h11M9 18h11M5 6h.01M5 12h.01M5 18h.01"/>',
  /** Faturamento medido: o calendário do mês e o calendário com estrela (o ano), como no Repetir. */
  mes: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>',
  ano: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="m12 12.6 1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z"/>',
};

/** A régua da letra, uma só para todas as barras. */
let regua: CanvasRenderingContext2D | null | undefined; // criada no primeiro uso (sem tela, como nos testes, fica sem régua e a conta usa o tamanho na tela)
/** A roleta do site (dist/compras/ui.js, U.barraDeslizante): a barra que anda para o lado, com a escolhida no meio. */
type Roleta = { barra: HTMLElement; definir(v: string): void; levar(suave: boolean): void };
const doSite = () =>
  window as unknown as {
    CicluzComprasUI?: {
      barraDeslizante?(
        itens: ReadonlyArray<readonly [string, string, string | string[] | undefined]>,
        rotulo: string,
        inicial: string,
        aoTrocar: (v: string) => void,
      ): Roleta;
    };
  };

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
  desenhos?: Record<string, string | string[]> | undefined;
}) {
  const [valor, setValor] = useState(() => (opcoes.some(([v]) => v === inicial) ? inicial : ""));
  const desenhosRef = useRef(desenhos);
  const barra = useRef<HTMLDivElement>(null);
  const sel = useRef<HTMLSelectElement | null>(null);
  // Sem caber nem com uma maior na ponta: a roleta do site (U.barraDeslizante, Rodrigo, 24/12/2026), as opções numa linha que anda para o lado,
  // a escolhida no meio. Os refs dão à roleta o valor e o escolher de agora (o encaixe é criado uma vez só).
  const roleta = useRef<Roleta | null>(null);
  const quietaAte = useRef(0);
  const atual = useRef({ valor: "", escolher: (_v: string) => {} });
  // O encaixe das opções, como na barra do site (U.encaixeDaBarra, Rodrigo, 21/12/2026): todas do mesmo tamanho quando cabem; se só uma
  // não cabe, as outras ficam iguais e ela, maior, vai para a ponta direita (pela ordem do CSS, sem mexer nos nós do React); sem caber, quebra a linha.
  const encaixarEPintar = useCallback(() => {
    const b = barra.current;
    if (!b) return;
    const bs = [...b.querySelectorAll<HTMLElement>(".compras-barra-opcao")];
    const W = b.clientWidth;
    if (W && bs.length) {
      // A largura que o nome pede, pela régua da letra (U.larguraNatural do site): o texto, 18 por ícone (14 + 4) com a barra "/" entre dois, e 8 de cada lado.
      // Não depende do que está na tela: vale com as pílulas escondidas pela roleta e antes de a fonte carregar de vez.
      const natural = (o: HTMLElement) => {
        if (regua === undefined) regua = document.createElement("canvas").getContext?.("2d") ?? null;
        if (!regua) return o.scrollWidth;
        const cs = getComputedStyle(o);
        regua.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
        const icones = o.querySelectorAll(":scope > svg").length;
        return (
          Math.ceil(regua.measureText(o.dataset["texto"] || "").width) +
          18 * icones +
          (icones > 1 ? 8 * (icones - 1) : 0) +
          16
        );
      };
      const larg = bs.map(natural);
      const maior = Math.max(...larg);
      const i = larg.indexOf(maior);
      const resto = Math.max(0, ...larg.filter((_, k) => k !== i));
      const umLongo = maior * bs.length > W && bs.length > 2 && resto * (bs.length - 1) + maior <= W;
      const rolando = maior * bs.length > W && !umLongo && !!doSite().CicluzComprasUI?.barraDeslizante;
      b.classList.toggle("um-longo", umLongo);
      b.classList.toggle("rolando", rolando);
      if (rolando) {
        const item = Math.min(maior, Math.floor(W * 0.6)) + "px";
        if (!roleta.current) {
          const itens = bs.map(
            (o) =>
              [
                o.dataset["valor"] || "",
                o.dataset["texto"] || "",
                desenhosRef.current?.[o.dataset["valor"] || ""],
              ] as const,
          );
          roleta.current = doSite().CicluzComprasUI!.barraDeslizante!(
            itens,
            b.getAttribute("aria-label") || "",
            atual.current.valor,
            // a roleta se ajeita sozinha logo depois de posta no meio: essa volta não é escolha de quem usa
            (v) => {
              if (performance.now() >= quietaAte.current) atual.current.escolher(v);
            },
          );
          b.append(roleta.current.barra);
        }
        if (roleta.current.barra.style.getPropertyValue("--item") !== item) {
          roleta.current.barra.style.setProperty("--item", item);
          roleta.current.definir(atual.current.valor);
          quietaAte.current = performance.now() + 700;
          requestAnimationFrame(() => roleta.current?.levar(false));
        }
      } else if (roleta.current) {
        roleta.current.barra.remove();
        roleta.current = null;
      }
      bs.forEach((o, k) => {
        o.classList.toggle("opcao-longa", umLongo && k === i);
        o.style.order = umLongo && k === i ? "1" : "";
      });
    }
    const o = b.querySelector<HTMLElement>('.compras-barra-opcao[aria-checked="true"]');
    if (!o) return;
    b.style.setProperty("--marca-y", o.offsetTop + "px");
    b.style.setProperty("--marca-x", o.offsetLeft + "px");
    b.style.setProperty("--marca-w", o.offsetWidth + "px");
  }, []);
  // A cada desenho (o React refaz as classes das opções) e a cada troca de tamanho.
  useLayoutEffect(encaixarEPintar);
  useLayoutEffect(() => {
    if (!window.ResizeObserver || !barra.current) return;
    const obs = new ResizeObserver(encaixarEPintar);
    obs.observe(barra.current);
    return () => obs.disconnect();
  }, [encaixarEPintar]);
  const escolher = (v: string) => {
    if (v === sel.current!.value) return;
    roleta.current?.definir(v);
    sel.current!.value = v;
    setValor(v);
    sel.current!.dispatchEvent(new Event("change", { bubbles: true }));
    aoMudar?.(v);
  };
  atual.current = { valor, escolher };
  desenhosRef.current = desenhos;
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
                {/* Dois ícones (Rodrigo, 23/12/2026): ícone / ícone, antes da palavra. */}
                {[desenhos[v]].flat().map((d, i) => (
                  <Fragment key={i}>
                    {i > 0 && (
                      <span className="barra-entre-icones" aria-hidden="true">
                        /
                      </span>
                    )}
                    <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />
                  </Fragment>
                ))}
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
 * Bloco de quadros dentro do cadastro (horário, equipamento e fechamento do subgrupo de vendas, Taxas da bandeira, máquinas e custos da
 * operadora). Desde 24/12/2026 (Rodrigo: "tudo agora") os quadros são os do cadastro: fieldset com o título no legend e linhas compras-campo.
 */
export const BlocoDeLinhas = ({ children }: { children: ReactNode }) => (
  <div className="compras-largo compras-etapa">{children}</div>
);

/** Seção com o título (secao): o título vai no quadro (o legend do fieldset); o que vem depois do quadro entra nele, embaixo. */
export function Secao({ titulo, pecas, className }: { titulo: string; pecas: Peca[]; className?: string | undefined }) {
  const k = pecas.findIndex((x) => isValidElement(x) && x.type === Quadro);
  const q =
    k >= 0 ? (pecas[k] as ReactElement<{ pecas: Peca[]; className?: string; caixaRef?: Ref<HTMLElement> }>) : null;
  const antes = k >= 0 ? pecas.slice(0, k) : [];
  const depois = k >= 0 ? pecas.slice(k + 1) : pecas;
  const cls = [className, q?.props.className].filter(Boolean).join(" ");
  return (
    <Caixa
      tag="fieldset"
      className={"compras-fieldset compras-largo" + (cls ? " " + cls : "")}
      caixaRef={q?.props.caixaRef}
      pecas={[<legend key="titulo">{titulo}</legend>, ...antes, ...(q ? q.props.pecas : []), ...depois]}
    />
  );
}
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
  <Caixa
    tag="fieldset"
    className={"compras-fieldset compras-largo" + (className ? " " + className : "")}
    pecas={pecas}
    caixaRef={caixaRef}
  />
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
      className={"compras-campo" + (className ? " " + className : "")}
      data-icone-de={iconeDe}
      hidden={hidden}
    >
      <span className="compras-rotulo">{rotulo}</span>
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
      className="compras-campo"
      data-icone-de={iconeDe}
      hidden={hidden}
      onClick={(e) => {
        const t = e.target as HTMLElement;
        if (t === e.currentTarget || (t.classList.contains("compras-rotulo") && t.parentElement === e.currentTarget))
          e.currentTarget.querySelector<HTMLElement>(":scope > .campo-da-linha")?.focus();
      }}
    >
      <span className="compras-rotulo">{rotulo}</span>
      {cloneElement(campo, {
        className: (classe ? classe + " " : "") + "campo-da-linha",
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
