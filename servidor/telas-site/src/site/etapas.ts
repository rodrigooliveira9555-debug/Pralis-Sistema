// Os erros dos lançamentos em etapas (componentes/GuiaEmEtapas.tsx): cada conferência diz em qual etapa está o campo dela; o Avançar
// olha só a etapa de agora e o Salvar volta à primeira etapa com erro.

export type ErroDaEtapa = { etapa: number; texto: string };
/** A primeira etapa com erro (o lançamento volta para ela ao salvar), ou -1. */
export const primeiraEtapaComErro = (erros: ErroDaEtapa[]) =>
  erros.length ? Math.min(...erros.map((x) => x.etapa)) : -1;
/** O texto dos erros de uma etapa (o Avançar só olha a etapa de agora). */
export const errosDaEtapa = (erros: ErroDaEtapa[], etapa: number) =>
  erros
    .filter((x) => x.etapa === etapa)
    .map((x) => x.texto)
    .join(" ");
/** Pode ir à etapa i: editando, voltando, ou com as etapas anteriores certas. */
export const podeIrPara = (i: number, passo: number, editando: boolean, erros: ErroDaEtapa[]) =>
  editando || i <= passo || erros.every((x) => x.etapa >= i);
