import type { Conplus } from "@cicluz/shared";
import { memo, useId } from "react";

// Um campo do layout do Questor: rótulo com o nome da coluna, a lista de códigos quando a ConPlus deu uma (ou a tabela de
// códigos importada) e o problema da conferência embaixo. Coluna fixa (identificador, CNPJ, copiada do titular) só mostra.

type Props = {
  coluna: Conplus.Coluna;
  valor: string;
  /** Valor que o S2 põe sozinho (identificador, CNPJ, código da empresa, D3/D4). */
  fixo?: string | null | undefined;
  /** Códigos da tabela importada da ConPlus (cargo, escala, município…). */
  opcoesTabela?: readonly (readonly [string, string])[] | undefined;
  problema?: string | undefined;
  aoMudar: (n: number, valor: string) => void;
  /** A pessoa saiu do campo: a partir daí o problema dele aparece. */
  aoSair?: ((n: number) => void) | undefined;
};

export const CampoColuna = memo(function CampoColuna({
  coluna: c,
  valor,
  fixo,
  opcoesTabela,
  problema,
  aoMudar,
  aoSair,
}: Props) {
  const id = useId();
  const desc = id + "-desc";
  const rotulo = `${c.n} · ${c.rotulo || c.campo || "Coluna " + c.n}${c.obrigatorio ? " *" : ""}`;
  const dica = [
    c.campo,
    c.dica || (c.tabela ? "Tabela de códigos da ConPlus" : ""),
    c.tamanho ? `até ${c.tamanho}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const comum = {
    id,
    "aria-describedby": desc,
    ...(problema ? { "aria-invalid": true as const } : {}),
    onBlur: () => aoSair?.(c.n),
  };
  const mudar = (v: string) => aoMudar(c.n, v);

  let controle;
  if (fixo !== undefined && fixo !== null) {
    controle = <input {...comum} className="conplus-campo-fixo" value={fixo} readOnly />;
  } else if (c.opcoes.length) {
    controle = (
      <select {...comum} value={valor} onChange={(e) => mudar(e.target.value)}>
        <option value="">{c.obrigatorio ? "Escolha" : "(vazio)"}</option>
        {c.opcoes.map(([k, t]) => (
          <option key={k} value={k}>
            {k} · {t}
          </option>
        ))}
        {valor && !c.opcoes.some(([k]) => k === valor) ? <option value={valor}>{valor} · fora da lista</option> : null}
      </select>
    );
  } else {
    const lista = opcoesTabela?.length ? id + "-lista" : undefined;
    controle = (
      <>
        <input
          {...comum}
          value={valor}
          list={lista}
          inputMode={c.tipo === "inteiro" || c.tipo === "codigo" ? "numeric" : c.tipo === "email" ? "email" : undefined}
          placeholder={c.tipo === "data" ? "dd/mm/aaaa" : c.tipo === "decimal" ? "0,00" : undefined}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => mudar(e.target.value)}
        />
        {lista ? (
          <datalist id={lista}>
            {opcoesTabela?.map(([k, t]) => (
              <option key={k} value={k} label={t} />
            ))}
          </datalist>
        ) : null}
      </>
    );
  }

  return (
    <div className={"campo conplus-campo" + (problema ? " conplus-campo-erro" : "")} data-coluna={c.n}>
      <label className="rotulo" htmlFor={id} title={c.descricao}>
        {rotulo}
      </label>
      {controle}
      <small id={desc} className={problema ? "campo-aviso" : "campo-dica"}>
        {problema || dica || " "}
      </small>
    </div>
  );
});
