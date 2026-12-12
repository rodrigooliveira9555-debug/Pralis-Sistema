import type { ReactNode } from "react";

// Linha da lista do site (compras-linha de dist/compras/ui.js): ícone, título, explicação e, à direita, o valor ou o botão. A mesma
// peça do Resumo do Quadro de Lotação e do DES - PGR / Riscos, usada pelos painéis de Ocorrências, Tipos, Ponto e Mapa (10/12/2026).
// O número em âmbar (compras-alerta-texto) marca o que pede atenção.

export const ICONES_LINHA = {
  lista: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  pessoa: "M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM5 20v-1a7 7 0 0 1 14 0v1",
  alerta: "M12 4 2.5 20h19zM12 10v4M12 17h.01",
  relogio: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  escada: "M4 20h4v-4h4v-4h4V8h4",
  documento: "M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6",
  ok: "M20 6 9 17l-5-5",
  casa: "M3 10 12 4l9 6v10H3V10ZM9 20v-6h6v6",
  calendario: "M4 5h16v16H4zM4 10h16M9 3v4M15 3v4",
} as const;
export type IconeLinha = keyof typeof ICONES_LINHA;

export const IconeDaLinha = ({ nome }: { nome: IconeLinha }) => (
  <span className="compras-linha-icone">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONES_LINHA[nome]} />
    </svg>
  </span>
);

/** Número da ponta direita; com alerta e acima de zero, em âmbar. */
export const Numero = ({ valor, alerta }: { valor: number | string; alerta?: boolean }) => (
  <b className={alerta && valor !== 0 && valor !== "0" ? "compras-alerta-texto" : undefined}>{String(valor)}</b>
);

export function LinhaDaLista({
  icone,
  titulo,
  texto,
  direita,
}: {
  icone: IconeLinha;
  titulo: ReactNode;
  texto?: ReactNode;
  direita?: ReactNode;
}) {
  return (
    <div className="compras-linha">
      <IconeDaLinha nome={icone} />
      <span className="compras-linha-texto">
        <b>{titulo}</b>
        {texto ? <small>{texto}</small> : null}
      </span>
      {direita === undefined || direita === null ? null : <span className="compras-linha-direita">{direita}</span>}
    </div>
  );
}
