// Padrão "linha por linha" (estilo Apple): um título por assunto e, embaixo, um quadro com uma linha por campo (nome à esquerda, valor à
// direita). Serve às telas que ainda não passaram ao padrão de referência (padrao.ts).
import { ICONE } from "./icones.ts";
import { botaoIcone, el, enfeite, ui, type Tocavel } from "./site.ts";

export const linha = (rotulo: string, ...controles: HTMLElement[]): Tocavel => {
  const l = el("div", "transferencia-linha");
  l.append(el("span", "transferencia-linha-rotulo", rotulo), ...controles);
  return l;
};
/** Linha com um campo: tocar nela leva ao campo. É uma div (o rótulo padrão do sistema força espaçamento e fonte). */
export const linhaDe = (rotulo: string, controle: HTMLElement): Tocavel => {
  controle.classList.add("transferencia-linha-controle");
  controle.setAttribute("aria-label", rotulo.replace(" *", ""));
  const l = linha(rotulo, controle);
  l._aoTocar = () => controle.focus(); // o toque na linha (acaoDaLinha, em compras/ui.js) leva ao campo
  return l;
};
/** Tocar em QUALQUER ponto da linha (data, hora, dias) abre o painel do campo. Se já estava aberto, o toque na linha só o fecha (o
 *  fechamento por toque fora acontece antes do clique). */
export function abreAoTocarNaLinha(l: Tocavel, input: HTMLElement, painel: HTMLElement) {
  let estavaAberto = false;
  l.addEventListener("pointerdown", (e) => {
    estavaAberto = !painel.hidden && !painel.contains(e.target as Node);
  });
  l._aoTocar = () => {
    if (estavaAberto) {
      estavaAberto = false;
      return;
    }
    input.focus();
    input.click();
  };
  l.classList.add("transferencia-linha-abre");
  return l;
}
export const quadro = (...linhas: HTMLElement[]) => {
  const q = el("div", "transferencia-quadro");
  q.append(...linhas);
  return q;
};
export const secao = (titulo: string, ...filhos: HTMLElement[]) => {
  const s = el("section", "transferencia-secao");
  s.append(...(titulo ? [el("h4", "transferencia-secao-titulo", titulo)] : []), ...filhos);
  return s;
};
/** Data no padrão do site, com o rótulo e o painel dentro do campo. */
export function campoDeData(rotulo: string, valor = "") {
  const d = ui().campoData({ rotulo, valor });
  d.no = el("div", "compras-campo compras-data");
  d.no.append(el("span", "compras-rotulo", rotulo), d.caixa, d.painel);
  return d;
}
/** Botão redondo de excluir: cinza em repouso, vermelho ao tocar ou passar. */
export const botaoExcluir = (rotulo: string, acao: () => void, icone: keyof typeof ICONE = "lixeira") =>
  botaoIcone("transferencia-circulo transferencia-circulo-excluir", rotulo, ICONE[icone], acao);
/** Chave de ligar e desligar com texto ao lado (Sim/Não). Devolve só a linha da chave, no tamanho da linha do quadro. */
export const chave = (titulo: string, ligada: boolean, textos: string[], aoMudar: (v: boolean) => void) =>
  ui().quadroSituacao(titulo, ligada, { textos, aoMudar }).querySelector<HTMLElement>(".account-status-row")!;
/** Linha que abre algo para baixo: o nome, um resumo e a seta; aria-expanded diz se está aberto. */
export function linhaQueAbre(rotulo: string, aoToque: () => void) {
  const b = el("button", "transferencia-linha transferencia-linha-acao");
  b.type = "button";
  b.setAttribute("aria-expanded", "false");
  const resumo = el("span", "transferencia-linha-valor");
  const seta = enfeite("transferencia-seta", ui().svg(ICONE.baixo));
  b.append(el("span", "transferencia-linha-rotulo", rotulo), resumo, seta);
  b.onclick = aoToque;
  const abrir = (sim: boolean) => {
    b.setAttribute("aria-expanded", String(sim));
    b.classList.toggle("aberto", sim);
  };
  return { no: b, resumo, abrir };
}
