import type { ReactNode } from "react";
import { LinhaLista, type IconeLinha } from "./LinhaLista.tsx";
import { SecaoLista } from "./SecaoLista.tsx";

// O topo das telas do DP que o Marco pediu "mais ricas" (10/12/2026), no molde do DES - PGR / Riscos e do Quadro de Lotação:
// "Como funciona" (passos numerados que se escondem, com atalho para a tela de cada passo). A linha, o ícone e o número do Resumo são
// os de LinhaLista.tsx (uma peça só para todas as telas); aqui só o passo a passo e o botão de atalho.

/** Botão que abre a tela ligada ("Abrir DES - …"). Sem a função do site, não aparece. */
export const Atalho = ({ rotulo, abrir }: { rotulo: string; abrir: (() => void) | null | undefined }) =>
  abrir ? (
    <button className="btn secondary" type="button" onClick={abrir}>
      {rotulo}
    </button>
  ) : null;

export type Passo = { icone: IconeLinha; titulo: string; texto: string; atalho?: ReactNode };

/** "Como funciona": os passos numerados, com o botão da ponta que esconde e mostra (aria-expanded). */
export function ComoFunciona({
  id,
  aberto,
  alternar,
  passos,
}: {
  /** id do corpo (aria-controls). */
  id: string;
  aberto: boolean;
  alternar: () => void;
  passos: Passo[];
}) {
  return (
    <SecaoLista
      titulo="Como funciona"
      corpoId={id}
      escondido={!aberto}
      acao={
        <button className="btn secondary" type="button" aria-expanded={aberto} aria-controls={id} onClick={alternar}>
          {aberto ? "Esconder o passo a passo" : "Ver o passo a passo"}
        </button>
      }
    >
      {passos.map((p, i) => (
        <LinhaLista
          key={p.titulo}
          icone={p.icone}
          titulo={i + 1 + ". " + p.titulo}
          texto={p.texto}
          direita={p.atalho}
        />
      ))}
    </SecaoLista>
  );
}
