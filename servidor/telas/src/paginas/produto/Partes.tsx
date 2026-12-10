import type { ReactNode } from "react";

// Peças do formulário de produto, usadas pelo cadastro e pelo "Como se compra".
export function Linha({ children }: { children: ReactNode }) {
  return <div className="campo-linha">{children}</div>;
}
export function Secao({ titulo, sub, children }: { titulo: string; sub?: string; children: ReactNode }) {
  return (
    <section className="bloco" aria-label={titulo}>
      <h2 className="secao-titulo">{titulo}</h2>
      {sub ? <p className="texto-suave">{sub}</p> : null}
      {children}
    </section>
  );
}
export function Select(props: {
  id?: string;
  valor: string;
  opcoes: readonly (readonly [string, string])[] | readonly string[];
  vazio?: string;
  aoMudar: (v: string) => void;
  desabilitado?: boolean;
  extra?: Record<string, unknown>;
}) {
  const ops = props.opcoes.map((o) => (typeof o === "string" ? ([o, o] as const) : o));
  return (
    <select
      id={props.id}
      {...props.extra}
      value={props.valor}
      disabled={props.desabilitado}
      onChange={(e) => props.aoMudar(e.target.value)}
    >
      {props.vazio !== undefined ? <option value="">{props.vazio}</option> : null}
      {ops.map(([v, t]) => (
        <option key={v} value={v}>
          {t}
        </option>
      ))}
    </select>
  );
}
