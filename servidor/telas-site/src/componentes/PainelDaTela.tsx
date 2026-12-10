import type { ReactNode } from "react";
import { SecaoLista } from "./SecaoLista.tsx";

// O topo das telas do DP que o Marco pediu "mais ricas" (10/12/2026), no molde do DES - PGR / Riscos e do Quadro de Lotação:
// "Como funciona" (passos numerados que se escondem, com atalho para a tela de cada passo) e "Resumo" (uma linha por número, em âmbar
// o que pede atenção). Só as peças do site: seção com contagem (SecaoLista), linha da lista (compras-linha), botão secundário.

const ICONES = {
  pessoa: "M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM5 20v-1a7 7 0 0 1 14 0v1",
  pessoas: "M8 7a3 3 0 1 0 0 .01M2 20v-1a6 6 0 0 1 12 0v1M16 9h5M16 13h5M16 17h3",
  lista: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  dinheiro: "M12 3v18M17 7H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6",
  alerta: "M12 4 2.5 20h19zM12 10v4M12 17h.01",
  escada: "M4 20h4v-4h4v-4h4V8h4",
  setor: "M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6",
  relogio: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  calendario: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  ficha: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  ajustes: "M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1",
  ok: "m5 12 4 4L19 6",
} as const;
export type NomeDoIcone = keyof typeof ICONES;

export const Icone = ({ nome }: { nome: NomeDoIcone }) => (
  <span className="compras-linha-icone">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONES[nome]} />
    </svg>
  </span>
);

/** Linha da lista do site: ícone, título, explicação e, à direita, o valor ou o botão. */
export const LinhaInfo = ({
  icone,
  titulo,
  texto,
  direita,
}: {
  icone: NomeDoIcone;
  titulo: string;
  texto?: string | undefined;
  direita?: ReactNode;
}) => (
  <div className="compras-linha">
    <Icone nome={icone} />
    <span className="compras-linha-texto">
      <b>{titulo}</b>
      {texto ? <small>{texto}</small> : null}
    </span>
    {direita !== undefined && direita !== null ? <span className="compras-linha-direita">{direita}</span> : null}
  </div>
);

/** O número da direita do Resumo; em âmbar quando pede atenção. */
export const Numero = ({ valor, alerta }: { valor: string | number; alerta?: boolean }) => (
  <b className={alerta ? "compras-alerta-texto" : undefined}>{String(valor)}</b>
);

/** Botão que abre a tela ligada ("Abrir DES - …"). Sem a função do site, não aparece. */
export const Atalho = ({ rotulo, abrir }: { rotulo: string; abrir: (() => void) | null | undefined }) =>
  abrir ? (
    <button className="btn secondary" type="button" onClick={abrir}>
      {rotulo}
    </button>
  ) : null;

export type Passo = { icone: NomeDoIcone; titulo: string; texto: string; atalho?: ReactNode };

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
        <LinhaInfo key={p.titulo} icone={p.icone} titulo={i + 1 + ". " + p.titulo} texto={p.texto} direita={p.atalho} />
      ))}
    </SecaoLista>
  );
}
