import { Campo } from "../../componentes/Campos";

// Campos das telas de Compras e Empresa (migração para React, 22/12/2026), sobre o Campo comum das telas novas.

/** Centavos → "R$ 1.234,56" (com espaço comum depois do R$, como o site antigo escreve). */
export const reais = (centavos: number) =>
  (centavos / 100)
    .toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 })
    .replace(/\s/g, " ");

/** Só os dígitos do que foi digitado, em centavos (como a máscara de dinheiro do site antigo: "123456" → R$ 1.234,56). */
export const centavosDoTexto = (texto: string): number => {
  const d = texto
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "")
    .slice(0, 11);
  return d ? parseInt(d, 10) : 0;
};

/** Dinheiro digitado da direita para a esquerda, como no site antigo; o valor é guardado em centavos (inteiro). */
export function CampoDinheiro(p: {
  rotulo: string;
  centavos: number;
  aoMudar: (centavos: number) => void;
  dica?: string;
  rotuloAcessivel?: string;
}) {
  return (
    <Campo rotulo={p.rotulo} dica={p.dica}>
      {(a) => (
        <input
          {...a}
          aria-label={p.rotuloAcessivel}
          inputMode="numeric"
          autoComplete="off"
          placeholder="R$ 0,00"
          maxLength={24}
          value={p.centavos ? reais(p.centavos) : ""}
          onChange={(e) => p.aoMudar(centavosDoTexto(e.target.value))}
        />
      )}
    </Campo>
  );
}

/** Data ISO → DD/MM/AA. */
export const dataBR = (iso: string | undefined | null) =>
  iso && iso.length === 10 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : "";
