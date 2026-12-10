// O tema das telas React (tema.css) foi escrito para uma página só dele: variáveis em :root e fundo em html/body.
// Dentro da moldura do S2 a tela mora numa sombra (Shadow DOM), que isola os dois estilos nos dois sentidos.
// Lá dentro não há :root nem body: o que era deles passa para a caixa da tela (.embutida), e o fundo fica o da
// moldura do S2.

export const CLASSE_EMBUTIDA = "embutida";

export function cssDaSombra(css: string): string {
  const caixa = "." + CLASSE_EMBUTIDA;
  return (
    css
      .replace(/:root\[data-tema="sombra"\]/g, `${caixa}[data-tema="sombra"]`)
      .replace(/:root\b/g, caixa)
      .replace(/(^|\n)html,\s*\n?body\s*\{/g, `$1${caixa} {`)
      .replace(/(^|\n)body\s*\{/g, `$1${caixa} {`) +
    `\n${caixa} { background: transparent; min-height: 0; overflow-x: visible; }\n`
  );
}
