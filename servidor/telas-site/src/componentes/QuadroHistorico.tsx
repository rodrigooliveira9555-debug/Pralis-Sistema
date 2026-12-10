import type { ReactNode } from "react";

// Quadro do histórico das telas de lançamento, com o HTML de CicluzUniformUI.quadroHistorico (dist/uniforms.js, que monta com
// CicluzComprasUI.secao, botaoTitulo e pontaDaLista): o título é o botão "Lançamento de …" com o +, e a ponta conta os lançamentos.
// O corpo (a frase e a tabela) vem de quem usa.

export function QuadroHistorico({
  rotulo,
  dica,
  aoNovo,
  total,
  children,
}: {
  rotulo: string;
  dica: string;
  aoNovo: () => void;
  total: number;
  children: ReactNode;
}) {
  const contagem = total + (total === 1 ? " lançamento" : " lançamentos");
  return (
    <section className="compras-secao">
      <div className="compras-secao-cab">
        <h3>
          <button className="btn compras-titulo-botao" type="button" title={dica} aria-label={dica} onClick={aoNovo}>
            {rotulo}
            <svg className="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </h3>
        <span className="compras-secao-ponta">
          <span className="compras-contagem" role="img" aria-label={contagem} title={contagem}>
            {total}
          </span>
        </span>
      </div>
      {children}
    </section>
  );
}
