import type { ReactNode } from "react";

// Linha da lista do site (compras-linha de dist/compras/ui.js): ícone, título, explicação e, à direita, o valor ou o botão. Usada nos
// resumos em números e no "Como funciona" (Quadro de Lotação, PGR / Riscos, Exames, Uniformes, Capacitação, Avaliação do setor,
// Cargos, Plano, Área, Dissídio). O âmbar marca o que pede atenção.

/** Desenhos (atributo d) dos ícones de linha dos resumos. */
export const ICONES_LINHA = {
  frasco: "M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3M7 15h10",
  pessoa: "M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM5 20v-1a7 7 0 0 1 14 0v1",
  produto: "M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9",
  carrinho: "M3 4h2l2.4 11h10.2L20 8H6.2M9 20h.01M17 20h.01",
  alerta: "M12 4 2.5 20h19zM12 10v4M12 17h.01",
  lista: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  relogio: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  calendario: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  ok: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12l3 3 5-6",
  camisa: "M8 3 3 6l2 5 3-1v11h8V10l3 1 2-5-5-3a4 4 0 0 1-8 0z",
  dinheiro: "M12 3v18M16.5 6H10a3 3 0 0 0 0 6h4a3 3 0 0 1 0 6H7",
  caixa: "M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10",
  termo: "M7 3h10v18H7zM10 8h4M10 12h4M10 16h2",
  grade: "M4 5h16v14H4zM4 10h16M4 15h16M10 5v14M15 5v14",
  pessoas: "M8 7a3 3 0 1 0 0 .01M2 20v-1a6 6 0 0 1 12 0v1M16 9h5M16 13h5M16 17h3",
  escada: "M4 20h4v-4h4v-4h4V8h4",
  setor: "M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6",
  ficha: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  video: "M4 6h11v12H4zM15 10l5-3v10l-5-3",
  nota: "M6 3h9l3 3v15H6zM9 12l2 2 4-4M9 17h6",
  chave: "M14 4a6 6 0 1 1-4.9 9.5L3 19.5V21h3v-2h2v-2h2l1.1-1.1A6 6 0 0 1 14 4zM16 8h.01",
  // Telas de pessoas do DP (Simples, Completo, Cadastro Colaborador, Admissão, Período de Teste, Demissão e a Pasta), 10/12/2026.
  documento: "M7 3h7l4 4v14H7zM14 3v4h4M9 12h6M9 16h6",
  exame: "M9 4h6v3H9zM7 5H5v16h14V5h-2M9 14l2 2 4-4",
  ocorrencia: "M5 3v18M5 4h12l-2 4 2 4H5",
  estrela: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
  contrato: "M6 3h12v18H6zM9 8h6M9 12h6M9 16h3",
  saida: "M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10",
  livro: "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5",
} as const;
export type IconeLinha = keyof typeof ICONES_LINHA;

export const IconeDaLinha = ({ nome }: { nome: IconeLinha }) => (
  <span className="compras-linha-icone">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONES_LINHA[nome]} />
    </svg>
  </span>
);

/** Com aoClicar, a linha inteira vira o botão (a Pasta do colaborador leva à seção da ficha); rotulo é o nome para o leitor de tela. */
export function LinhaLista({
  icone,
  titulo,
  texto,
  direita,
  aoClicar,
  rotulo,
}: {
  icone: IconeLinha;
  titulo: string;
  texto?: ReactNode;
  direita?: ReactNode;
  aoClicar?: () => void;
  rotulo?: string;
}) {
  const miolo = (
    <>
      <IconeDaLinha nome={icone} />
      <span className="compras-linha-texto">
        <b>{titulo}</b>
        {texto !== undefined && texto !== null && texto !== "" ? <small>{texto}</small> : null}
      </span>
      {direita !== undefined && direita !== null ? <span className="compras-linha-direita">{direita}</span> : null}
    </>
  );
  return aoClicar ? (
    <button className="compras-linha" type="button" aria-label={rotulo} onClick={aoClicar}>
      {miolo}
    </button>
  ) : (
    <div className="compras-linha">{miolo}</div>
  );
}

/** O número à direita da linha do resumo: em âmbar quando pede atenção. */
export const Numero = ({ valor, alerta }: { valor: string | number; alerta?: boolean | undefined }) => (
  <b className={alerta ? "compras-alerta-texto" : undefined}>{String(valor)}</b>
);
