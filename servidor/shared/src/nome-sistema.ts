// Nome como o site mostra e grava. O formatSystemName do site é esta função (telas-site/src/base/financeiro/componentes.ts):
// "FAXINEIRO" vira "Faxineiro", siglas (DES, CBO, ASO…) ficam em maiúsculas e "de/da/do…" no meio ficam em minúsculas.
// O site grava o salário com o nome do cargo JÁ formatado; quem compara nome de cargo com o documento de salários usa esta.
// Os valores que a função antiga do site dava estão em servidor/tests/unidade/dp-reajuste.test.ts.
const PEQUENAS = new Set(
  "a as o os de da das do dos em na nas no nos por para pela pelas pelo pelos com sem sob sobre entre até e ou".split(" ")
);
const SIGLAS = new Set(
  "CNT VND RET MER DES PDV CBO CPF CNPJ RG CTPS RH DP TI ASO PIS PASEP NIT UF CEP FGTS INSS IRRF PIX NF NFC NFE ME MEI EPP EIRELI SA".split(
    " "
  )
);

export function formatarNomeSistema(valor: unknown): string {
  const texto = String(valor ?? "");
  const misto = texto !== texto.toLocaleUpperCase("pt-BR");
  return texto.replace(/[\p{L}\p{N}]+/gu, (palavra, posicao: number) => {
    const baixa = palavra.toLocaleLowerCase("pt-BR");
    const alta = palavra.toLocaleUpperCase("pt-BR");
    const antes = texto.slice(0, posicao);
    if (SIGLAS.has(alta) || /^[1-4][mt]$/i.test(palavra) || (/^[a-z]$/i.test(palavra) && /categoria\s+$/i.test(antes)))
      return alta;
    if (baixa === "a" && /s\.\s?$/i.test(antes)) return alta;
    if (posicao > 0 && PEQUENAS.has(baixa)) return baixa;
    if (misto && palavra === alta && palavra.length >= 2 && palavra.length <= 4 && baixa !== alta) return alta;
    return baixa.charAt(0).toLocaleUpperCase("pt-BR") + baixa.slice(1);
  });
}
