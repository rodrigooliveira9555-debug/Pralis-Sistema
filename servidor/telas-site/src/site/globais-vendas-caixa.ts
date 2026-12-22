// Caixa/Vendas: a fronteira com o JavaScript antigo das telas de Caixa, Vendas e Open Finance (migração para TypeScript de 22/12/2026).
// Fica num arquivo próprio, fora de globais.ts, para não conflitar com as outras frentes da migração; o resto da fronteira continua lá.

/** CNT - API Open Finance TNP / HORA / LI (src/telas/extrato-tnp): o menu de Transferências › API lê os cartões e abre pelo cartão. */
export type ExtratoTnpDoSite = { cards(): string[][]; abrir(cartao: string): void };

type JanelaVendasCaixa = Window & {
  CicluzExtratoTnp?: ExtratoTnpDoSite;
};
export const siteVendasCaixa = () => window as JanelaVendasCaixa;

// openSection e sections: o menu de cartões do script do dist/index.html (escopo global, fora do window).
declare const openSection: ((pai: string, secao: string, tipo: string, cor: string) => void) | undefined;
declare const sections: [string, ...unknown[]][] | undefined;
/** Volta ao menu de cartões de uma seção de Transferências (sections[1]); sem o script do site, nada. */
export function abrirSecaoDeTransferencias(secao: string, cor: string) {
  if (typeof openSection === "function" && typeof sections !== "undefined" && sections[1])
    openSection(sections[1][0], secao, "tree", cor);
}
