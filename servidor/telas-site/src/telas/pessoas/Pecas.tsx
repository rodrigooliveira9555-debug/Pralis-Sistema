import type { ReactNode } from "react";

// Peças das telas de pessoas do DP (Simples, Completo, Cadastro Colaborador, Admissão, Período de Teste e Demissão), enriquecidas em
// 10/12/2026 (pedido do Marco: "mais ricas, profissionais, com mais elementos e fáceis de usar"). São as mesmas peças do Quadro de
// Lotação e do DES - PGR / Riscos — linha de lista de 52 px com ícone, título e explicação, valor à direita e âmbar para o que pede
// atenção — e a barra de progresso do bonequinho dos uniformes (.boneco-progresso). Nenhum visual novo.

export const ICONES = {
  pessoa: "M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM5 20v-1a7 7 0 0 1 14 0v1",
  pessoas: "M9 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM3 19v-1a6 6 0 0 1 12 0v1M16 5a3 3 0 0 1 0 6M18 13a6 6 0 0 1 3 5v1",
  alerta: "M12 4 2.5 20h19zM12 10v4M12 17h.01",
  relogio: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",
  calendario: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  ok: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12l3 3 5-6",
  documento: "M7 3h7l4 4v14H7zM14 3v4h4M9 12h6M9 16h6",
  exame: "M9 4h6v3H9zM7 5H5v16h14V5h-2M9 14l2 2 4-4",
  ocorrencia: "M5 3v18M5 4h12l-2 4 2 4H5",
  estrela: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
  camisa: "M8 3 3 6l2 4 2-1v12h10V9l2 1 2-4-5-3a4 4 0 0 1-8 0z",
  contrato: "M6 3h12v18H6zM9 8h6M9 12h6M9 16h3",
  saida: "M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10",
  lista: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  livro: "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5",
} as const;
export type NomeIcone = keyof typeof ICONES;

export const Icone = ({ nome }: { nome: NomeIcone }) => (
  <span className="compras-linha-icone">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONES[nome]} />
    </svg>
  </span>
);

/** Valor à direita da linha; em âmbar quando pede atenção (compras-alerta-texto, contraste conferido nos dois temas). */
export const Valor = ({ v, alerta }: { v: string | number; alerta?: boolean | undefined }) => (
  <b className={alerta ? "compras-alerta-texto" : undefined}>{String(v)}</b>
);

/** Linha da lista do site: ícone, título, explicação e, à direita, o valor ou o botão. Com aoClicar, a linha inteira é o botão. */
export function Linha({
  icone,
  titulo,
  texto,
  direita,
  aoClicar,
  rotulo,
}: {
  icone: NomeIcone;
  titulo: string;
  texto?: ReactNode;
  direita?: ReactNode;
  aoClicar?: () => void;
  /** Nome do botão para o leitor de tela (quando o título sozinho não diz o que o toque faz). */
  rotulo?: string;
}) {
  const miolo = (
    <>
      <Icone nome={icone} />
      <span className="compras-linha-texto">
        <b>{titulo}</b>
        {texto ? <small>{texto}</small> : null}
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

/** Barra de progresso (a do bonequinho dos uniformes) com "N de M" ao lado. */
export function Barra({
  feitos,
  total,
  rotulo,
  texto,
}: {
  feitos: number;
  total: number;
  rotulo: string;
  texto?: string;
}) {
  const pct = total > 0 ? Math.round((Math.min(feitos, total) / total) * 100) : 0;
  const t = texto ?? feitos + " de " + total;
  return (
    <span className="dp-progresso">
      <span
        className="boneco-progresso"
        role="progressbar"
        aria-label={rotulo}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={Math.min(feitos, total)}
        aria-valuetext={t}
      >
        <span style={{ width: pct + "%" }} className={pct === 100 ? "is-cheia" : undefined} />
      </span>
      <small>{t}</small>
    </span>
  );
}

/** Escolha "Mostrar" das listas (select do site), com a contagem de cada opção no texto. */
export function Mostrar<T extends string>({
  rotulo,
  valor,
  opcoes,
  aoMudar,
}: {
  rotulo: string;
  valor: T;
  opcoes: { valor: T; texto: string; total: number }[];
  aoMudar: (v: T) => void;
}) {
  return (
    <label className="dp-mostrar">
      {rotulo}
      <select aria-label={rotulo} value={valor} onChange={(e) => aoMudar(e.currentTarget.value as T)}>
        {opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.texto + " (" + o.total + ")"}
          </option>
        ))}
      </select>
    </label>
  );
}
