import { Fragment, type ReactNode } from "react";
import { Botao } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import type { Linha, Linhas } from "./regras.ts";

// Peças da ficha com o HTML de dist/collaborators.js (sectionBox, dl, tableOf).

/** section.profiles-section com o título (sectionBox). */
export const Secao = ({ titulo, children }: { titulo: string; children?: ReactNode }) => (
  <section className="profiles-section">
    <h3>{titulo}</h3>
    {children}
  </section>
);

/** Termos e valores (dl.profiles-info); valor vazio vira "—". */
export const Termos = ({ linhas }: { linhas: Linhas }) => (
  <dl className="profiles-info">
    {linhas.map(([k, v], i) => (
      <Fragment key={i}>
        <dt>{k}</dt>
        <dd>{v || "—"}</dd>
      </Fragment>
    ))}
  </dl>
);

const texto = (c: string | number | null | undefined) => (c == null || c === "" ? "—" : String(c));

/** Tabela da ficha (tableOf): a frase quando não há linha. A célula { botao } vira o botão, que chama aoClicar com o índice da linha. */
export function TabelaDaFicha({
  cabecalho,
  linhas,
  vazio,
  aoClicar,
}: {
  cabecalho: string[];
  linhas: Linha[];
  vazio: string;
  aoClicar?: (i: number) => void;
}) {
  if (!linhas.length) return <p className="profiles-note">{vazio}</p>;
  return (
    <div className="uniforms-table-wrap">
      <Tabela cabecalho={cabecalho}>
        {linhas.map((l, i) => (
          <tr key={i} className={l.cancelada ? "is-cancelled" : undefined}>
            {l.celulas.map((c, j) =>
              c && typeof c === "object" ? (
                <td key={j}>
                  <Botao secundario onClick={() => aoClicar?.(i)}>
                    {c.botao}
                  </Botao>
                </td>
              ) : (
                <td key={j}>{texto(c)}</td>
              ),
            )}
          </tr>
        ))}
      </Tabela>
    </div>
  );
}
