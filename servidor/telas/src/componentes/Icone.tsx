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
  // Os da linha do formulário no padrão do site (18/12/2026): o desenho diz o que o campo é (nome, quantidade, peso...).
  etiqueta: (
    <>
      <path d="M20 12.6 12.6 20a2 2 0 0 1-2.8 0L3 13.2V3h10.2L20 9.8a2 2 0 0 1 0 2.8z" />
      <path d="M7.5 7.5h.01" />
    </>
  ),
  numero: <path d="M5 9h14M5 15h14M10 4 8 20M16 4l-2 16" />,
  balanca: (
    <>
      <path d="M12 3v18M7 21h10M5 7h14" />
      <path d="m5 7-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z" />
    </>
  ),
  regua: <path d="M3 17 17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2" />,
  caixa: (
    <>
      <path d="m3 7 9-4 9 4v10l-9 4-9-4z" />
      <path d="m3 7 9 4 9-4M12 11v10" />
    </>
  ),
  calendario: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  pessoa: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  local: (
    <>
      <path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z" />
      <circle cx="12" cy="9" r="2.5" />
    </>
  ),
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
