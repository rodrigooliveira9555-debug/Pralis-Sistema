/** Quadro de um tópico: parágrafos, itens [nome, valor] e a amostra viva, montada ao abrir. */
export type Quadro = {
  titulo: string;
  texto?: string[];
  itens?: [nome: string, valor: string][];
  amostra?: () => HTMLElement;
  /** Amostra fora do quadro, como na tela de verdade (botões da página): Rodrigo, 24/12/2026. */
  fora?: boolean;
};
/** Tópico do Design System: vira um cartão (acessos/modulo.js) e a tela "ds-" + id. */
export type Topico = { id: string; titulo: string; resumo: string; quadros: Quadro[] };
