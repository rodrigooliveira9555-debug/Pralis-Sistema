// Itens da nota (Rodrigo, 19/12/2026): a PEÇA ÚNICA dos itens com desconto. Era dist/lancamentos/itens-da-nota.js; migração para TypeScript,
// 25/12/2026, sem mudar nenhuma conta. Desde que a Lançar Mercadoria virou React (/novo/lancamentos), quem usa é só a Discriminação da
// conferência do Modelo de lançamento (conferencia-e-grupos.ts). O bloco "Itens da nota" (lista Produto · Qtd. · Desc./Acr. · V. uni. ·
// V. total; Adicionar item e tocar numa linha abrem os campos para baixo; Salvar, Salvar e criar, Cancelar e a lixeira) e o "Desconto ou
// acréscimo da nota" (em R$ e em %, para todos os itens ou só para os escolhidos, pela regra de três). As contas são as do servidor
// (@cicluz/shared/lancamentos/regras-site.ts), importadas direto: saiu a cópia dist/lancamentos/regras.js. No Modelo o estado é só de tela.
import {
  calcularDiscriminacao,
  dinheiroParaApi,
  numeroParaApi,
  paraCentavos,
} from "@cicluz/shared/lancamentos/regras-site.ts";
import type { PadraoDoFormulario, PecasDaTransferencia } from "../site.ts";

/** As peças de tela do site (base/ui), lidas na hora do uso (window.CicluzComprasUI). */
type UIdoSite = typeof import("../../ui/index.ts").UI;
const ui = () => (window as unknown as { CicluzComprasUI: UIdoSite }).CicluzComprasUI;
/** A moeda do site (base/compras/dominio.ts, window.CicluzComprasDominio). */
const dominio = () =>
  (window as unknown as { CicluzComprasDominio: { moeda(v: unknown, casas?: number): string } }).CicluzComprasDominio;

type TipoDoDesconto = "" | "percentual" | "valor";
/** Um item como a tela o guarda: tudo texto, como digitado. ajuste e totalInformado são só de tela (viram o desconto no total em R$). */
export type ItemDaNota = {
  descricao: string;
  quantidade: string;
  valorUnitario: string;
  descontoTipo: TipoDoDesconto;
  descontoValor: string;
  descontoTotalTipo: TipoDoDesconto;
  descontoTotalValor: string;
  grupoId: string;
  ajuste: string;
  totalInformado: string;
};
/** O estado da peça: o que ela lê e muda. */
export type EstadoDosItens = {
  notaAjuste: string;
  notaValor: string;
  notaTodos: string;
  notaItens: Set<number>;
  discriminar: boolean;
  itens: ItemDaNota[];
  descontoTipo: TipoDoDesconto;
  descontoValor: string;
  linhaComErro: number | null;
};
export type PreviaDosItens = {
  total: number;
  desconto: number;
  juros: number;
  linhas: number[];
  diferenca: number;
};
export type BlocoDosItens = {
  desenhar(): void;
  erroNota(): string;
  recalculado(p: PreviaDosItens): void;
  aberto(): number | null;
  definirQuadro(quadro: HTMLElement, chave: HTMLElement): void;
};
type Grupo = readonly [id: string, nome: string];
export type ContextoDosItens = {
  estado: EstadoDosItens;
  P: PadraoDoFormulario;
  ICONE: PecasDaTransferencia["ICONE"];
  repintar: () => void;
  recalcular: () => void;
  previa: () => PreviaDosItens;
  totaisLinha: { value: string }[];
  itensBox: HTMLElement;
  avisoSoma: HTMLElement;
  cadastros: { grupos: Grupo[] };
  comAtual: (lista: Grupo[], atual: string) => Grupo[];
  redesenhar: () => void;
  textos?: Partial<{ itens: string; totalNota: string; vazio: string }>;
};

const casas = (tipo: string) => (tipo === "percentual" ? 4 : 2); // R$ = 2; % = 4 (como no principal)
export const reais = (centavos: number) => dominio().moeda(centavos / 100);

const novoItem = (): ItemDaNota => ({
  descricao: "",
  quantidade: "1",
  valorUnitario: "",
  descontoTipo: "",
  descontoValor: "",
  descontoTotalTipo: "",
  descontoTotalValor: "",
  grupoId: "",
  ajuste: "",
  totalInformado: "",
});
const itensParaApi = (itens: ItemDaNota[]) =>
  itens.map((i) => ({
    descricao: i.descricao.trim(),
    quantidade: numeroParaApi(i.quantidade, 3),
    valorUnitario: numeroParaApi(i.valorUnitario, 4) ?? "0",
    descontoTipo: i.descontoTipo || null,
    descontoValor: i.descontoTipo ? numeroParaApi(i.descontoValor, casas(i.descontoTipo)) : null,
    descontoTotalTipo: i.descontoTotalTipo || null,
    descontoTotalValor: i.descontoTotalTipo ? numeroParaApi(i.descontoTotalValor, casas(i.descontoTotalTipo)) : null,
    grupoId: i.grupoId || null,
  }));
