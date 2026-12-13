import { useRef, type CSSProperties, type ReactElement, type ReactNode, type Ref } from "react";
import { IconeDoCampo, useEncaixe, type Peca } from "../grupos/pecas.tsx";
import type { Secao } from "./regras.ts";

// Peças de VND - Clientes com o HTML exato das de dist/compras/ui.js (quadroSituacao, campo, listaDaRevisao, quadroComEditar, vazio): o CSS de
// dist/compras/compras.css (escopo .padrao-piloto / .padrao-cadastro) continua o mesmo. Esconder é sempre display: none no estilo, como o
// mostrar() da tela antiga: o atributo hidden perderia para o display do CSS de algumas linhas.

export const escondido = (sim: boolean): CSSProperties | undefined => (sim ? undefined : { display: "none" });

/** Caixa com peças do React e nós prontos do site (o bloco completo do responsável, a etapa Contrato, o aniversário), na ordem dada. */
export function Caixa({
  tag = "div",
  className,
  pecas,
  style,
  caixaRef,
}: {
  tag?: "div" | "fieldset" | "h3" | "section";
  className?: string | undefined;
  pecas: Peca[];
  style?: CSSProperties | undefined;
  caixaRef?: Ref<HTMLElement> | undefined;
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
      style={style}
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

/** Quadro com título (fieldset.compras-fieldset > legend), como o quadro() da tela antiga. */
export const Quadro = ({
  titulo,
  pecas,
  className,
}: {
  titulo: string;
  pecas: Peca[];
  className?: string | undefined;
}) => (
  <Caixa
    tag="fieldset"
    className={"compras-fieldset" + (className ? " " + className : "")}
    pecas={[<legend key="titulo">{titulo}</legend>, ...pecas]}
  />
);

/** Linha com um campo (U.campo): ícone e nome; o campo recebe o nome acessível de quando a linha foi criada. */
export function Campo({
  rotulo,
  icone,
  children,
  style,
  depois,
}: {
  rotulo: string;
  /** O nome de quando a linha nasceu (dá o ícone); o rótulo pode ganhar o " *" depois. */
  icone: string;
  children: ReactNode;
  style?: CSSProperties | undefined;
  depois?: ReactNode;
}) {
  return (
    <label className="compras-campo" style={style}>
      <IconeDoCampo de={icone} />
      <span className="compras-rotulo">{rotulo}</span>
      {children}
      {depois}
    </label>
  );
}

/**
 * Linha com a chave (U.quadroSituacao): "Situação do cliente" (Ativo/Inativo) ou uma pergunta Sim/Não. Tocar em qualquer parte da linha liga
 * a chave (o U.rotuloNoCampo do formulário faz o clique chegar ao botão).
 */
export function Chave({
  titulo,
  ligado,
  aoTocar,
  textos,
  dica,
  rotuloDaChave,
  largo,
  style,
}: {
  titulo: string;
  ligado: boolean;
  aoTocar: () => void;
  textos?: [string, string] | undefined;
  dica?: string | undefined;
  rotuloDaChave?: string | undefined;
  largo?: boolean | undefined;
  style?: CSSProperties | undefined;
}) {
  return (
    <div className={"account-status compras-situacao-quadro" + (largo ? " compras-largo" : "")} style={style}>
      <span>
        <IconeDoCampo de={titulo} />
        {titulo}
      </span>
      <div className="account-status-row">
        <button
          className="account-status-switch"
          type="button"
          role="switch"
          aria-label={rotuloDaChave ?? titulo}
          aria-checked={ligado}
          onClick={aoTocar}
        >
          <span />
        </button>
        <span className="account-status-text">{textos ? textos[ligado ? 0 : 1] : ligado ? "Ativo" : "Inativo"}</span>
      </div>
      {dica ? <small className="profiles-note">{dica}</small> : null}
    </div>
  );
}

/** Aviso de lista vazia (U.vazio). */
export const Vazio = ({ titulo, texto }: { titulo: string; texto?: string | undefined }) => (
  <div className="compras-vazio">
    <b>{titulo}</b>
    {texto ? <p>{texto}</p> : null}
  </div>
);

const LAPIS = "M4 20h4L19 9l-4-4L4 16zM13 7l4 4";
/**
 * Os blocos da revisão e da visualização (o dlDe da tela antiga: U.listaDaRevisao e U.quadroComEditar). aoEditar(título) devolve a ação que
 * leva à etapa daquele bloco, ou nada: com ela o bloco ganha o "Editar" dentro do quadro, na última linha. Só texto (nada de HTML do cadastro).
 */
export function Blocos({
  secoes,
  aoEditar,
}: {
  secoes: Secao[];
  aoEditar?: ((titulo: string) => (() => void) | null) | undefined;
}) {
  return (
    <div className="compras-largo compras-etapa">
      {secoes.map(([t, linhas]) => {
        const editar = aoEditar ? aoEditar(t) : null;
        const quadro = (
          <fieldset className="compras-fieldset compras-revisao" key={t}>
            <legend>{t}</legend>
            <dl className="profiles-info compras-revisao-lista">
              {(linhas.length ? linhas : [["Sem dados preenchidos nesta etapa", "—"] as [string, string]]).map(
                ([r, v], i) => (
                  <div className="compras-revisao-item" key={i}>
                    <IconeDoCampo de={r} />
                    <dt>{r}</dt>
                    <dd>{v === "" ? "—" : v}</dd>
                  </div>
                ),
              )}
            </dl>
            {editar ? (
              <div className="compras-form-rodape compras-revisao-rodape compras-acoes-do-bloco">
                <button
                  className="btn acao-com-circulo acao-do-quadro compras-revisao-editar"
                  type="button"
                  aria-label={"Editar " + t}
                  onClick={editar}
                >
                  Editar
                  <svg className="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d={LAPIS} />
                  </svg>
                </button>
              </div>
            ) : null}
          </fieldset>
        );
        return editar ? (
          <div className="compras-revisao-bloco compras-largo" key={t}>
            {quadro}
          </div>
        ) : (
          quadro
        );
      })}
    </div>
  );
}
