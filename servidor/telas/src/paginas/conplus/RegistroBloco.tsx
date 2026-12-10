import { Conplus } from "@cicluz/shared";
import type { ReactNode } from "react";
import { CampoColuna } from "./CampoColuna";

// Um registro da admissão (A, B, C ou um dependente D) num bloco que abre e fecha, com as colunas em grade e as faixas
// do layout (endereço, documentos, banco…) como subtítulos.

type Props = {
  registro: Conplus.Registro;
  /** Chave do bloco para o "ir até o campo" (A, B, C, D0, D1…). */
  chave: string;
  titulo?: string;
  valores: Conplus.Valores;
  fixos: (c: Conplus.Coluna) => string | null;
  opcoes: (c: Conplus.Coluna) => readonly (readonly [string, string])[];
  /** Problemas que já aparecem (campo mexido, ou tentou baixar). */
  problemas: ReadonlyMap<number, string>;
  /** Quantos faltam no bloco, contando os que ainda não aparecem. */
  pendentes: number;
  aberto?: boolean;
  aoMudar: (n: number, valor: string) => void;
  aoSair?: ((n: number) => void) | undefined;
  children?: ReactNode;
};

export function RegistroBloco({
  registro,
  chave,
  titulo,
  valores,
  fixos,
  opcoes,
  problemas,
  pendentes,
  aberto,
  aoMudar,
  aoSair,
  children,
}: Props) {
  const def = Conplus.REGISTROS[registro];
  const faixas = def.faixas ?? [];
  const cols = Conplus.colunas(registro);
  return (
    <details className="conplus-registro" open={aberto} data-bloco={chave}>
      <summary>
        <span className="conplus-registro-sigla" aria-hidden="true">
          {registro}
        </span>
        <span className="conplus-registro-nome">{titulo ?? def.nome}</span>
        <span className="conplus-registro-meta">
          {cols.length} colunas · {def.layout}
        </span>
        <span className={"etiqueta" + (!pendentes ? " etiqueta-ok" : problemas.size ? " etiqueta-alerta" : "")}>
          {pendentes ? `${pendentes} ${pendentes === 1 ? "pendente" : "pendentes"}` : "ok"}
        </span>
      </summary>
      {def.dica ? <p className="texto-suave">{def.dica}</p> : null}
      <div className="conplus-grade">
        {cols.map((c) => {
          const faixa = faixas.find(([de]) => de === c.n);
          return (
            <FaixaECampo key={c.n} faixa={faixa}>
              <CampoColuna
                coluna={c}
                valor={valores[c.n] ?? ""}
                fixo={fixos(c)}
                opcoesTabela={opcoes(c)}
                problema={problemas.get(c.n)}
                aoMudar={aoMudar}
                aoSair={aoSair}
              />
            </FaixaECampo>
          );
        })}
      </div>
      {children}
    </details>
  );
}

function FaixaECampo({
  faixa,
  children,
}: {
  faixa: readonly [number, number, string, string?] | undefined;
  children: ReactNode;
}) {
  if (!faixa) return <>{children}</>;
  return (
    <>
      <div className="conplus-faixa-titulo">
        <strong>{faixa[2]}</strong>
        {faixa[3] ? <small className="campo-dica">{faixa[3]}</small> : null}
      </div>
      {children}
    </>
  );
}
