import type { MouseEvent } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { site } from "../site/globais.ts";
import { SecaoLista } from "../componentes/SecaoLista.tsx";
import { ajudaPorId } from "./registro.ts";
import type { AjudaDaTela } from "./tipos.ts";

// A janela do "?": a janela padrão do site (CicluzComprasUI.dialogo: cabeçalho na cor da origem, caminho, Fechar, Esc) com quatro
// seções nas peças de lista do site (as mesmas do "Como funciona" do PGR e do Quadro de Lotação): Para que serve, Como usar
// (passos numerados), Dicas e regras importantes e Telas ligadas (cada uma abre a tela pelo endereço, base/enderecos).

const COR = "var(--section-accent,#ef4444)";
const COR_TEXTO = "var(--section-text,#9c1c1c)";

const DICA = "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z";
const TELA = "M4 5h16v14H4zM4 9h16M9 13h6";

const Icone = ({ d }: { d: string }) => (
  <span className="compras-linha-icone" aria-hidden="true">
    <svg viewBox="0 0 24 24">
      <path d={d} />
    </svg>
  </span>
);

function CorpoAjuda({ ajuda, irPara }: { ajuda: AjudaDaTela; irPara: (rota: string) => void }) {
  const ligadas = ajuda.ligadas.map((id) => ajudaPorId(id)).filter((a): a is AjudaDaTela => a !== null);
  const abrir = (e: MouseEvent<HTMLAnchorElement>, rota: string) => {
    // Ctrl/⌘ ou o botão do meio abrem noutra aba, como todo link.
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    irPara(rota);
  };
  return (
    <div className="ajuda-tela-corpo">
      <SecaoLista titulo="Para que serve" corpo="livre">
        <p className="ajuda-tela-serve" id="ajuda-tela-serve">
          {ajuda.serve}
        </p>
      </SecaoLista>
      <SecaoLista titulo="Como usar" corpo="livre">
        <ol className="ajuda-tela-lista ajuda-tela-passos">
          {ajuda.passos.map((p, i) => (
            <li key={i} className="compras-linha">
              <span className="compras-linha-icone ajuda-tela-numero" aria-hidden="true">
                {i + 1}
              </span>
              <span className="compras-linha-texto">{p}</span>
            </li>
          ))}
        </ol>
      </SecaoLista>
      <SecaoLista titulo="Dicas e regras importantes" corpo="livre">
        <ul className="ajuda-tela-lista">
          {ajuda.dicas.map((d, i) => (
            <li key={i} className="compras-linha">
              <Icone d={DICA} />
              <span className="compras-linha-texto">{d}</span>
            </li>
          ))}
        </ul>
      </SecaoLista>
      {ligadas.length ? (
        <SecaoLista titulo="Telas ligadas" corpo="livre">
          <ul className="ajuda-tela-lista">
            {ligadas.map((l) => (
              <li key={l.id}>
                <a className="compras-linha ajuda-tela-ligada" href={l.rota} onClick={(e) => abrir(e, l.rota)}>
                  <Icone d={TELA} />
                  <span className="compras-linha-texto">{l.nome}</span>
                  <span className="ajuda-tela-seta" aria-hidden="true">
                    ›
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </SecaoLista>
      ) : null}
    </div>
  );
}

/** Abre a ajuda. Sem a janela padrão do site devolve false (quem chamou avisa). Ao fechar, o foco volta a `voltarPara`. */
export function abrirJanelaAjuda(ajuda: AjudaDaTela, voltarPara: HTMLElement | null): boolean {
  const U = site().CicluzComprasUI;
  if (!U?.dialogo) return false;
  let destino: string | null = null;
  const d = U.dialogo({
    titulo: "Ajuda · " + ajuda.nome,
    classe: "ajuda-tela-janela",
    cor: COR,
    corTexto: COR_TEXTO,
    montar: (form, janela) => {
      const raiz = document.createElement("div");
      form.append(raiz);
      flushSync(() =>
        createRoot(raiz).render(
          <CorpoAjuda
            ajuda={ajuda}
            irPara={(rota) => {
              destino = rota;
              janela.close();
            }}
          />,
        ),
      );
      return null;
    },
    aoFechar: () => {
      if (destino) {
        const rotas = site().CicluzRotas;
        if (rotas) void rotas.abrir(destino);
        else location.hash = destino;
      } else voltarPara?.focus();
    },
  });
  // Nome e descrição da janela para o leitor de tela; o foco começa no começo do texto (não no último link da lista).
  const titulo = d.querySelector("h2");
  if (titulo) {
    titulo.id ||= "ajuda-tela-titulo";
    d.setAttribute("aria-labelledby", titulo.id);
  }
  d.setAttribute("aria-describedby", "ajuda-tela-serve");
  // O site arruma a janela logo depois de abrir (people-header-pilot.js leva o corpo para o painel, o que tira o foco): o foco vai
  // para o começo do texto depois disso, como o ✓ da janela padrão (compras/ui.js, 120 ms).
  const inicio = d.querySelector<HTMLElement>(".ajuda-tela-corpo");
  if (inicio) inicio.tabIndex = -1;
  const focar = () => {
    if (d.open && inicio && !inicio.contains(document.activeElement)) inicio.focus({ preventScroll: true });
  };
  focar();
  setTimeout(focar, 150);
  return true;
}
