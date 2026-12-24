// As peças das janelas que eram "linha por linha" (Rodrigo, 24/12/2026: "tudo agora"): desenham o padrão novo, o do Novo cliente e dos
// Grupos — o quadro é o fieldset do cadastro (compras-fieldset), o título é o legend (14 negrito, 12 do quadro de cima e 6 do próprio) e
// cada linha é um compras-campo (o ícone, o nome e o campo). Antes: transferencia-secao, transferencia-quadro e transferencia-linha. São o
// jeito curto das telas antigas para o padrão de referência (padrao.ts).
import { ICONE } from "./icones.ts";
import { padrao } from "./padrao.ts";
import { el, ui, type Tocavel } from "./site.ts";

type Filhos = (HTMLElement | null | undefined | false)[];
const cheios = (filhos: Filhos) => filhos.filter(Boolean) as HTMLElement[];

export const linha = (rotulo: string, ...controles: HTMLElement[]): Tocavel => {
  const l = el("div", "compras-campo");
  l.append(el("span", "compras-rotulo", rotulo), ...controles);
  return l;
};
/** Linha com um campo: tocar nela leva ao campo. É uma div (o rótulo padrão do sistema força espaçamento e fonte). */
export const linhaDe = (rotulo: string, controle: HTMLElement): Tocavel => {
  controle.setAttribute("aria-label", rotulo.replace(" *", ""));
  const l = linha(rotulo, controle);
  l._aoTocar = () => controle.focus(); // o toque na linha (acaoDaLinha, em compras/ui.js) leva ao campo
  return l;
};
/** O quadro sem título é o fieldset do padrão. */
export const quadro = (...linhas: Filhos) => {
  const q = el("fieldset", "compras-fieldset compras-largo");
  q.append(...cheios(linhas));
  ui().iconarLinhas(q);
  return q;
};
/** secao(título, quadro, ...notas) põe o título (legend) no quadro e as notas dentro dele, embaixo. Sem quadro, cria um. */
export const secao = (titulo: string, ...filhos: Filhos) => {
  const primeiro = filhos[0];
  const q =
    primeiro instanceof HTMLFieldSetElement && primeiro.matches("fieldset.compras-fieldset")
      ? (filhos.shift() as HTMLFieldSetElement)
      : quadro();
  if (titulo) q.prepend(el("legend", null, titulo));
  q.append(...cheios(filhos));
  return q;
};
/** Data no padrão do site, com o rótulo e o painel dentro do campo. */
export function campoDeData(rotulo: string, valor = "") {
  const d = ui().campoData({ rotulo, valor });
  d.no = el("div", "compras-campo compras-data");
  d.no.append(el("span", "compras-rotulo", rotulo), d.caixa, d.painel);
  return d;
}
/** Chave de ligar e desligar com texto ao lado (Sim/Não). Devolve só a linha da chave, no tamanho da linha do quadro. */
export const chave = (titulo: string, ligada: boolean, textos: string[], aoMudar: (v: boolean) => void) =>
  ui().quadroSituacao(titulo, ligada, { textos, aoMudar }).querySelector<HTMLElement>(".account-status-row")!;
/** Linha que abre algo para baixo: a linha de ação do padrão (o nome, o resumo e a seta no botão redondo); aria-expanded diz se está
 *  aberto. */
export function linhaQueAbre(rotulo: string, aoToque: () => void) {
  const l = padrao.linhaDeAcao(rotulo, ICONE.baixo, rotulo, aoToque);
  l.botao.setAttribute("aria-expanded", "false");
  const abrir = (sim: boolean) => {
    l.botao.setAttribute("aria-expanded", String(sim));
    l.no.classList.toggle("aberto", sim);
  };
  return { no: l.no, resumo: l.resumo, abrir };
}
