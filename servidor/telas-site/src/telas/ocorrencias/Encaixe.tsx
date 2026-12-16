import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useEncaixe } from "../grupos/pecas.tsx";

// As peças do site que desenham os próprios campos (a matriz de categorias, dist/occurrence-matrix.js; o aviso de falta e o atestado,
// dist/dp/ocorrencias-aviso.js e -atestado.js) entram no quadro do padrão (fieldset.compras-fieldset) como linhas dele: a <label> com o
// nome solto vira .compras-campo com o nome em .compras-rotulo (o nome dentro do campo e o ícone, dist/compras/ui.js), e o resto (notas,
// botões, o histórico da pessoa) ocupa a largura toda. A peça continua sendo do site: ela esconde e mostra as próprias linhas.

const adaptados = new WeakSet<HTMLElement>();
function adaptar(no: HTMLElement) {
  if (adaptados.has(no)) return;
  adaptados.add(no);
  const texto = no.firstChild;
  if (no.tagName === "LABEL" && texto?.nodeType === Node.TEXT_NODE && texto.textContent?.trim()) {
    no.classList.add("compras-campo");
    const rotulo = document.createElement("span");
    rotulo.className = "compras-rotulo";
    rotulo.textContent = texto.textContent;
    no.replaceChild(rotulo, texto);
  } else no.classList.add("compras-largo");
}

type Ui = { iconarLinhas?(raiz: HTMLElement): void };

/** Quadro com as linhas de uma peça do site; depois delas, as peças do React (children). */
export function QuadroDoSite({
  titulo,
  nos,
  children,
  visivel = true,
}: {
  titulo: string;
  nos: HTMLElement[];
  children?: ReactNode;
  visivel?: boolean;
}) {
  const caixa = useRef<HTMLFieldSetElement>(null);
  for (const n of nos) adaptar(n);
  // A legenda em cima, as linhas do site e, embaixo, o que o React desenha (useEncaixe põe o que sobra no fim).
  useEncaixe(caixa, [true, ...nos]);
  // O ícone de cada linha (dist/compras/ui.js carrega depois deste pacote: põe quando já existe; não repete).
  useLayoutEffect(() => {
    if (caixa.current) (window as unknown as { CicluzComprasUI?: Ui }).CicluzComprasUI?.iconarLinhas?.(caixa.current);
  });
  return (
    <fieldset
      className="compras-fieldset compras-largo ocorrencias-pecas"
      ref={caixa}
      style={visivel ? undefined : { display: "none" }}
    >
      <legend>{titulo}</legend>
      {children}
    </fieldset>
  );
}
