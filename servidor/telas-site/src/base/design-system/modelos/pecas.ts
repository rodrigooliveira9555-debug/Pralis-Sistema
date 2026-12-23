// Peças comuns aos dois Modelos de Tela: a cor roxa, a máscara, a data de hoje, os cartões de escolha e as contas.
import { U, el, janela, type ItemDeEscolha, type OpcaoDeCartao } from "../site.ts";

// Do site antigo, no escopo global: os desenhos das linhas do menu (dist/index.html) e as contas ativas do cadastro (dist/index.html).
declare const iconeLinha: Record<string, Record<string, unknown> | undefined> | undefined;
declare const contasAtivas: (() => string[]) | undefined;

export const COR = "#7c3aed";
export const COR_TEXTO = "#ffffff";
/* Lidos na hora do uso: estas peças do site carregam em outros arquivos. */
export const T = () => janela().CicluzTransferencias;
export const C = () => janela().CicluzConsultas || {};
export const R = () => janela().CicluzFieldRules || {};
export const mascara = (input: HTMLInputElement, fn: ((v: string) => string) | undefined) => {
  if (typeof fn === "function")
    input.addEventListener("input", () => {
      input.value = fn(input.value);
    });
  return input;
};
/** A data de n dias atrás (0 = hoje) em AAAA-MM-DD, no dia do aparelho. */
export const diasAtras = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
};
export const hoje = () => diasAtras(0);
export const NADA_GRAVA = "Modelo do Design System: nada é gravado. Confira os campos e feche.";

/* Cartões de escolha (quadrados, como o Tipo de cliente PF / PJ e a Categoria do fornecedor Produto / Serviço), dentro do quadro. Só a marcação mostra o
     escolhido (Rodrigo, 15/12/2026): o nome não repete o texto; tocar de novo no marcado desmarca. */
export const desenhoDoMenu = (grupo: string, linha: string): { html: string } | { icone: string } => {
  try {
    const d = typeof iconeLinha !== "undefined" && iconeLinha[grupo]?.[linha];
    if (typeof d === "function") return { html: '<svg viewBox="0 0 24 24" aria-hidden="true">' + d() + "</svg>" };
  } catch {
    /* menu ainda não carregado */
  }
  return { icone: "fornecedor" };
};
export function caixaDeCartoes(rotulo: string, opcoes: OpcaoDeCartao[]) {
  const caixa = el("div", "account-status compras-situacao-quadro compras-tipo-pessoa");
  const nome = el("span", null, rotulo);
  const cartoes = U.cartoesEscolha({
    rotulo: rotulo.replace(/\s*\*$/, ""),
    multiplo: false,
    desmarcavel: true,
    opcoes: opcoes.map((o) => ({ cor: "var(--menu-accent)", ...o })),
  });
  caixa.append(nome, cartoes);
  return caixa;
}
// As contas: as do cadastro CNT - Grupos de Contas, com o ícone de cada uma; sem cadastro, as de exemplo do modelo.
const contasExemplo: ItemDeEscolha[] = ["Caixa 1", "Cofre", "Banco Exemplo", "Conta Digital Exemplo"].map((nome) => ({
  id: nome,
  nome,
  detalhe: "Conta ativa",
  sigla: "CNT",
}));
// Só as liberadas para quem entrou: lado 'o' (origem, −) ou 'd' (destino, +), como na Transferência.
export const contasDoModelo = (lado: "o" | "d") => (): ItemDeEscolha[] => {
  const H = janela().CicluzHierarquia;
  const todas = typeof contasAtivas === "function" ? contasAtivas() : [];
  const nomes = H && H.filtrarContas ? H.filtrarContas(todas, lado) : todas;
  const padrao = T()?.padrao;
  return todas.length && padrao?.itensDeContas ? padrao.itensDeContas(nomes) : contasExemplo;
};
