import { useEffect, useRef, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import type { OpcoesDoPopup } from "../../site/globais.ts";

// Popup só de leitura (24/11/2026, pedido do Marco): o detalhe abre por cima da lista, sem virar outra tela. Publicado em
// window.CicluzVendasPdvPopup para a tela em JavaScript extrato-tnp/detalhe.js; as React (Vendas dos PDVs, Cartões Stone,
// Sistema comandas) importam este arquivo. Não é <dialog> de propósito: no S2 toda <dialog> aberta vira tela cheia (people-header-pilot.js). É para CONSULTA
// (nada se edita nem se salva); janelas de cadastro continuam sendo U.dialogo.
// Acessível: role="dialog" + aria-modal, foco vai para o Fechar e fica preso dentro, Esc e o fundo fecham, o foco volta a quem abriu.
// Movimento: entra subindo 8 px com fade (180 ms, vendas-pdv.css); sem movimento com prefers-reduced-motion.
// O corpo é de quem chama: montar(corpo) recebe o nó vazio, depois de o popup estar na página. Antes em dist/vendas-pdv/popup.js.

let seq = 0;

type Props = OpcoesDoPopup & {
  idTitulo: string;
  fechar: () => void;
  refCorpo: (n: HTMLDivElement | null) => void;
  refFechar: (n: HTMLButtonElement | null) => void;
};

function Caixa({ titulo, subtitulo, cor, corTexto, idTitulo, fechar, refCorpo, refFechar }: Props) {
  const caixa = useRef<HTMLDivElement>(null);
  // Tab e Shift+Tab ficam dentro do popup; Esc fecha (na captura: nada por baixo ouve a tecla).
  useEffect(() => {
    function teclas(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        fechar();
        return;
      }
      if (e.key !== "Tab" || !caixa.current) return;
      const focaveis = [
        ...caixa.current.querySelectorAll<HTMLElement>(
          'button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])',
        ),
      ].filter((n) => !(n as HTMLButtonElement).disabled);
      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];
      if (e.shiftKey && document.activeElement === primeiro) {
        e.preventDefault();
        ultimo?.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primeiro?.focus();
      }
    }
    document.addEventListener("keydown", teclas, true);
    return () => document.removeEventListener("keydown", teclas, true);
  }, [fechar]);
  const estilo = {
    ...(cor ? { "--menu-accent": cor } : {}),
    ...(corTexto ? { "--panel-text": corTexto } : {}),
  } as CSSProperties;
  return (
    <div
      ref={caixa}
      className="vendas-pdv-popup"
      role="dialog"
      aria-modal="true"
      aria-labelledby={idTitulo}
      style={estilo}
    >
      <div className="vendas-pdv-popup-cab">
        <div>
          <h2 id={idTitulo}>{titulo}</h2>
          {subtitulo ? <p>{subtitulo}</p> : null}
        </div>
        <button ref={refFechar} className="vendas-pdv-popup-fechar" type="button" aria-label="Fechar" onClick={fechar}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <div ref={refCorpo} className="vendas-pdv-popup-corpo" />
    </div>
  );
}

/** Abre o popup e devolve a função que o fecha (a mesma interface de dist/vendas-pdv/popup.js). */
export function abrirPopup(o: OpcoesDoPopup): () => void {
  const quemAbriu = document.activeElement as HTMLElement | null;
  const fundo = document.createElement("div");
  fundo.className = "vendas-pdv-popup-fundo";
  document.body.append(fundo);
  const raiz = createRoot(fundo);
  let corpo: HTMLDivElement | null = null;
  let botaoFechar: HTMLButtonElement | null = null;
  let fechado = false;
  function fechar() {
    if (fechado) return;
    fechado = true;
    raiz.unmount();
    fundo.remove();
    if (quemAbriu && quemAbriu.isConnected) quemAbriu.focus();
  }
  fundo.addEventListener("pointerdown", (e) => {
    if (e.target === fundo) fechar();
  });
  flushSync(() =>
    raiz.render(
      <Caixa
        {...o}
        idTitulo={"vendas-pdv-popup-titulo-" + ++seq}
        fechar={fechar}
        refCorpo={(n) => {
          corpo = n;
        }}
        refFechar={(n) => {
          botaoFechar = n;
        }}
      />,
    ),
  );
  // O corpo é desenhado por quem chama, fora do React deste popup (o nó fica vazio para o React: ele nunca o redesenha).
  if (corpo) o.montar(corpo);
  (botaoFechar as HTMLButtonElement | null)?.focus();
  return fechar;
}
