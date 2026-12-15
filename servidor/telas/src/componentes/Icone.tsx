// Ícones pequenos das telas React (P-97, entrega 5, pedido do Rodrigo: "colocar símbolos": cada campo diz com um desenho o que é). Traço na
// cor do texto (currentColor), 18 × 18, só decoração (aria-hidden): o texto ao lado continua dizendo o que é.
const DESENHOS = {
  relogio: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  moeda: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M15 9.5c-.6-1-1.7-1.5-3-1.5-1.7 0-3 .9-3 2.2 0 3 6 1.6 6 4.6 0 1.3-1.3 2.2-3 2.2-1.3 0-2.5-.6-3-1.6M12 6v2M12 16v2" />
    </>
  ),
  lista: <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />,
  ferramenta: <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.4 2.4-2.6-.4-.4-2.6z" />,
  vassoura: <path d="M14 3l-4 9M7 12h8l2 9H5z" />,
  etapas: <path d="M5 6h14M5 12h14M5 18h14M3 6v12" />,
} as const;
export type NomeIcone = keyof typeof DESENHOS;

export function Icone({ nome }: { nome: NomeIcone }) {
  return (
    <svg
      className="icone"
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {DESENHOS[nome]}
    </svg>
  );
}
