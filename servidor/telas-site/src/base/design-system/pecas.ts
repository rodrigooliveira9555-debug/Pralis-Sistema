// Peças das amostras do Design System, feitas com as peças das telas em uso (CicluzComprasUI e CicluzTransferencias), para a amostra
// nunca ficar diferente do que o sistema usa de verdade.
import { A, U, el, janela, type PecasDaTransferencia } from "./site.ts";

// Ícones do menu: constantes do script do dist/index.html (escopo global, mas fora do window).
declare const moneyMark: ((i: number) => string) | undefined;
declare const icons: { settings?: string; overview?: string } | undefined;
declare const subIcone: Record<string, string> | undefined;

type DesenhoComNome = [desenho: string, nome: string];

// Todo campo de exemplo desta tela é a LINHA do padrão da Transferência (o desenho antigo, nome em cima e caixa embaixo, não se usa mais).
export const campo = (rotulo: string, no: HTMLElement, dica?: string): HTMLElement => {
  const P = janela().CicluzTransferencias?.pecas;
  if (!P) return U.campo(rotulo, no, dica);
  const l = P.linhaDe(rotulo, no);
  if (dica) {
    l.style.flexWrap = "wrap";
    const nota = el("small", "profiles-note", dica);
    l.append(nota);
    nota.style.cssText = "flex:0 0 100%;text-align:right";
  }
  return l;
};
export const cores = () => ({ cor: A.COR, corTexto: A.COR_TEXTO });
const cor = (hex: string) => {
  const b = el("span", "ds-cor");
  b.style.background = hex;
  b.setAttribute("aria-hidden", "true");
  return b;
};
export const comCor = (hex: string, texto: string) => {
  const s = el("span", "ds-linha-cor");
  s.append(cor(hex), document.createTextNode(texto));
  return s;
};
export const amostra = (...nos: HTMLElement[]) => {
  const a = el("div", "ds-amostra compras-largo");
  const linhas = nos.filter((n) => n.classList.contains("transferencia-linha"));
  const resto = nos.filter((n) => !linhas.includes(n));
  if (linhas.length) {
    const T = el("div", "transferencia-tela ds-transferencia");
    const q = el("div", "transferencia-quadro");
    q.append(...linhas);
    T.append(q);
    a.append(T);
  }
  a.append(...resto);
  return a;
};
export const letra = (texto: string, px: number, peso: number, linha: number) => {
  const p = el("p", "ds-letra", texto);
  p.style.font = peso + " " + px + "px/" + linha + "px var(--ui-font)";
  return p;
};
export const redondo = (rotulo: string, desenho: string, perigo?: boolean) => {
  const b = el("button", "shortcut-circle compras-redondo" + (perigo ? " perigo" : ""));
  b.type = "button";
  b.title = rotulo;
  b.setAttribute("aria-label", rotulo);
  b.innerHTML = U.svg(desenho);
  return b;
};
export const comLegenda = (no: HTMLElement, texto: string) => {
  const c = el("div", "ds-peca");
  c.append(no, el("small", "profiles-note", texto));
  return c;
};
/* Biblioteca de ícones: uma grade com o desenho e o nome de cada um. O desenho vem de onde o sistema o guarda (não é copiado para cá). */
export const umIcone = (html: string, nome: string) => {
  const c = el("div", "ds-icone");
  const q = el("span", "ds-icone-caixa");
  q.setAttribute("aria-hidden", "true");
  q.innerHTML = /^\s*<svg/.test(html) ? html : U.svg(html);
  c.append(q, el("small", null, nome));
  return c;
};
export const grade = (lista: DesenhoComNome[]) => {
  const g = el("div", "ds-icones compras-largo");
  if (!lista.length) g.append(el("p", "profiles-note", "Nenhum ícone encontrado nesta parte."));
  g.append(...lista.map(([html, nome]) => umIcone(html, nome)));
  return g;
};
// Os ícones do menu moram em index.html (icons, subIcone, moneyMark): lidos de lá quando existem.
export const doMenuPrincipal = () => {
  const l: DesenhoComNome[] = [];
  if (typeof moneyMark === "function")
    l.push(
      [moneyMark(0), "Entradas"],
      [moneyMark(1), "Transferências"],
      [moneyMark(2), "Saídas"],
      [moneyMark(3), "Resultados"],
    );
  if (typeof icons !== "undefined") {
    if (icons.settings) l.push([icons.settings, "Configurações"]);
    if (icons.overview) l.push([icons.overview, "Visão Geral"]);
  }
  return l;
};
export const doSubmenu = (): DesenhoComNome[] => {
  if (typeof subIcone === "undefined") return [];
  const porDesenho = new Map<string, string[]>();
  Object.entries(subIcone).forEach(([nome, d]) => {
    porDesenho.set(d, [...(porDesenho.get(d) || []), nome]);
  });
  return [...porDesenho].map(([d, nomes]) => [d, nomes.join(", ")]);
};

export const LAPIS = '<path d="m4 20 4-.8L19 8l-3-3L5 16zM14.5 6.5l3 3"/>';
export const LIXO = '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>';
/** Sigla, nome, chave da cor em CicluzComprasUI.corOrigem e a cor padrão. */
export const ORIGENS: [sigla: string, nome: string, chave: string, padrao: string][] = [
  ["VND", "Entradas · Vendas", "vendas", "#eab308"],
  ["CNT", "Transferências · Contas", "contas", "#f97316"],
  ["DES", "Saídas · Despesas", "despesas", "#ef4444"],
  ["MER", "Saídas · Mercadorias", "mercadorias", "#22c55e"],
  ["RET", "Saídas · Retiradas", "retiradas", "#2563eb"],
];

// As peças reais da Nova Transferência (linha, quadro, data, hora, dias, anexos), dentro do contêiner que carrega o estilo dela.
export function pecaTransferencia(monta: (P: PecasDaTransferencia) => HTMLElement) {
  const T = janela().CicluzTransferencias;
  const caixa = el("div", "transferencia-tela ds-transferencia compras-largo");
  if (!T || !T.pecas) {
    caixa.append(el("p", "profiles-note", "Amostra indisponível: a tela de Transferências não foi carregada."));
    return amostra(caixa);
  }
  caixa.append(monta(T.pecas));
  return amostra(caixa);
}