const texto2 = (centavos: number) => Math.floor(centavos / 100) + "," + String(centavos % 100).padStart(2, "0");
const pct = (parte: number, todo: number) =>
  todo > 0 ? ((parte / todo) * 100).toFixed(2).replace(".", ",") + "%" : "—";
/* o campo de dinheiro escreve "R$ 110,00": o R$ e o espaço saem antes da leitura */
const centavosDe = (txt: string | null | undefined) => {
  const v = dinheiroParaApi(String(txt || "").replace(/[^\d.,]/g, ""));
  return v ? paraCentavos(v) : null;
};
// O campo de dinheiro escreve o "R$ 0,00" DEPOIS de quem ouve a digitação: a leitura espera a máscara terminar (senão lê "R$ 0,011" e acusa valor inválido).
const depoisDaMascara = (fn: () => void) => () => setTimeout(fn, 0);
const barraSolta = (sel: HTMLSelectElement, nome: string) => {
  const b = ui().barraDeEscolha(sel);
  b.setAttribute("aria-label", nome);
  return b;
};
// Barra de 24 na frente do nome (Rodrigo, 14/12/2026). Só a marcação mostra o escolhido (15/12/2026): o nome não repete o texto da opção;
// tocar de novo na opção marcada desmarca e a barra fica toda cinza.
const barraNaLinha = (linha: HTMLElement, sel: HTMLSelectElement) => {
  linha.classList.add("barra-na-linha");
  linha.addEventListener(
    "click",
    (e) => {
      const b = (e.target as Element).closest<HTMLButtonElement>(".compras-barra-opcao");
      if (!b || b.disabled || b.getAttribute("aria-checked") !== "true") return;
      e.stopPropagation();
      sel.selectedIndex = -1;
      sel.dispatchEvent(new Event("change"));
    },
    true,
  );
  return linha;
};
/** O valor total de um item sem nenhum desconto (quantidade × valor unitário, a mesma conta do servidor). */
const totalSemDesconto = (it: ItemDaNota) =>
  calcularDiscriminacao({
    itens: [
      {
        ...itensParaApi([{ ...it, descontoTipo: "", descontoTotalTipo: "" }])[0]!,
        quantidade: numeroParaApi(it.quantidade, 3) ?? 1,
      },
    ],
    descontoGeralTipo: null,
    descontoGeralValor: null,
  }).itens[0]!.valorTotalCentavos;

/** A conta dos itens (a mesma do servidor): a prévia de quem usa a peça parte dela. */
export const calcular = (estado: EstadoDosItens) =>
  calcularDiscriminacao({
    itens: itensParaApi(estado.itens).map((i) => ({ ...i, quantidade: i.quantidade ?? 1 })),
    descontoGeralTipo: estado.descontoTipo || null,
    descontoGeralValor: estado.descontoTipo ? numeroParaApi(estado.descontoValor, casas(estado.descontoTipo)) : null,
  });

type Celula = { total: HTMLElement; ajuste: HTMLElement; unitario: HTMLElement; pintar(): void; linha: HTMLElement };

