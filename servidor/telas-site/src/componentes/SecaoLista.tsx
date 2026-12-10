import type { ReactNode } from "react";

// Seção das listas do site com o HTML de CicluzComprasUI.secao + pontaDaLista (dist/compras/ui.js): o título e, opcional, a ponta
// com a contagem ("3 postos"). O corpo é a lista de linhas (compras-lista) ou, com corpo="livre", um bloco solto (compras-corpo) para
// nota, filtros e tabela. Usada pelo Quadro de Lotação, pelo Mapa da Loja e pelo DES - PGR / Riscos.

export type Contagem = { total: number; um: string; varios: string };

export function SecaoLista({
  titulo,
  contagem,
  corpo = "lista",
  acao,
  corpoId,
  escondido,
  children,
}: {
  titulo: string;
  contagem?: Contagem | undefined;
  /** Botão na ponta do cabeçalho, antes da contagem (ex.: mostrar ou esconder o corpo). */
  acao?: ReactNode;
  corpo?: "lista" | "livre";
  /** id do corpo (para o aria-controls do botão da ponta) e se ele está escondido. */
  corpoId?: string;
  escondido?: boolean;
  children: ReactNode;
}) {
  const ponta = contagem ? contagem.total + " " + (contagem.total === 1 ? contagem.um : contagem.varios) : "";
  return (
    <section className="compras-secao">
      <div className="compras-secao-cab">
        <h3>{titulo}</h3>
        {contagem || acao ? (
          <span className="compras-secao-ponta">
            {acao}
            {contagem ? (
              <span className="compras-contagem" role="img" aria-label={ponta} title={ponta}>
                {String(contagem.total)}
              </span>
            ) : null}
          </span>
        ) : null}
      </div>
      {corpo === "lista" ? (
        <div className="compras-lista" id={corpoId} hidden={escondido} role="group" aria-label={titulo}>
          {children}
        </div>
      ) : (
        <div className="compras-corpo" id={corpoId} hidden={escondido}>
          {children}
        </div>
      )}
    </section>
  );
}
