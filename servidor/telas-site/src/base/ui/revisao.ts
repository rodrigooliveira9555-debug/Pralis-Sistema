// Blocos da Revisão e as associações. Era parte de dist/compras/ui.js; migração para TypeScript, 23/12/2026, mesmo código.
import { type AoFazer, el, svg } from "./basico.ts";
import { novoIconeDoCampo } from "./icones-do-campo.ts";

declare const iconeLinha: undefined | Record<string, Record<string, unknown>>;
export function listaDaRevisao(
  linhas: [rotulo: string, valor: unknown][],
  vazio = "Sem dados preenchidos nesta etapa",
) {
  const dl = el("dl", "profiles-info compras-revisao-lista");
  const itens: [string, unknown][] = linhas.length ? linhas : [[vazio, "—"]];
  itens.forEach(([r, v]) => {
    const item = el("div", "compras-revisao-item");
    item.append(novoIconeDoCampo(r), el("dt", null, r), el("dd", null, v == null || v === "" ? "—" : String(v)));
    dl.append(item);
  });
  return dl;
}
/** Botão retangular "Editar" de um bloco da Revisão (o botão padrão do sistema): leva à etapa do bloco. Use quadroComEditar para pô-lo no lugar. */
export function botaoEditarBloco(titulo: string, acao: AoFazer) {
  // Botão de dentro do quadro (acao-do-quadro, 29/11/2026, Rodrigo): cinza; ao passar o mouse, na cor do cabeçalho.
  // Do tamanho do Salvar e do Cancelar, à direita do bloco (Zé, 21/12/2026): o texto no span.acao-texto, como nos botões do rodapé.
  const b = el("button", "btn acao-com-circulo acao-do-quadro compras-revisao-editar");
  b.append(el("span", "acao-texto", "Editar"));
  b.type = "button";
  b.setAttribute("aria-label", "Editar " + titulo);
  b.insertAdjacentHTML(
    "beforeend",
    '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/></svg>',
  ); // o lápis já vem aqui
  b.onclick = acao;
  return b;
}
/** O quadro da Revisão com o "Editar" embaixo, à direita, do tamanho do Salvar e do Cancelar (Zé, 21/12/2026; antes, encostado à esquerda: Rodrigo, 28/11/2026). */
/**
 * ASSOCIAÇÕES (Rodrigo, 28/11/2026): bloco à parte, com o título "Associações" e o quadro de borda cinza padrão, para as linhas que ligam o cadastro a
 * outro (Grupo de Despesa, Grupo de Contas). Cada linha no MESMO estilo da lista do cadastro ("DES - Grupos de Despesas"): o selo quadrado cheio com a
 * sigla (.sigla-text) e o nome do cadastro; a linha inteira no tom forte claro da cor da origem.
 * linhas: { no, cor, sigla, nome, obrigatorio }. Devolve { titulo, quadro } para a tela pôr embaixo do quadro principal.
 */
/** Selo de um cadastro (Rodrigo, 29/11/2026): o MESMO desenho do cadastro no menu (iconeLinha, em index.html) — ex.: a maquininha de
 *  "VND - Tipos de Operadoras Cartões", a bandeira de "VND - Tipos de Bandeiras Cartões"; cadastro que no menu usa a sigla fica com a sigla. */
export function seloDoCadastro(selo: HTMLElement, nome: string, sigla?: string) {
  let desenho: (() => string) | null = null;
  try {
    if (typeof iconeLinha !== "undefined")
      for (const m of Object.values(iconeLinha))
        if (typeof m[nome] === "function") {
          desenho = m[nome] as () => string;
          break;
        }
  } catch {
    desenho = null;
  }
  if (desenho) selo.innerHTML = svg(desenho());
  else selo.replaceChildren(el("span", "sigla-text", sigla || ""));
}
export function blocoAssociacoes(
  ...linhas: { no: HTMLElement; cor: string; sigla?: string; nome: string; obrigatorio?: boolean }[]
) {
  const titulo = el("h4", "transferencia-secao-titulo compras-associacoes-titulo", "Associações");
  const quadro = el("div", "transferencia-quadro compras-associacoes");
  linhas.forEach(({ no, cor, sigla, nome, obrigatorio }) => {
    no.classList.add("compras-associacao");
    no.style.setProperty("--assoc-cor", cor);
    const rotulo = no.querySelector(":scope > .transferencia-linha-rotulo");
    if (rotulo && nome) rotulo.textContent = nome + (obrigatorio ? " *" : "");
    let selo = no.querySelector<HTMLElement>(":scope > .compras-campo-icone");
    if (!selo) {
      selo = el("span", "compras-campo-icone");
      selo.setAttribute("aria-hidden", "true");
      no.insertBefore(selo, rotulo);
    }
    seloDoCadastro(selo, nome, sigla);
    quadro.append(no);
  });
  return { titulo, quadro };
}
// O Editar fica DENTRO do quadro, na última linha (29/11/2026, Rodrigo — supera o botão embaixo do quadro, no cinza).
export function quadroComEditar(quadro: HTMLElement, titulo: string, acao: AoFazer) {
  const bloco = el("div", "compras-revisao-bloco compras-largo");
  const rodape = el("div", "compras-form-rodape compras-revisao-rodape compras-acoes-do-bloco");
  rodape.append(botaoEditarBloco(titulo, acao));
  quadro.append(rodape);
  bloco.append(quadro);
  return bloco;
}
