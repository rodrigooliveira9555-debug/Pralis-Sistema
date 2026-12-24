import { U, el, type PadraoDoFormulario } from "../site.ts";

/* Quadro de lista com "Adicionar" (Rodrigo, 19/12/2026), a peça única dos blocos que juntam vários itens um depois do outro: o desenho do "Retorno (-)"
   (o nome, Expandir e + Adicionar). Com itens, o nome vira a contagem e abre e recolhe a lista. Cada item tem, na ponta direita, a setinha que abre os redondos
   Excluir e, quando há como mudar o item (o.aoEditar), Editar (Rodrigo, 20/12/2026, o mesmo par das ações das linhas das listas). Usada pela Conferência (vídeos),
   pela Repetição e pelos Horários do Agendar. */
export type OpcoesDaLista<I> = {
  /** Título do quadro novo (sem o.quadro). */
  titulo?: string;
  rotulo: string;
  ariaAdicionar: string;
  /** O desenho do botão no lugar do +. */
  iconeBotao?: string;
  singular: string;
  plural: string;
  desenho: string;
  nomeDoItem(k: number): string;
  textoDoItem(item: I): string;
  aoAdicionar(): void;
  aoEditar?: (item: I) => void;
  /** A lista entra num quadro que já existe, antes da linha "antes". */
  quadro?: HTMLElement;
  antes?: HTMLElement;
  /** Uma classe a mais em cada item. */
  classeItem?: string;
};
export type ListaComAdicionar<I> = {
  quadro: HTMLElement;
  linha: HTMLElement;
  itens: I[];
  desenhar(): void;
  adicionar(...novos: I[]): I | undefined;
  remover(item: I): void;
};

export function quadroDeLista<I>(
  P: PadraoDoFormulario,
  repintar: (() => void) | null,
  o: OpcoesDaLista<I>,
): ListaComAdicionar<I> {
  const itens: I[] = [];
  let abertos = false;
  let nos: HTMLElement[] = [];
  const quadro = o.quadro || P.quadro(o.titulo ?? "");
  const linha = P.linhaAdicionar(
    o.rotulo,
    "Adicionar",
    () => o.aoAdicionar(),
    () => {
      abertos = !abertos;
      desenhar();
    },
  );
  linha.botao.setAttribute("aria-label", o.ariaAdicionar);
  const svgDoBotao = linha.botao.querySelector("svg");
  if (o.iconeBotao && svgDoBotao) svgDoBotao.innerHTML = o.iconeBotao;
  if (o.antes) o.antes.before(linha);
  else quadro.append(linha);
  function desenhar() {
    const n = itens.length;
    if (!n) abertos = false;
    linha.contar(n, abertos, o.singular, o.plural);
    nos.forEach((x) => x.remove());
    nos = []; // só os itens desta lista: o quadro pode ter outra (Agendar: Horários e Repetições)
    // Cada item no padrão dos campos (Rodrigo, 20/12/2026): o ícone fixo à esquerda, o nome em cima (10) e o valor embaixo (14), alinhados à esquerda, e, na ponta direita, a setinha.
    if (abertos)
      itens.forEach((it, k) => {
        const l = el("div", "compras-lista-item" + (o.classeItem ? " " + o.classeItem : ""));
        const nome = o.nomeDoItem(k).toLowerCase();
        const ic = el("span", "compras-lista-item-icone");
        ic.setAttribute("aria-hidden", "true");
        ic.innerHTML = U.svg(o.desenho);
        const tx = el("div", "compras-lista-item-texto");
        tx.append(el("strong", "", o.nomeDoItem(k)), el("div", "", o.textoDoItem(it)));
        // A setinha da peça única (P.acoesPelaSeta): primeiro Editar, depois Excluir (Rodrigo, 20/12/2026).
        const editar = o.aoEditar;
        const ac = P.acoesPelaSeta(nome, {
          aoExcluir: () => {
            itens.splice(k, 1);
            desenhar();
          },
          aoEditar: editar ? () => editar(it) : undefined,
        });
        l.append(ic, tx, ac);
        nos.push(l);
      });
    linha.after(...nos);
    U.iconarLinhas(quadro);
    // só a linha da lista: o quadro pode ter outras linhas (Agendar)
    linha.querySelectorAll(":scope > .compras-campo-icone").forEach((i) => {
      i.innerHTML = U.svg(o.desenho);
    });
    if (repintar) repintar();
  }
  desenhar();
  return {
    quadro,
    linha,
    itens,
    desenhar,
    adicionar: (...novos) => {
      itens.push(...novos);
      abertos = true;
      desenhar();
      return novos[0];
    },
    remover: (item) => {
      const i = itens.indexOf(item);
      if (i >= 0) {
        itens.splice(i, 1);
        desenhar();
      }
    },
  };
}
