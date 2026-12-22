import { moeda } from "./motor.ts";

// Caixa — uma linha do comparativo Folha × PDV × Maquininha (P-66, Washington, 30/11/2026): a Folha e a Maquininha contra o PDV, que é a
// referência. Portada igual de dist/caixa/caixa-ui.js (migração para TypeScript, 22/12/2026). Sem tolerância: qualquer diferença aparece.

export type LinhaComparada = {
  rotulo: string;
  folha: number | null;
  pdv: number;
  /** undefined = forma sem maquininha; null = maquininha sem leitura; número = centavos. */
  maq: number | null | undefined;
  problemas: string[];
  maior: number;
};

export function compararLinha({
  rotulo,
  folha,
  pdv,
  maq,
}: Pick<LinhaComparada, "rotulo" | "folha" | "pdv"> & {
  maq?: number | null | undefined;
}): LinhaComparada {
  const problemas: string[] = [];
  let maior = 0;
  const comparar = (nome: string, valor: number) => {
    if (valor === pdv) return;
    problemas.push(
      nome +
        " " +
        moeda(Math.abs(valor - pdv)) +
        (valor > pdv ? " a mais" : " a menos") +
        " que o PDV",
    );
    maior = Math.max(maior, Math.abs(valor - pdv));
  };
  if (folha === null) problemas.push("Sem valor na folha");
  else comparar("Folha", folha);
  if (maq === null) problemas.push("Maquininha sem leitura");
  else if (maq !== undefined) comparar("Maquininha", maq);
  return { rotulo, folha, pdv, maq, problemas, maior };
}
