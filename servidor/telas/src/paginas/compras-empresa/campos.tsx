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

const so = (v: string, n: number) => v.replace(/\D/g, "").slice(0, n);
/** 000.000.000-00, enquanto digita (como regras().cpfMask do site antigo). */
export const mascaraCpf = (v: string) => {
  const d = so(v, 11);
  return d.length > 9
    ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
    : d.length > 6
      ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`
      : d.length > 3
        ? `${d.slice(0, 3)}.${d.slice(3)}`
        : d;
};
/** 00.000.000/0000-00, enquanto digita. */
export const mascaraCnpj = (v: string) => {
  const d = so(v, 14);
  if (d.length > 12) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  if (d.length > 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`;
  if (d.length > 5) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`;
  if (d.length > 2) return `${d.slice(0, 2)}.${d.slice(2)}`;
  return d;
};
/** (00) 00000-0000 ou (00) 0000-0000, enquanto digita (como mascaraTelefone do Compras). */
export const mascaraTelefone = (v: string) => {
  const d = so(v, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return "(" + d.slice(0, 2) + ") " + d.slice(2);
  if (d.length <= 10) return "(" + d.slice(0, 2) + ") " + d.slice(2, 6) + "-" + d.slice(6);
  return "(" + d.slice(0, 2) + ") " + d.slice(2, 7) + "-" + d.slice(7);
};
export const digitosDe = (v: string) => v.replace(/\D/g, "");

/** Campo de texto com máscara (CPF, CNPJ, CEP, telefone) e teclado de números. */
export function CampoMascara(p: {
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  mascara: (v: string) => string;
  placeholder?: string;
  max?: number;
  tipo?: "text" | "tel";
  dica?: string | undefined;
  aoEnter?: () => void;
}) {
  return (
    <Campo rotulo={p.rotulo} dica={p.dica}>
      {(a) => (
        <input
          {...a}
          type={p.tipo ?? "text"}
          inputMode="numeric"
          autoComplete="off"
          placeholder={p.placeholder}
          maxLength={p.max ?? 20}
          value={p.valor}
          onChange={(e) => p.aoMudar(p.mascara(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === "Enter" && p.aoEnter) {
              e.preventDefault();
              p.aoEnter();
            }
          }}
        />
      )}
    </Campo>
  );
}
