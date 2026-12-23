// Modelos em tamanho real do cabeçalho de cima e da barra de baixo, com cada parte numerada.
import { U, el } from "./site.ts";

// As medidas vêm de acessos.css, iguais às das telas.
const marca = (n: number) => el("span", "ds-marca", String(n));
export const DESENHOS_DA_BARRA: [desenho: string, nome: string][] = [
  ['<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', "Menu inicial"],
  ['<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', "Busca"],
  ['<path d="M4 7h10M4 12h7M4 17h4M17 6v12m0 0-3-3m3 3 3-3"/>', "Ordem"],
  ['<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>', "Período"],
  ['<path d="M12 5v14M5 12h14"/>', "Novo"],
  ['<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>', "Símbolo do sistema"],
  ['<path d="m14 6-6 6 6 6"/>', "Voltar"],
  ['<path d="m6 6 12 12M18 6 6 18"/>', "Fechar"],
  ['<path d="m5 12.5 4.5 4.5L19 7.5"/>', "Salvar"],
  ['<circle cx="6" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="18" cy="12" r="1"/>', "Mais atalhos"],
  ['<path d="m5 15 7-7 7 7"/>', "Recolher o cabeçalho"],
];

export function modeloCabecalho() {
  const caixa = el("div", "ds-modelo compras-largo");
  const cab = el("div", "ds-modelo-cab");
  const ic = el("span", "ds-modelo-cab-icone");
  ic.innerHTML = U.svg(
    '<path d="M8 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-2M9 3h6v3H9zM9 11h6M9 15h6"/>',
  );
  const tx = el("div", "ds-modelo-cab-texto");
  const t = el("b", null, "Título da tela");
  const s = el("small", null, "Origem / Submenu / Nome da tela");
  t.append(marca(2));
  s.append(marca(3));
  tx.append(t, s);
  const i1 = el("span", "ds-modelo-cab-ponto");
  i1.append(ic, marca(1));
  cab.append(i1, tx);
  const leg = el("dl", "profiles-info");
  [
    ["1 — Ícone", "Caixa de 30 px, desenho de 21 px. É o ícone do item que abriu a tela."],
    ["2 — Título", "16 px, peso 600, branco."],
    ["3 — Subtítulo", "11 px, branco: o caminho até a tela."],
    [
      "A faixa",
      '58 px de altura, na cor da origem, com a curva "para baixo" nos cantos (duas curvas de 16 px logo abaixo) e 14 px de respiro nas laterais.',
    ],
  ].forEach(([k, v]) => leg.append(el("dt", null, k), el("dd", null, v)));
  const fundo = el("div", "ds-modelo-fundo");
  const corpo = el("div", "ds-modelo-corpo");
  corpo.append(el("span"));
  fundo.append(cab, el("div", "ds-modelo-curva"), corpo);
  caixa.append(fundo, leg);
  return caixa;
}

export function modeloBarra() {
  const caixa = el("div", "ds-modelo compras-largo");
  const barra = el("div", "ds-modelo-barra");
  const bola = ([desenho, nome]: [string, string], k: number) => {
    const c = el("span", "ds-modelo-bola");
    const b = el("span", "ds-modelo-bola-desenho");
    b.innerHTML = U.svg(desenho);
    c.append(b, marca(k + 1));
    c.title = nome;
    return c;
  };
  const bolas = DESENHOS_DA_BARRA.map(bola);
  const grupo = (de: number, ate: number) => {
    const g = el("div", "ds-modelo-grupo");
    g.append(...bolas.slice(de, ate));
    return g;
  };
  barra.append(grupo(0, 5), grupo(5, 6), grupo(6, 11));
  const leg = el("dl", "profiles-info");
  DESENHOS_DA_BARRA.forEach(([, nome], k) =>
    leg.append(
      el("dt", null, k + 1 + " — " + nome),
      el(
        "dd",
        null,
        k < 5 ? "Esquerda: navegação." : k === 5 ? "Meio: abre o menu rápido." : "Direita: ações da tela.",
      ),
    ),
  );
  leg.append(
    el("dt", null, "A faixa"),
    el(
      "dd",
      null,
      "60 px de altura, vidro (película clara translúcida com desfoque), 14 px de margem; cada botão é um círculo de 32 px transparente com fio cinza, que enche na cor da origem ao passar o mouse; o símbolo do meio tem 32 px, sem círculo.",
    ),
  );
  const vidro = el("div", "ds-modelo-vidro");
  vidro.append(barra);
  caixa.append(vidro, leg);
  return caixa;
}
