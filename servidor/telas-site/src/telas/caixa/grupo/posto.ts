import { caixa } from "../ponte.ts";

// Caixa — o grupo de vendas e o subgrupo (1M, 1T…) escolhidos na tela do grupo, que a Abertura, o Turno e o Fechamento usam.
export const escolhido = { grupoId: "", subgrupoId: "" };

export const grupoAtual = () =>
  caixa()
    .gruposDeVendas()
    .find((g) => g.id === escolhido.grupoId) || null;
export const subgrupoAtual = () => grupoAtual()?.subgrupos.find((s) => s.id === escolhido.subgrupoId) || null;
export const tituloDoGrupo = (g: { nome: string } | null) => "VND - " + (g ? g.nome : "Vendas");
/** O caminho da tela do grupo aberto (as etapas do caixa usam como começo do delas). */
export const caminhoDoGrupo = () => "Entradas · Vendas / Faturamento / Criar / Lançar / " + tituloDoGrupo(grupoAtual());
