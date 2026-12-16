import { useRef, type KeyboardEvent, type ReactNode } from "react";

// Abas das telas do DP em etapas (Exames, 15/12/2026; Ocorrências, 16/12/2026): uma coisa por vez na página (Marco: "muita
// informação em todas as páginas"). As classes das abas do site (uniforms-tabs, uniforms-tab) e o teclado das abas: setas, Home e End.

export function Abas<K extends string>({
  prefixo,
  rotulo,
  abas,
  atual,
  aoTrocar,
  classe = "",
}: {
  /** Prefixo dos ids: prefixo-aba-chave e prefixo-painel-chave. */
  prefixo: string;
  rotulo: string;
  abas: readonly (readonly [K, string])[];
  atual: K;
  aoTrocar: (k: K) => void;
  classe?: string;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const teclas = (ev: KeyboardEvent<HTMLDivElement>) => {
    const i = abas.findIndex(([k]) => k === atual),
      n = abas.length;
    const j = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[ev.key];
    if (j === undefined) return;
    ev.preventDefault();
    aoTrocar(abas[j]![0]);
    caixa.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[j]?.focus();
  };
  return (
    <div className={"uniforms-tabs " + classe} role="tablist" aria-label={rotulo} ref={caixa} onKeyDown={teclas}>
      {abas.map(([k, nome]) => (
        <button
          key={k}
          className="uniforms-tab"
          type="button"
          role="tab"
          id={prefixo + "-aba-" + k}
          aria-controls={prefixo + "-painel-" + k}
          aria-selected={atual === k}
          tabIndex={atual === k ? 0 : -1}
          onClick={() => aoTrocar(k)}
        >
          {nome}
        </button>
      ))}
    </div>
  );
}

export const PainelDaAba = ({
  prefixo,
  chave,
  atual,
  children,
}: {
  prefixo: string;
  chave: string;
  atual: string;
  children: ReactNode;
}) => (
  <div
    className="uniforms-section"
    role="tabpanel"
    id={prefixo + "-painel-" + chave}
    aria-labelledby={prefixo + "-aba-" + chave}
    hidden={atual !== chave}
  >
    {children}
  </div>
);
