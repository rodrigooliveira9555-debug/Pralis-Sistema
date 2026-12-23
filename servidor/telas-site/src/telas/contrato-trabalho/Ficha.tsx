import type { ReactNode } from "react";
import { Botao } from "../../componentes/Basicos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { imprimir } from "../../site/imprimir.ts";
import { paginaDeImpressao } from "./regras.ts";

/** A janela com os dados em duas colunas e o botão Imprimir: a prévia demonstrativa e a versão gerada. */
export const Ficha = (p: {
  titulo: string;
  linhas: (string | undefined)[][];
  rodape: string;
  aoFechar: () => void;
  children?: ReactNode;
}) => (
  <Janela titulo={p.titulo} aoFechar={p.aoFechar}>
    <p className="people-alert">{p.rodape}</p>
    <div className="uniforms-table-wrap">
      <div className="shell-table-scroll" tabIndex={0} role="region" aria-label="Tabela; deslize para os lados">
        <table className="uniforms-table contracts-data">
          <tbody>
            {p.linhas.map(([nome, valor]) => (
              <tr key={nome}>
                <th>{nome}</th>
                <td>{valor || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
    <div className="people-banner-tools">
      <Botao secundario onClick={() => imprimir(paginaDeImpressao(p.titulo, p.linhas, p.rodape))}>
        Imprimir
      </Botao>
      {p.children}
    </div>
  </Janela>
);
