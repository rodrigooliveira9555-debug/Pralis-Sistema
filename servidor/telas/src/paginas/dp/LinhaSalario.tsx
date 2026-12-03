import { ReajusteSalarios as R } from "@cicluz/shared";
import type { KeyboardEvent } from "react";

// Uma linha de DES - Atualização Salários Dissídio Coletivo: o cargo com o salário que vale na data e o campo do novo valor,
// com a variação em %. Enter (aoTeclar) pula para o próximo cargo.
export type Cargo = { chave: string; nome: string; categoria: string | null; cbo: string | null };

export function LinhaCargo(props: {
  cargo: Cargo;
  vigente: R.SalarioVigente | null;
  texto: string;
  aviso: string | undefined;
  editavel: boolean;
  aoMudar: (texto: string) => void;
  aoTeclar: (e: KeyboardEvent<HTMLInputElement>) => void;
  campo: (el: HTMLInputElement | null) => void;
}) {
  const { cargo, vigente, texto } = props;
  const novo = R.lerReais(texto);
  const variacao = vigente && novo !== null ? ((novo - vigente.centavos) / vigente.centavos) * 100 : null;
  const idAviso = `reajuste-aviso-${cargo.chave}`;
  return (
    <li className="item reajuste-linha">
      <div className="item-principal">
        <strong>{cargo.nome}</strong>
        <small>
          {vigente ? `${R.reaisDe(vigente.centavos)} desde ${R.dataBr(vigente.inicio)}` : "Sem salário lançado"}
          {cargo.cbo ? ` · CBO ${cargo.cbo}` : ""}
        </small>
      </div>
      {props.editavel ? (
        <div className="reajuste-valor">
          <input
            ref={props.campo}
            inputMode="decimal"
            enterKeyHint="next"
            placeholder="R$ 0,00"
            aria-label={`Novo salário de ${cargo.nome}`}
            aria-invalid={props.aviso ? true : undefined}
            aria-describedby={props.aviso ? idAviso : undefined}
            value={texto}
            onChange={(e) => props.aoMudar(e.target.value)}
            onKeyDown={props.aoTeclar}
          />
          {variacao !== null ? (
            <small className={variacao < 0 ? "texto-erro" : "texto-suave"}>
              {variacao >= 0 ? "+" : ""}
              {variacao.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%
            </small>
          ) : null}
        </div>
      ) : null}
      {props.aviso ? (
        <small id={idAviso} className="campo-aviso reajuste-aviso" role="alert">
          {props.aviso}
        </small>
      ) : null}
    </li>
  );
}
