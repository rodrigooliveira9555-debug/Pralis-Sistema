// Selos das opções: a bandeira do estado e o símbolo do gênero. Era parte de dist/compras/ui.js; migração para TypeScript, 23/12/2026, mesmo código.

/*
 * BANDEIRINHAS DOS ESTADOS (Rodrigo, 28/11/2026): na escolha da UF, o selo quadrado de canto redondo leva a bandeira do estado, desenhada aqui de forma
 * simplificada (as cores e a divisão principal de cada bandeira, sem brasão nem letreiro, que não se leem em 26 px). Nada vem de fora (funciona sem internet).
 */
export const NOMES_UF: Record<string, string> = {
  AC: "Acre",
  AL: "Alagoas",
  AP: "Amapá",
  AM: "Amazonas",
  BA: "Bahia",
  CE: "Ceará",
  DF: "Distrito Federal",
  ES: "Espírito Santo",
  GO: "Goiás",
  MA: "Maranhão",
  MT: "Mato Grosso",
  MS: "Mato Grosso do Sul",
  MG: "Minas Gerais",
  PA: "Pará",
  PB: "Paraíba",
  PR: "Paraná",
  PE: "Pernambuco",
  PI: "Piauí",
  RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul",
  RO: "Rondônia",
  RR: "Roraima",
  SC: "Santa Catarina",
  SP: "São Paulo",
  SE: "Sergipe",
  TO: "Tocantins",
};
export const BANDEIRAS_UF: Record<string, string> = (() => {
  const G = "#009c3b";
  const Y = "#ffdf00";
  const B = "#1f3f99";
  const R = "#d52b1e";
  const W = "#fff";
  const K = "#1a1a1a";
  type N = number;
  const r = (x: N, y: N, w: N, h: N, c: string) =>
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>';
  const p = (d: string, c: string) => '<path d="' + d + '" fill="' + c + '"/>';
  const ci = (x: N, y: N, raio: N, c: string) =>
    '<circle cx="' + x + '" cy="' + y + '" r="' + raio + '" fill="' + c + '"/>';
  const est = (x: N, y: N, raio: N, c: string) =>
    '<polygon fill="' +
    c +
    '" points="' +
    Array.from({ length: 10 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const d = i % 2 ? raio * 0.42 : raio;
      return (x + d * Math.cos(a)).toFixed(2) + "," + (y + d * Math.sin(a)).toFixed(2);
    }).join(" ") +
    '"/>';
  const listras = (cores: string[], n: N) =>
    Array.from({ length: n }, (_, i) => r(0, (24 / n) * i, 24, 24 / n + 0.05, cores[i % cores.length]!)).join("");
  const pontos = (c: string) =>
    ci(3.5, 3.5, 1, c) + ci(8.5, 3.5, 1, c) + ci(6, 7, 1, c) + ci(3.5, 10, 1, c) + ci(8.5, 10, 1, c);
  const faixaSobe = "M17 0H24V7L7 24H0V17Z"; // diagonal do canto de baixo à esquerda ao de cima à direita
  return {
    AC: p("M0 0H24L0 24Z", Y) + p("M24 0V24H0Z", G) + est(6, 6, 4, R),
    AL: r(0, 0, 8, 24, R) + r(8, 0, 8, 24, W) + r(16, 0, 8, 24, B),
    AP: r(0, 0, 24, 24, B) + r(0, 12, 24, 4, G) + r(0, 16, 24, 4, W) + r(0, 20, 24, 4, Y),
    AM:
      r(0, 0, 24, 24, W) +
      r(0, 9, 24, 6, R) +
      r(0, 0, 12, 9, B) +
      ci(3.5, 3, 0.9, W) +
      ci(8.5, 3, 0.9, W) +
      ci(6, 6, 0.9, W),
    BA: listras([W, B], 4) + r(0, 0, 11, 12, R) + p("M5.5 2.5 9 9.5H2Z", W),
    CE: r(0, 0, 24, 24, G) + p("M12 3 22 12 12 21 2 12Z", Y) + ci(12, 12, 4, W),
    DF: r(0, 0, 24, 24, W) + r(7, 7, 10, 10, G) + r(11, 8.5, 2, 7, Y) + r(8.5, 11, 7, 2, Y),
    ES: r(0, 0, 24, 8, B) + r(0, 8, 24, 8, W) + r(0, 16, 24, 8, "#e8a0b4"),
    GO: listras([G, Y], 8) + r(0, 0, 12, 12, B) + pontos(W),
    MA: listras([R, W, K, W], 8) + r(0, 0, 12, 12, B) + est(6, 6, 3.6, W),
    MT: r(0, 0, 24, 24, B) + p("M12 3 22 12 12 21 2 12Z", W) + ci(12, 12, 4.2, G) + est(12, 12, 2.8, Y),
    MS: p("M0 0H24L0 24Z", W) + p("M24 0V24H0Z", G) + p(faixaSobe, B) + est(19, 4.5, 2.6, Y),
    MG: r(0, 0, 24, 24, W) + p("M12 5 19.5 18H4.5Z", R),
    PA: r(0, 0, 24, 24, R) + p(faixaSobe, W) + est(12, 12, 3.4, B),
    PB: r(0, 0, 8, 24, K) + r(8, 0, 16, 24, R),
    PR: r(0, 0, 24, 24, G) + p("M0 0H7L24 17V24H17L0 7Z", W) + ci(12, 12, 4.2, B),
    PE: r(0, 0, 24, 14, B) + r(0, 14, 24, 10, W) + est(12, 6.5, 3.4, Y) + r(11, 15.5, 2, 7, R) + r(8.5, 17.5, 7, 2, R),
    PI: listras([G, Y], 6) + r(0, 0, 12, 12, B) + est(6, 6, 3.6, W),
    RJ: r(0, 0, 12, 12, W) + r(12, 0, 12, 12, B) + r(0, 12, 12, 12, B) + r(12, 12, 12, 12, W),
    RN: r(0, 0, 24, 12, W) + r(0, 12, 24, 12, G),
    RS: p("M0 0H24L0 24Z", G) + p("M24 0V24H0Z", Y) + p(faixaSobe, R),
    RO: r(0, 0, 24, 12, B) + r(0, 12, 24, 12, Y) + p("M0 24 12 12 24 24Z", G) + est(12, 6, 3.4, W),
    RR: r(0, 0, 24, 11, B) + r(0, 11, 24, 3, W) + r(0, 14, 24, 10, G) + r(0, 12, 24, 1.2, R) + est(12, 5.5, 3.4, Y),
    SC: r(0, 0, 24, 24, R) + r(0, 8, 24, 8, W) + p("M12 6 19 12 12 18 5 12Z", G),
    SP: listras([K, W], 13) + r(0, 0, 11, 11, R) + ci(5.5, 5.5, 3, W) + ci(5.5, 5.5, 1.4, B),
    SE: listras([G, Y], 4) + r(0, 0, 12, 12, B) + pontos(W),
    TO: p("M0 0H24L0 24Z", B) + p("M24 0V24H0Z", Y) + p("M15 0H24V9L9 24H0V15Z", W) + ci(12, 12, 3, Y),
  };
})();
/** O selo de uma opção de seleção: a bandeira do estado quando a lista é de UF. */
// Gênero (Rodrigo, 15/12/2026): o símbolo no mesmo quadro e tamanho da bandeira do estado, na cor do cabeçalho; "prefiro não informar" é a exclamação.
export const SELOS_GENERO: Record<string, string> = {
  masculino: '<circle cx="10" cy="14" r="5"/><path d="M13.6 10.4 20 4m-5 0h5v5"/>',
  feminino: '<circle cx="12" cy="9" r="5"/><path d="M12 14v7m-3.5-3.5h7"/>',
  "nao-informar": '<path d="M12 5v9m0 4.5v.5"/>',
};
export const seloDaOpcao = (valor: string): { html: string } | null =>
  SELOS_GENERO[valor]
    ? { html: '<svg class="selo-genero" viewBox="0 0 24 24" aria-hidden="true">' + SELOS_GENERO[valor] + "</svg>" }
    : BANDEIRAS_UF[valor]
      ? {
          html:
            '<svg class="bandeira-uf" viewBox="0 0 24 24" aria-hidden="true">' +
            BANDEIRAS_UF[valor] +
            '<rect x=".5" y=".5" width="23" height="23" rx="5.7" fill="none" stroke="#000" stroke-opacity=".18"/></svg>',
        }
      : null;
