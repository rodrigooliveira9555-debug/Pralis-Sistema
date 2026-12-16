import type { CSSProperties, ReactNode, RefObject } from "react";
import { lerData, mascaraData } from "../../site/formato.ts";
import { Campo } from "../grupos/pecas.tsx";

// Peças da guia em etapas (15/12/2026): o padrão de referência do Novo cliente (DESIGN_SYSTEM, Rodrigo 13/12/2026), com as mesmas
// classes de dist/compras/ui.js: o quadro com o título (fieldset.compras-fieldset > legend) e a linha com o ícone e o nome dentro do
// campo (Campo, de grupos/pecas.tsx). Os campos de texto continuam não controlados: o controle os lê e escreve pelas refs.

export { Campo, CampoEmBarra } from "../grupos/pecas.tsx";

/**
 * Mostra ou some com display (como as etapas do Novo cliente): o CSS do padrão dá display aos quadros e às etapas, e conta as etapas à
 * vista pelo style (compras.css, .compras-etapa:not([style*="display: none"])).
 */
export const mostrar = (sim: boolean): CSSProperties | undefined => (sim ? undefined : { display: "none" });

/** O quadro do cadastro com o título. */
export const Quadro = ({
  titulo,
  children,
  visivel = true,
  id,
}: {
  titulo: string;
  children: ReactNode;
  visivel?: boolean;
  id?: string;
}) => (
  <fieldset className="compras-fieldset compras-largo" style={mostrar(visivel)} id={id}>
    <legend>{titulo}</legend>
    {children}
  </fieldset>
);

/** Nota de uma linha dentro do quadro (a explicação curta embaixo do campo). */
export const Nota = ({ children, visivel = true }: { children: ReactNode; visivel?: boolean }) => (
  <p className="profiles-note compras-largo" style={mostrar(visivel)}>
    {children}
  </p>
);

/** Campo de data DD/MM/AAAA na linha do cadastro (a mesma máscara e a mesma conferência do CampoData). */
export function Data({ rotulo, campo }: { rotulo: string; campo: RefObject<HTMLInputElement | null> }) {
  return (
    <Campo rotulo={rotulo} iconeDe="Data">
      <input
        ref={campo}
        type="text"
        inputMode="numeric"
        maxLength={10}
        placeholder="DD/MM/AAAA"
        autoComplete="off"
        onInput={(ev) => {
          ev.currentTarget.value = mascaraData(ev.currentTarget.value);
          ev.currentTarget.setCustomValidity("");
        }}
        onBlur={(ev) => {
          const v = ev.currentTarget.value;
          ev.currentTarget.setCustomValidity(v && !lerData(v) ? "Informe uma data válida no formato DD/MM/AAAA." : "");
        }}
      />
    </Campo>
  );
}
