import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { AreaConplus } from "../paginas/conplus/Conplus";
import { ProvedorSessao } from "../sessao/sessao";
import { estiloDaOrigem } from "../tema/cores";
import type { Tema } from "../tema/tema";
import css from "../tema/tema.css?inline";
import { CLASSE_EMBUTIDA, cssDaSombra } from "./estilo";

// Área ConPlus dentro da moldura do S2 (Marco, 04/12/2026: "a tela certa é assim", a moldura da tela da Stone).
// O S2 (telas-site/src/base/conplus.ts) cria a tela no padrão dele (cabeçalho com o caminho, barra de baixo, Voltar) e chama
// montar() com o corpo dela. Este arquivo sai com nome fixo em /novo/embutida/conplus.js (vite.embutida.config.ts).

/** Tema do S2: a classe dark-theme no body (o botão de tema do site). */
const temaDoSite = (): Tema => (document.body.classList.contains("dark-theme") ? "sombra" : "luz");

function Caixa() {
  const [tema, setTema] = useState<Tema>(temaDoSite);
  useEffect(() => {
    const observador = new MutationObserver(() => setTema(temaDoSite()));
    observador.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    return () => observador.disconnect();
  }, []);
  return (
    <div
      className={CLASSE_EMBUTIDA}
      data-tema={tema}
      style={{ ...estiloDaOrigem("despesas", tema), colorScheme: tema === "sombra" ? "dark" : "light" }}
    >
      <ProvedorSessao>
        <AreaConplus />
      </ProvedorSessao>
    </div>
  );
}

/** Monta a área no elemento dado e devolve a função que desmonta. */
export function montar(onde: HTMLElement): () => void {
  const sombra = onde.shadowRoot ?? onde.attachShadow({ mode: "open" });
  const estilo = document.createElement("style");
  estilo.textContent = cssDaSombra(css);
  const raiz = document.createElement("div");
  sombra.replaceChildren(estilo, raiz);
  const app = createRoot(raiz);
  app.render(
    <StrictMode>
      <Caixa />
    </StrictMode>,
  );
  return () => {
    app.unmount();
    sombra.replaceChildren();
  };
}