/* Devolve: desenhar, erroNota, recalculado(p), aberto, definirQuadro(quadro, chave). */
export function criar(ctx: ContextoDosItens): BlocoDosItens {
  const U = ui();
  const { el, entrada, seletor } = U;
  const { estado, P, ICONE, repintar, recalcular, previa, totaisLinha, itensBox, avisoSoma, cadastros, comAtual } = ctx;
  const textos = {
    itens: "Itens da nota",
    totalNota: "Total da nota",
    vazio: "Nenhum item na nota.",
    ...(ctx.textos || {}),
  };
  const desenhar = () => ctx.redesenhar();
  const colunasOcultas = new Set([1]); /* 1 Grupo, 2 Qtd., 3 Desc./Acr., 4 V. uni., 5 V. total; o Grupo nasce oculto */
  let itemAberto: number | null = null; // o item que está aberto na lista
  let itemNovo = false;
  let rascunho: ItemDaNota | null = null;
  let aoRecalcular: ((p: PreviaDosItens) => void) | null = null; // a lista dos itens e o desconto da nota acompanham cada conta
  let gDiscRef: HTMLElement | null = null;
  let discSwRef: HTMLElement | null = null;
  let erroNota = () => "";
  const botaoDoQuadro = (texto: string, desenho: string, acao: () => void, extra = "") => {
    const b = el("button", "btn acao-com-circulo acao-do-quadro " + extra);
    b.type = "button";
    b.append(el("span", null, texto));
    b.insertAdjacentHTML(
      "beforeend",
      '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">' + desenho + "</svg>",
    );
    b.onclick = acao;
    return b;
  };
  const DES = {
    maisMenos: '<path d="M14.5 3.5 9.5 20.5M2.5 7.5h6M5.5 4.5v6M15.5 17h6"/>',
    valorOuPct:
      '<path d="M14.5 3.5 9.5 20.5M6.500 6C6.100 5.300 5.400 4.900 4.500 4.900 3.500 4.900 2.800 5.500 2.800 6.400c0 2 3.700 1 3.700 3.100 0 .9-.7 1.500-1.700 1.500-.9 0-1.600-.4-2-1.100M4.700 3.500v9.300M21.500 12.500l-6 8"/><circle cx="16" cy="13.500" r="1.300"/><circle cx="21" cy="19.500" r="1.300"/>',
    real: '<path d="M21 6h-4a3 3 0 0 0 0 6h1a3 3 0 0 1 0 6h-4M4 18V6h3a3 3 0 0 1 0 6H4M8 12l3 6M17 4v2M17 18v2"/>',
    seta: '<path d="m6 9 6 6 6-6"/>',
  };
  const iconeDaLinha = (linha: Element | null | undefined, desenho: string) => {
    const i = linha && linha.querySelector(":scope > .compras-campo-icone");
    if (i) i.innerHTML = U.svg(desenho);
  };
  const desenharBlocos = () => {
    totaisLinha.length = 0;
    itensBox.replaceChildren();
    itensBox.style.display = estado.discriminar ? "" : "none";
    if (gDiscRef && discSwRef) P.repor(gDiscRef, discSwRef);
    if (!estado.discriminar) {
      repintar();
      return recalcular();
    }
    // Itens da nota (Rodrigo, 14/12/2026): só a lista; "Adicionar item" e tocar numa linha abrem os campos PARA BAIXO, dentro da lista, como o campo de data.
    // Salvar recolhe; Salvar e criar recolhe e abre outro em branco; Cancelar desfaz (o item novo sai, o que já existia volta ao que era).
    if (estado.linhaComErro) {
      itemAberto = estado.linhaComErro - 1;
      itemNovo = false;
      rascunho = null;
    }
    if (itemAberto !== null && !estado.itens[itemAberto]) itemAberto = null;
    const aberto = itemAberto;
    const it = aberto === null ? null : estado.itens[aberto]!;
    const abrirItem = (n: number) => {
      rascunho = { ...estado.itens[n]! };
      itemNovo = false;
      itemAberto = n;
      estado.linhaComErro = null;
      desenhar();
    };
    const novoNaLista = () => {
      estado.itens.push(novoItem());
      itemAberto = estado.itens.length - 1;
      itemNovo = true;
      rascunho = null;
      estado.linhaComErro = null;
      desenhar();
    };
    // O ícone pequeno no canto esquerdo das linhas (Rodrigo, 19/12/2026): a caixinha no cabeçalho (produto), o número 1, 2, 3 em cada item (contador do CSS), o # no total dos itens (quantidade) e o R$ no total da conferência.
    const marca = (desenho: string) => {
      const m = el("span", "lancamento-itens-icone");
      m.setAttribute("aria-hidden", "true");
      m.innerHTML = U.svg(desenho);
      return m;
    };
    const gItens = P.quadro(textos.itens);
    gItens.classList.add("lancamento-itens-quadro");
    colunasOcultas.forEach((n) => gItens.classList.add("coluna-oculta-" + n));
    // Ocultar e mostrar a coluna (Rodrigo, 19/12/2026): só a setinha no cabeçalho; ela aponta para a esquerda enquanto a coluna está à mostra (apertar oculta) e para a direita quando oculta (apertar mostra). O Produto não tem; o Grupo nasce oculto.
    const botaoDaColuna = (n: number) => {
      const b = el("button", "lancamento-itens-expande");
      b.type = "button";
      const nome = ["", "grupo", "quantidade", "desconto ou acréscimo", "valor unitário", "valor total"][n];
      const pintarSeta = () => {
        const oculta = colunasOcultas.has(n);
        b.innerHTML = U.svg(oculta ? '<path d="m9 6 6 6-6 6"/>' : '<path d="m15 6-6 6 6 6"/>');
        b.setAttribute("aria-expanded", String(!oculta));
        b.setAttribute("aria-label", (oculta ? "Mostrar a coluna " : "Ocultar a coluna ") + nome);
        b.title = oculta ? "Mostrar" : "Ocultar";
      };
      pintarSeta();
      b.onclick = (e) => {
        e.stopPropagation();
        if (colunasOcultas.has(n)) colunasOcultas.delete(n);
        else colunasOcultas.add(n);
        gItens.classList.toggle("coluna-oculta-" + n, colunasOcultas.has(n));
        pintarSeta();
      };
      return b;
    };
    const novaLista = (extra = "") => {
      const x = el("div", "lancamento-itens" + extra);
      x.setAttribute("role", "list");
      gItens.append(x);
      return x;
    };
    let lista = novaLista();
    const cab = el("div", "lancamento-itens-linha lancamento-itens-cab");
    ["Produto", "Grupo", "Qtd.", "Desc./Acr.", "V. uni.", "V. total", ""].forEach((t, n) => {
      const c = el("span", null, n >= 1 && n <= 5 ? "" : t);
      if (n >= 1 && n <= 5) c.append(el("span", null, t), botaoDaColuna(n));
      cab.append(c);
    });
    cab.append(marca(U.iconeDoCampo("Produto")));
    lista.append(cab);
    let fecharItem: (como: "salvar" | "criar" | "cancelar") => void = () => {};
    const celulas: Celula[] = estado.itens.map((item, n) => {
      const linha = el(
        "button",
        "lancamento-itens-linha" + (n === aberto ? " atual" : "") + (estado.linhaComErro === n + 1 ? " com-erro" : ""),
      );
      linha.type = "button";
      linha.setAttribute("role", "listitem");
      linha.setAttribute("aria-expanded", String(n === aberto));
      const seta = el("span", "lancamento-itens-seta");
      seta.setAttribute("aria-hidden", "true");
      seta.innerHTML = U.svg(DES.seta);
      const c = [el("span"), el("span"), el("span"), el("span"), el("span"), el("span")] as const;
      linha.append(...c, seta);
      linha.onclick = () => {
        if (n === aberto) return fecharItem("salvar");
        abrirItem(n);
      };
      const pintar = () => {
        c[0].textContent = item.descricao.trim() || (n === aberto && itemNovo ? "Novo item" : "Sem nome");
        c[1].textContent = cadastros.grupos.find(([id]) => id === item.grupoId)?.[1] || "—";
        c[2].textContent = item.quantidade || "1";
        linha.setAttribute(
          "aria-label",
          "Item " +
            (n + 1) +
            ": " +
            c[0].textContent +
            (n === aberto ? " (aberto: tocar recolhe)" : " (tocar abre para editar)"),
        );
      };
      pintar();
      if (aberto === null || n <= aberto) lista.append(linha);
      return { total: c[5], ajuste: c[3], unitario: c[4], pintar, linha };
    });
    estado.itens.forEach(() =>
      totaisLinha.push({
        set value(_v: string) {
          /* a lista é pintada inteira em aoRecalcular */
        },
        get value() {
          return "";
        },
      }),
    );
    if (it && aberto !== null) {
      const ligar = <N extends HTMLInputElement | HTMLSelectElement>(
        no: N,
        campoDoItem: "descricao" | "quantidade" | "valorUnitario" | "grupoId",
      ) => {
        const ao = () => {
          it[campoDoItem] = no.value;
          celulas[aberto]!.pintar();
          sincronizar();
          recalcular();
        };
        no.addEventListener("input", depoisDaMascara(ao));
        no.addEventListener("change", ao);
        return no;
      };
      const texto = (campoDoItem: "descricao" | "quantidade" | "valorUnitario", extra: object = {}) =>
        ligar(entrada("text", it[campoDoItem], extra), campoDoItem);
      // Valor total do produto = quantidade × valor unitário (a mesma conta do servidor, sem desconto). Desconto ou acréscimo: informa-se o valor total
      // do item JÁ com o desconto (ou o acréscimo) e a tela mostra a diferença em R$ e em %. O desconto vira "desconto no total em R$" ao gravar.
      const bruto = () => {
        try {
          return totalSemDesconto(it);
        } catch {
          return 0;
        }
      };
      const totalBruto = P.leitura("Valor total do produto", "");
      const diferenca = P.leitura("Desconto", "");
      const unitarioFinal = P.leitura("Valor unitário com desconto", "");
      const informado = entrada("text", it.totalInformado, { inputMode: "decimal", placeholder: "0,00" });
      const linhaInformado = P.campo("Valor total com desconto (R$)", informado);
      const ajusteSel = seletor(
        [
          ["desconto", "Desconto"],
          ["acrescimo", "Acréscimo"],
        ],
        it.ajuste,
      );
      if (!it.ajuste) ajusteSel.selectedIndex = -1;
      const linhaAjuste = barraNaLinha(
        P.linha("Desconto ou acréscimo", barraSolta(ajusteSel, "Desconto ou acréscimo")),
        ajusteSel,
      );
      const rotulo = (l: Element) => l.querySelector(".compras-rotulo")!;
      const sincronizar = () => {
        const b = bruto();
        const t = centavosDe(it.totalInformado);
        const d = it.ajuste && t !== null ? (it.ajuste === "desconto" ? b - t : t - b) : 0;
        if (it.ajuste === "desconto" && d > 0) {
          it.descontoTipo = "";
          it.descontoValor = "";
          it.descontoTotalTipo = "valor";
          it.descontoTotalValor = texto2(d);
        } else if (it.ajuste !== "desconto" || it.totalInformado.trim() || !it.descontoTotalTipo) {
          it.descontoTipo = "";
          it.descontoValor = "";
          it.descontoTotalTipo = "";
          it.descontoTotalValor = "";
        }
        const nome = it.ajuste === "acrescimo" ? "acréscimo" : "desconto";
        totalBruto.valor.textContent = reais(b);
        rotulo(linhaInformado).textContent = "Valor total com " + nome + " (R$)";
        informado.setAttribute("aria-label", "Valor total com " + nome + " (R$)");
        rotulo(diferenca).textContent = it.ajuste === "acrescimo" ? "Acréscimo" : "Desconto";
        const q = Number(numeroParaApi(it.quantidade, 3) ?? 1) || 1;
        rotulo(unitarioFinal).textContent = "Valor unitário com " + nome;
        unitarioFinal.valor.textContent = it.ajuste && t !== null && d >= 0 ? reais(Math.round(t / q)) : "—";
        diferenca.valor.textContent =
          !it.ajuste || t === null
            ? "—"
            : d < 0
              ? it.ajuste === "desconto"
                ? "O valor com desconto é maior que o total do produto."
                : "O valor com acréscimo é menor que o total do produto."
              : reais(d) + " · " + pct(d, b);
      };
      // Registro antigo com desconto (unitário ou no total): mostra o total já descontado como o valor informado.
      if (it.ajuste === "desconto" && !it.totalInformado) {
        try {
          it.totalInformado = texto2(
            calcularDiscriminacao({
              itens: [{ ...itensParaApi([it])[0]!, quantidade: numeroParaApi(it.quantidade, 3) ?? 1 }],
              descontoGeralTipo: null,
              descontoGeralValor: null,
            }).itens[0]!.valorTotalCentavos,
          );
          informado.value = it.totalInformado;
        } catch {
          /* fica em branco */
        }
      }
      const aoInformar = () => {
        it.totalInformado = informado.value;
        sincronizar();
        recalcular();
      };
      informado.addEventListener("input", depoisDaMascara(aoInformar));
      informado.addEventListener("change", aoInformar);
      ajusteSel.addEventListener("change", () => {
        it.ajuste = ajusteSel.value;
        if (!it.ajuste) it.totalInformado = "";
        sincronizar();
        desenhar();
      });
      const produto = texto("descricao", { maxLength: 200 });
      fecharItem = (como) => {
        if (como === "cancelar") {
          if (itemNovo) estado.itens.splice(aberto, 1);
          else if (rascunho) estado.itens[aberto] = rascunho;
        } else if (!it.descricao.trim()) {
          produto.setAttribute("aria-invalid", "true");
          produto.focus();
          return;
        }
        itemAberto = null;
        itemNovo = false;
        rascunho = null;
        estado.linhaComErro = null;
        if (como === "criar") return novoNaLista();
        desenhar();
      };
      // Clicar fora (Rodrigo, 19/12/2026): o item aberto que não tem nada para lançar (novo e em branco, ou igual ao que era) se recolhe sozinho; com algo digitado ou mudado fica aberto, para não perder nem gravar pela metade.
      const intacto = () =>
        itemNovo
          ? !it.descricao.trim() &&
            !it.valorUnitario.trim() &&
            !it.totalInformado.trim() &&
            !it.ajuste &&
            !it.grupoId &&
            (it.quantidade || "1") === "1"
          : Boolean(rascunho) && JSON.stringify(it) === JSON.stringify(rascunho);
      const foraDoItem = (e: PointerEvent) => {
        if (itemAberto !== aberto || !gItens.isConnected) {
          document.removeEventListener("pointerdown", foraDoItem, true);
          return;
        }
        const alvo = e.target;
        if (
          !(alvo instanceof Element) ||
          !alvo.isConnected ||
          gItens.contains(alvo) ||
          alvo.closest(".compras-folha, [aria-modal=true], .compras-aviso")
        )
          return;
        if (intacto()) fecharItem("cancelar");
      };
      document.addEventListener("pointerdown", foraDoItem, true);
      // Linha de cima do item aberto: qual item é e, na ponta, o redondo de excluir (o único caminho para excluir um item).
      const topo = P.leitura(
        itemNovo
          ? "Novo item"
          : "Item " +
              (aberto + 1) +
              " de " +
              estado.itens.length +
              (estado.linhaComErro === aberto + 1 ? " · provável erro" : ""),
        "",
      );
      topo.classList.add("lancamento-item-topo");
      const excluir = el("button", "shortcut-circle compras-redondo perigo lancamento-item-excluir");
      excluir.type = "button";
      excluir.title = "Excluir item";
      excluir.setAttribute("aria-label", "Excluir item");
      excluir.innerHTML = U.svg(ICONE.lixeira);
      excluir.onclick = () => {
        estado.itens.splice(aberto, 1);
        itemAberto = null;
        itemNovo = false;
        rascunho = null;
        estado.linhaComErro = null;
        desenhar();
      };
      topo.append(excluir);
      const acoesItem = el("div", "compras-campo lancamento-item-acoes");
      const caixa = el("div", "lancamento-anexar-botoes botoes-iguais");
      acoesItem.append(caixa);
      caixa.append(
        botaoDoQuadro("Salvar e criar", '<path d="M12 5v14M5 12h14"/>', () => fecharItem("criar"), "ordem-1"),
        botaoDoQuadro("Salvar", '<path d="m5 12 4 4L19 6"/>', () => fecharItem("salvar"), "ordem-2"),
        botaoDoQuadro("Cancelar", '<path d="m6 6 12 12M18 6 6 18"/>', () => fecharItem("cancelar"), "ordem-3"),
      );
      const linhasDoItem = [
        topo,
        P.campo("Produto *", produto),
        P.campo("Grupo", ligar(seletor(comAtual(cadastros.grupos, it.grupoId), it.grupoId, "Sem grupo"), "grupoId")),
        P.campo("Quantidade", texto("quantidade", { inputMode: "decimal" })),
        P.campo("Valor unitário (R$)", texto("valorUnitario", { inputMode: "decimal", placeholder: "0,00" })),
        totalBruto,
        linhaAjuste,
        ...(it.ajuste ? [linhaInformado, diferenca, unitarioFinal] : []),
        acoesItem,
      ];
      linhasDoItem.forEach((x) => x.classList.add("lancamento-item-aberto"));
      gItens.append(...linhasDoItem);
      U.iconarLinhas(gItens);
      iconeDaLinha(linhaAjuste, DES.maisMenos);
      iconeDaLinha(linhaInformado, DES.real);
      iconeDaLinha(diferenca, DES.valorOuPct);
      iconeDaLinha(unitarioFinal, DES.real);
      iconeDaLinha(totalBruto, DES.real);
      gItens.querySelectorAll(":scope > .compras-campo").forEach((l) => {
        const r = l.querySelector(".compras-rotulo");
        if (r && /^Valor unitário/.test(r.textContent || "")) iconeDaLinha(l, DES.real);
      });
      sincronizar();
      // As linhas depois do item aberto continuam numa segunda lista, embaixo dos campos.
      lista = novaLista(" continua");
      celulas.slice(aberto + 1).forEach((x) => lista.append(x.linha));
    }
    if (!estado.itens.length) {
      const vazio = el("div", "lancamento-itens-linha lancamento-itens-vazio");
      vazio.append(el("span", null, textos.vazio));
      lista.append(vazio);
    }
    const pe = (nome: string, desenho: string) => {
      const li = el("div", "lancamento-itens-linha lancamento-itens-pe");
      const v = el("span");
      li.append(el("span", null, nome), el("span"), el("span"), el("span"), el("span"), v, el("span"), marca(desenho));
      lista.append(li);
      return v;
    };
    const peItens = pe("Total dos itens", U.iconeDoCampo("Quantidade"));
    const peNota = pe(textos.totalNota, DES.real);
    if (aberto === null) {
      const add = el("div", "compras-campo lancamento-item-acoes");
      const cx = el("div", "lancamento-anexar-botoes");
      cx.append(botaoDoQuadro("Adicionar item", '<path d="M12 5v14M5 12h14"/>', novoNaLista));
      add.append(cx);
      gItens.append(add);
    }
    // Desconto ou acréscimo da NOTA (Rodrigo, 14/12/2026): escolhe-se desconto ou acréscimo, o valor total dele e se vale para todos os itens ou
    // só para os escolhidos. Regra de três: valor ÷ soma dos itens escolhidos = a mesma porcentagem em cada um deles. O servidor hoje só guarda
    // o desconto em todos os itens (desconto geral em R$); acréscimo e "só alguns itens" são de tela e seguram o salvar (aguardam decisão).
    const notaSel = seletor(
      [
        ["desconto", "Desconto"],
        ["acrescimo", "Acréscimo"],
      ],
      estado.notaAjuste,
    );
    if (!estado.notaAjuste) notaSel.selectedIndex = -1;
    const ondeSel = seletor(
      [
        ["todos", "Todos os itens"],
        ["alguns", "Selecionar itens"],
      ],
      estado.notaTodos,
    );
    if (!estado.notaTodos) ondeSel.selectedIndex = -1;
    const nomeNota = estado.notaAjuste === "acrescimo" ? "acréscimo" : "desconto";
    // Informa-se o VALOR TOTAL DA NOTA já com o desconto (ou o acréscimo) (Rodrigo, 14/12/2026); a tela acha a diferença para a soma dos itens e a mostra em R$ e em %.
    const somaDosItens = (p: PreviaDosItens) =>
      p.linhas.reduce((a, t, n) => {
        const i2 = estado.itens[n];
        const inf = i2 && i2.ajuste === "acrescimo" ? centavosDe(i2.totalInformado) : null;
        return a + (inf === null ? t || 0 : inf);
      }, 0);
    const ajusteDaNota = (p: PreviaDosItens) => {
      const s = somaDosItens(p);
      const tot = centavosDe(estado.notaValor);
      if (!estado.notaAjuste || tot === null) return { v: 0, soma: s, erro: "" };
      const v = estado.notaAjuste === "desconto" ? s - tot : tot - s;
      return {
        v: Math.max(0, v),
        soma: s,
        erro:
          v < 0
            ? estado.notaAjuste === "desconto"
              ? "O valor com desconto é maior que a soma dos itens."
              : "O valor com acréscimo é menor que a soma dos itens."
            : "",
      };
    };
    if (estado.notaAjuste === "desconto" && !estado.notaValor && estado.descontoTipo) {
      try {
        const p0 = previa();
        estado.notaValor = texto2(Math.max(0, somaDosItens(p0) - p0.desconto));
      } catch {
        /* em branco */
      }
    }
    const notaValor = entrada("text", estado.notaValor, { inputMode: "decimal", placeholder: "0,00" });
    const notaPct = P.leitura("Porcentagem em cada item", "—");
    const notaDif = P.leitura(estado.notaAjuste === "acrescimo" ? "Acréscimo" : "Desconto", "—");
    const escolha = el("div", "lancamento-itens lancamento-itens-escolha");
    const marcas = estado.itens.map((item, n) => {
      const b = el("button", "lancamento-itens-linha");
      b.type = "button";
      b.setAttribute("role", "checkbox");
      const c = [
        el("span", "lancamento-itens-marca"),
        el("span", null, item.descricao.trim() || "Sem nome"),
        el("span"),
        el("span"),
        el("span"),
      ] as const;
      b.append(...c);
      b.hidden = !item.descricao.trim() && !centavosDe(item.valorUnitario); /* só os itens de verdade */
      const pintar = () => {
        b.setAttribute("aria-checked", String(estado.notaItens.has(n)));
      };
      b.onclick = () => {
        if (estado.notaItens.has(n)) estado.notaItens.delete(n);
        else estado.notaItens.add(n);
        pintar();
        recalcular();
      };
      pintar();
      escolha.append(b);
      return { total: c[4] };
    });
    erroNota = () => {
      if (!estado.notaAjuste || !estado.notaValor.trim()) return "";
      if (centavosDe(estado.notaValor) === null)
        return "Valor total da nota com " + nomeNota + " inválido. Use 1.234,56.";
      {
        let a: ReturnType<typeof ajusteDaNota> | null = null;
        try {
          a = ajusteDaNota(previa());
        } catch {
          a = null;
        }
        if (a && a.erro) return a.erro;
      }
      if (!estado.notaTodos) return "Diga se o " + nomeNota + " da nota vale para todos os itens ou só para alguns.";
      if (estado.notaAjuste === "acrescimo")
        return "O acréscimo da nota ainda não é gravado pelo servidor (aguarda decisão). Tire o acréscimo para salvar.";
      if (estado.notaTodos === "alguns")
        return 'O desconto só em alguns itens ainda não é gravado pelo servidor (aguarda decisão). Use "Todos os itens" para salvar.';
      return "";
    };
    const aplicarNota = () => {
      let v = 0;
      try {
        v = ajusteDaNota(previa()).v;
      } catch {
        v = 0;
      }
      const grava = estado.notaAjuste === "desconto" && estado.notaTodos === "todos" && v;
      estado.descontoTipo = grava ? "valor" : "";
      estado.descontoValor = grava ? texto2(v) : "";
    };
    aoRecalcular = (p) => {
      const daNota = ajusteDaNota(p);
      const v = daNota.v;
      const sinal = estado.notaAjuste === "acrescimo" ? 1 : -1;
      notaDif.valor.textContent = daNota.erro || (v ? reais(v) + " · " + pct(v, daNota.soma) : "—");
      // Cada linha da lista: o desconto ou acréscimo do item (o dele + a parte dele no da nota, pela regra de três), o V. uni. já com isso (o custo real) e o V. total.
      const comItem = p.linhas.map((t, n) => {
        const it2 = estado.itens[n]!;
        const inf = it2.ajuste === "acrescimo" ? centavosDe(it2.totalInformado) : null;
        return inf === null ? t || 0 : inf;
      });
      const dentro = (n: number) =>
        estado.notaTodos === "todos" || (estado.notaTodos === "alguns" && estado.notaItens.has(n));
      const baseNota = comItem.reduce((a, b, n) => a + (dentro(n) ? b : 0), 0);
      let soma = 0;
      comItem.forEach((t, n) => {
        const it2 = estado.itens[n]!;
        let bruto2 = 0;
        try {
          bruto2 = totalSemDesconto(it2);
        } catch {
          bruto2 = t;
        }
        const parte = v && baseNota && dentro(n) ? Math.round((v * t) / baseNota) * sinal : 0;
        const final = Math.max(0, t + parte);
        const dif = final - bruto2;
        const q = Number(numeroParaApi(it2.quantidade, 3) ?? 1) || 1;
        celulas[n]!.ajuste.textContent = dif ? (dif > 0 ? "+ " : "− ") + reais(Math.abs(dif)) : "—";
        celulas[n]!.unitario.textContent = reais(Math.round(final / q));
        celulas[n]!.total.textContent = reais(final);
        soma += t;
      });
      peItens.textContent = reais(soma);
      peNota.textContent = reais(Math.max(0, soma + sinal * v));
      marcas.forEach((m, n) => {
        m.total.textContent = reais(p.linhas[n] || 0);
      });
      const base =
        estado.notaTodos === "alguns" ? p.linhas.reduce((a, b, n) => a + (estado.notaItens.has(n) ? b : 0), 0) : soma;
      notaPct.valor.textContent = v && base ? pct(v, base) + " de " + nomeNota : "—";
    };
    const aoValorDaNota = () => {
      estado.notaValor = notaValor.value;
      aplicarNota();
      recalcular();
    };
    notaValor.addEventListener("input", depoisDaMascara(aoValorDaNota));
    notaValor.addEventListener("change", aoValorDaNota);
    notaSel.addEventListener("change", () => {
      estado.notaAjuste = notaSel.value;
      if (!estado.notaAjuste) {
        estado.notaValor = "";
        estado.notaTodos = "";
        estado.notaItens.clear();
      }
      aplicarNota();
      desenhar();
    });
    ondeSel.addEventListener("change", () => {
      estado.notaTodos = ondeSel.value;
      aplicarNota();
      desenhar();
    });
    aplicarNota();
    const gNota = P.quadro(
      "Desconto ou acréscimo da nota",
      barraNaLinha(P.linha("Desconto ou acréscimo", barraSolta(notaSel, "Desconto ou acréscimo da nota")), notaSel),
      ...(estado.notaAjuste
        ? [
            P.campo("Valor total da nota com " + nomeNota + " (R$)", notaValor),
            notaDif,
            barraNaLinha(P.linha("Aplicar em", barraSolta(ondeSel, "Aplicar em")), ondeSel),
            notaPct,
          ]
        : []),
    );
    if (estado.notaAjuste && estado.notaTodos === "alguns") gNota.append(escolha);
    itensBox.append(gItens, gNota, avisoSoma);
    U.iconarLinhas(itensBox);
    iconeDaLinha(gNota.querySelector(":scope > .barra-na-linha"), DES.maisMenos);
    iconeDaLinha(notaValor.closest(".compras-campo"), DES.real);
    iconeDaLinha(notaDif, DES.valorOuPct);
    repintar();
    recalcular();
  };
  return {
    desenhar: desenharBlocos,
    erroNota: () => erroNota(),
    recalculado: (p) => {
      if (aoRecalcular) aoRecalcular(p);
    },
    aberto: () => itemAberto,
    definirQuadro: (g, sw) => {
      gDiscRef = g;
      discSwRef = sw;
    },
  };
}
