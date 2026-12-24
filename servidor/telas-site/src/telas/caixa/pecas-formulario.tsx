import { useLayoutEffect, useRef, type ReactNode } from "react";
import { IconeDoCampo, Linha, Quadro } from "../../componentes/JanelaDoSite.tsx";
import { siteDoCaixa } from "../../site/globais-vendas-caixa.ts";
import { Leituras, Situacao, type Par } from "./pecas.tsx";

// Caixa — as peças de formulário da Abertura e do Fechamento: a linha com a situação, a hora e a escolha em lista do
// próprio site. Mesmo HTML de dist/caixa/caixa-ui.js, abertura.js e fechamento-comum.js.

/** Linha com a etiqueta de situação à direita (sinal + palavra, nunca só cor). */
export const LinhaSituacao = ({ rotulo, texto, tom }: { rotulo: string; texto: string; tom: string }) => (
  <Linha rotulo={rotulo}>
    <span className="lancamento-linha-valor">
      <Situacao texto={texto} tom={tom} />
    </span>
  </Linha>
);
export const QuadroDeLeituras = ({ pares }: { pares: Par[] }) => (
  <Quadro>
    <Leituras pares={pares} />
  </Quadro>
);
export const Cadeado = ({ texto }: { texto: string }) => (
  <span className="caixa-lacrado">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
    {texto}
  </span>
);
export const Acoes = ({ esquerda, children }: { esquerda?: boolean; children: ReactNode }) => (
  <div className={"caixa-acoes" + (esquerda ? " caixa-acoes-esq" : "")}>{children}</div>
);
/** "Antes de abrir:" e a lista do que falta (vazia, só o lugar do aviso). */
export const Pendencias = ({ titulo, lista }: { titulo: string; lista: string[] }) => (
  <div className="caixa-pendencias" role="alert">
    {lista.length ? (
      <>
        <b>{titulo}</b>
        <ul>
          {lista.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </>
    ) : null}
  </div>
);

/** Linha de hora com a roleta do site: tocar na linha abre o painel. aoCriar entrega o campo a quem vai ler o valor. */
export function LinhaHora({
  rotulo,
  valor,
  aoCriar,
}: {
  rotulo: string;
  valor: string;
  aoCriar: (input: HTMLInputElement) => void;
}) {
  const linha = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const no = linha.current as (HTMLDivElement & { _aoTocar?: () => void }) | null;
    const h = siteDoCaixa().CicluzComprasUI?.campoHora?.({ rotulo: rotulo.replace(" *", ""), valor });
    if (!no || !h) return;
    no.append(h.caixa, h.painel);
    aoCriar(h.input);
    let estavaAberto = false;
    no.addEventListener("pointerdown", (e) => {
      estavaAberto = !h.painel.hidden && !h.painel.contains(e.target as Node);
    });
    no._aoTocar = () => {
      if (estavaAberto) {
        estavaAberto = false;
        return;
      }
      h.input.focus();
      h.input.click();
    };
    // Só na montagem (dentro de janela: o corpo é desenhado uma vez).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="compras-campo compras-aniv" ref={linha}>
      <IconeDoCampo de={rotulo} />
      <span className="compras-rotulo">{rotulo}</span>
    </div>
  );
}

/** Grupo cujo quadro tem uma escolha em lista do próprio site (U.escolhaNaLinha); para trocar o valor por fora, remonte (key). */
export function GrupoDeEscolha({
  titulo,
  opcoes,
  aoMudar,
  children,
}: {
  titulo: string;
  opcoes: Record<string, unknown>;
  aoMudar: (valor: string) => void;
  children?: ReactNode;
}) {
  const quadro = useRef<HTMLFieldSetElement>(null);
  const mudar = useRef(aoMudar);
  mudar.current = aoMudar;
  useLayoutEffect(() => {
    const no = siteDoCaixa().CicluzComprasUI?.escolhaNaLinha?.(opcoes);
    if (!no || !quadro.current) return;
    quadro.current.querySelector(":scope > legend")!.after(no); // a escolha logo depois do título, antes das notas
    const avisar = () => mudar.current(no.value);
    no.addEventListener("change", avisar);
    return () => {
      no.removeEventListener("change", avisar);
      no.remove();
    };
    // Só na montagem.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <fieldset className="compras-fieldset compras-largo" ref={quadro}>
      <legend>{titulo}</legend>
      {children}
    </fieldset>
  );
}
