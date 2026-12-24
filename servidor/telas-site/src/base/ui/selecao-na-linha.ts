// A lista do sistema no lugar da lista do navegador, em todo select de formulário. Era parte de dist/compras/ui.js; migração para TypeScript, 23/12/2026, mesmo código.
import { dobrar, el } from "./basico.ts";
import { barraDeBaixoDaLista, barraDeLista, itemDeEscolha } from "./escolha.ts";
import { PAUSA_DO_CHECK, cabecalhoFolha, emFolha, engolirToque, iconeDaLinha, tituloDaLinha } from "./folha.ts";
import { seloDaOpcao } from "./selos.ts";

export function instalarSelecaoNaLinha() {
  const ESCOPO =
    ".compras-dialog, .transferencia-tela, .ds-corpo, .form-fields[data-quadro], .compras-enviar-folha, .compras-enviar-painel"; // Enviar (folhas do piloto e painel flutuante): a mesma lista, nunca a do navegador (Rodrigo, 11/12/2026)
  const pode = (sel: EventTarget | null): sel is HTMLSelectElement =>
    sel instanceof HTMLSelectElement &&
    !sel.disabled &&
    !sel.multiple &&
    !(sel.size > 1) &&
    !sel.hasAttribute("data-nativo") &&
    Boolean(sel.closest(ESCOPO));
  // A opção vazia que só diz "Selecione" / "UF" não vira item da lista (como no grupo de produtos); a vazia com nome próprio ("Não conferir") vira.
  const soConvite = (o: HTMLOptionElement) =>
    !o.value && (/^\s*(selecione|escolha)/i.test(o.text) || /^\s*(uf|—|-)?\s*$/i.test(o.text));
  let aberta: { sel: HTMLSelectElement; controle: HTMLElement; linha: HTMLElement } | null = null;
  function fechar(focar: boolean) {
    if (!aberta) return;
    const { sel, controle, linha } = aberta;
    aberta = null;
    controle.remove();
    linha.classList.remove("aberto");
    document.removeEventListener("pointerdown", fora, true);
    if (focar) sel.focus();
  }
  function fora(e: Event) {
    if (aberta && !aberta.linha.contains(e.target as Node)) fechar(false);
  }
  function abrirPara(sel: HTMLSelectElement) {
    if (aberta && aberta.sel === sel) {
      fechar(true);
      return;
    }
    fechar(false);
    const linha = sel.closest<HTMLElement>(".compras-campo, label") || sel.parentElement!;
    const rotulo = sel.getAttribute("aria-label") || "Opções";
    const controle = el("span", "compras-escolha-controle compras-selecao-controle");
    const lista = el("div", "compras-hier transferencia-contas compras-escolha-lista");
    lista.setAttribute("role", "radiogroup");
    lista.setAttribute("aria-label", rotulo);
    const caixaItens = el("div", "compras-escolha-itens");
    let termo = "";
    // Na folha (piloto do cadastro de cliente, Rodrigo 10/12/2026): o escolhido aparece marcado, na cor do cabeçalho, por um instante e só então a folha fecha.
    let fechando = false;
    const escolher = (o: HTMLOptionElement) => {
      if (fechando) return;
      sel.value = o.value;
      sel.dispatchEvent(new Event("input", { bubbles: true }));
      sel.dispatchEvent(new Event("change", { bubbles: true }));
      if (controle.classList.contains("compras-folha")) {
        fechando = true;
        desenhar();
        setTimeout(() => {
          if (aberta && aberta.sel === sel) fechar(true);
        }, PAUSA_DO_CHECK);
      } else fechar(true);
    };
    function desenhar() {
      const opcoes = [...sel.options].filter(
        (o) => !o.hidden && !soConvite(o) && (!termo || dobrar(o.text).includes(termo)),
      );
      caixaItens.replaceChildren(
        ...opcoes.map((o) => {
          const b = itemDeEscolha({
            nome: o.text || "—",
            ...(seloDaOpcao(o.value) || {}),
            marcado: o.value === sel.value,
            aoEscolher: () => escolher(o),
          });
          b.disabled = o.disabled;
          return b;
        }),
      );
      if (!opcoes.length)
        caixaItens.append(el("p", "profiles-note compras-hier-vazio", termo ? "Nada encontrado." : "Nada cadastrado."));
    }
    const barra = barraDeLista({
      rotuloBusca: "Buscar",
      aoBuscar: (tx) => {
        termo = tx;
        desenhar();
      },
      lista,
      temNiveis: false,
    });
    lista.append(barra, caixaItens);
    if (emFolha(linha)) {
      const caixa = el("div", "compras-folha-caixa");
      caixa.setAttribute("role", "dialog");
      caixa.setAttribute("aria-label", tituloDaLinha(sel, rotulo));
      const pe = barraDeBaixoDaLista(barra);
      caixa.append(
        cabecalhoFolha(tituloDaLinha(sel, rotulo), {
          aoFechar: () => fechar(true),
          aoConfirmar: () => fechar(true),
          icone: iconeDaLinha(sel),
          rodape: pe,
        }),
        lista,
        pe,
      );
      controle.classList.add("compras-folha");
      controle.append(caixa);
      controle.addEventListener("pointerdown", (e) => {
        if (e.target === controle) {
          e.preventDefault();
          e.stopPropagation();
          fechar(false);
          engolirToque();
        }
      }); // o fundo escuro só fecha
    } else controle.append(lista);
    lista.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        fechar(true);
      }
    });
    desenhar();
    linha.append(controle);
    linha.classList.add("aberto");
    aberta = { sel, controle, linha };
    const m = lista.querySelector<HTMLElement>("[aria-checked=true]");
    if (m) lista.scrollTop = Math.max(0, m.offsetTop - lista.clientHeight / 2);
    document.addEventListener("pointerdown", fora, true);
  }
  // Um toque abre (Rodrigo, 15/12/2026): no select ou em qualquer outro ponto da linha dele (o nome, o ícone, o vazio), fora de outro controle.
  const selDaLinha = (alvo: Element) => {
    if (!alvo.closest || alvo.closest("input, textarea, button, a, .compras-folha, .compras-escolha-painel"))
      return null;
    const l = alvo.closest(".compras-fieldset > .compras-campo");
    return l && l.querySelector(":scope > select");
  };
  document.addEventListener(
    "mousedown",
    (e) => {
      const alvo = e.target as Element;
      const sel = (alvo.closest && alvo.closest("select")) || selDaLinha(alvo);
      if (e.button === 0 && pode(sel)) {
        e.preventDefault();
        abrirPara(sel);
      }
    },
    true,
  );
  document.addEventListener(
    "keydown",
    (e) => {
      const sel = e.target;
      if (aberta && aberta.sel === sel && e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        fechar(true);
        return;
      }
      if (pode(sel) && (e.key === "Enter" || e.key === " " || (e.key === "ArrowDown" && e.altKey))) {
        e.preventDefault();
        abrirPara(sel);
      }
    },
    true,
  );
}
instalarSelecaoNaLinha();
