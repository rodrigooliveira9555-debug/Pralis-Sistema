// Remover, excluir e adicionar itens de uma lista de quadros. Era parte de dist/compras/ui.js; migração para TypeScript, 23/12/2026, mesmo código.
import { type AoFazer, ICONES, el, svg } from "./basico.ts";

/**
 * Remover um item dentro do cadastro (linha de conversão, promoção): botão redondo VERMELHO com a lixeira (23/11/2026, Zé), o padrão
 * de excluir do sistema. Redondo de propósito: a regra geral que pinta os botões retangulares das janelas na cor da tela não o pega.
 */
export function botaoRemover(rotulo: string, acao: AoFazer) {
  const b = el("button", "shortcut-circle compras-redondo perigo compras-remover");
  b.type = "button";
  b.title = rotulo;
  b.setAttribute("aria-label", rotulo);
  b.innerHTML = svg(ICONES["lixo"]);
  b.onclick = acao;
  return b;
}
/*
 * AÇÕES DE UMA LISTA DE QUADROS REPETIDOS (Rodrigo, 28/11/2026 — máquinas, custos, vigências, faixas, cargos, dias com horário diferente):
 * embaixo do quadro de cada item, FORA dele, dois botões retangulares do MESMO tamanho, um ao lado do outro, no modelo do Cancelar · Salvar:
 * "Excluir …" vazado (borda e lixeira, à esquerda) e, só no último item, "Adicionar …" cheio (o "+", à direita), na cor do cabeçalho.
 * Lista vazia: só o Adicionar, no rodapé da lista (acoes.vazio). Excluir pede um segundo toque. Sem "adicionar" (ex.: custos, que têm
 * botões de tipo), só o Excluir. Supera a linha "Tirar …" com a lixeira redonda dentro do quadro.
 * acoesDaLista({ adicionar: 'Adicionar máquina', aoAdicionar, excluir: 'Excluir máquina' }) → { vazio, item({ aoExcluir, podeExcluir }), pintar }.
 * item() devolve o rodapé do item: a tela o põe logo depois do quadro. podeExcluir: true / false / função (lida a cada pintura).
 */
function botaoExcluirItem(rotulo: string, acao: AoFazer) {
  const b = el("button", "btn acao-com-circulo acao-do-quadro acao-apagar compras-excluir-item");
  b.type = "button";
  const texto = el("span", null, rotulo);
  b.append(texto);
  b.setAttribute("aria-label", rotulo);
  b.insertAdjacentHTML(
    "beforeend",
    '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">' + ICONES["lixo"] + "</svg>",
  );
  let confirmando = false;
  b.onclick = () => {
    if (!confirmando) {
      confirmando = true;
      texto.textContent = "Toque de novo";
      b.setAttribute("aria-label", rotulo + ": toque de novo para confirmar");
      return;
    }
    acao();
  };
  return b;
}
export function botaoAdicionarItem(rotulo: string, acao: AoFazer) {
  // Botão de dentro do quadro (acao-do-quadro): cinza; ao passar o mouse, na cor do cabeçalho (29/11/2026, Rodrigo).
  const b = el("button", "btn acao-com-circulo acao-do-quadro compras-adicionar-item");
  b.type = "button";
  b.setAttribute("aria-label", rotulo);
  b.append(el("span", null, rotulo));
  b.insertAdjacentHTML(
    "beforeend",
    '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  );
  b.onclick = acao;
  return b;
}
type ItemDaLista = { aoExcluir: AoFazer; podeExcluir: boolean | (() => boolean); rotulo: string; rodape: HTMLElement };
export function acoesDaLista({
  adicionar = "",
  aoAdicionar = () => {},
  excluir = "Excluir",
  podeAdicionar,
}: {
  adicionar?: string;
  aoAdicionar?: AoFazer;
  excluir?: string;
  podeAdicionar?(): boolean;
}) {
  const itens: ItemDaLista[] = [];
  const vazio = el("div", "compras-form-rodape compras-item-acoes so-adicionar");
  const pode = (it: ItemDaLista) => (typeof it.podeExcluir === "function" ? it.podeExcluir() : it.podeExcluir);
  // Cada botão vai numa caixinha própria (display: contents): o layout-review.js não os junta como o par Cancelar · Salvar (que é flex à direita) e a grade os põe nas colunas.
  // podeAdicionar(): falso apaga o Adicionar (ex.: todos os dias já têm horário diferente).
  const novoAdicionar = () => {
    const b = botaoAdicionarItem(adicionar, aoAdicionar);
    b.disabled = Boolean(podeAdicionar && !podeAdicionar());
    return b;
  };
  const caixa = (b: HTMLElement) => {
    const c = el("span", "compras-item-acao");
    c.append(b);
    return c;
  };
  function pintar() {
    itens.forEach((it, k) =>
      it.rodape.replaceChildren(
        ...[
          pode(it) &&
            caixa(
              botaoExcluirItem(it.rotulo, () => {
                const i = itens.indexOf(it);
                if (i >= 0) itens.splice(i, 1);
                it.rodape.remove();
                it.aoExcluir();
                pintar();
              }),
            ),
          adicionar && k === itens.length - 1 && caixa(novoAdicionar()),
        ].filter((x): x is HTMLElement => Boolean(x)),
      ),
    );
    vazio.replaceChildren(...(adicionar && !itens.length ? [caixa(novoAdicionar())] : []));
    vazio.hidden = !vazio.childElementCount;
  }
  pintar(); // lista que nasce vazia já mostra o Adicionar
  return {
    vazio,
    pintar,
    item({
      aoExcluir,
      podeExcluir = true,
      rotulo = excluir,
    }: {
      aoExcluir: AoFazer;
      podeExcluir?: boolean | (() => boolean);
      rotulo?: string;
    }) {
      const it = { rodape: el("div", "compras-form-rodape compras-item-acoes"), aoExcluir, podeExcluir, rotulo };
      itens.push(it);
      pintar();
      return it.rodape;
    },
  };
}
