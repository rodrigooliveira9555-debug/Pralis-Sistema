// Campos do formulário: linha, entrada, select, barra, chips e percentual. Era parte de dist/compras/ui.js; migração para TypeScript, 23/12/2026, mesmo código.
import { botao, el } from "./basico.ts";
import { notaNaLinha, novoIconeDoCampo } from "./icones-do-campo.ts";
import { BANDEIRAS_UF, NOMES_UF, seloDaOpcao } from "./selos.ts";
import { type BarraDeslizante, type DesenhoDaOpcao, barraDeslizante, encaixeDaBarra, opcaoDaBarra } from "./barras.ts";

export type OpcaoDoSelect = string | readonly [valor: string, nome: string];
export function campo(rotulo: string, no: HTMLElement, dica?: string) {
  const l = el("label", "compras-campo");
  l.append(novoIconeDoCampo(rotulo), el("span", "compras-rotulo", rotulo));
  no.setAttribute("aria-label", rotulo);
  l.append(no);
  if (dica) notaNaLinha(l, el("small", "profiles-note", dica));
  return l;
}
export function entrada(tipo = "text", valor: string | number | null | undefined = "", extra: object = {}) {
  const i = el("input");
  i.type = tipo;
  if (valor !== null && valor !== undefined) i.value = String(valor);
  Object.assign(i, extra);
  return i;
}
/**
 * Barra de escolha (Rodrigo, 13/12/2026): pílula cinza de 30, de ponta a ponta, com as opções lado a lado; a marca na cor da origem anda até a
 * opção tocada. Fica por cima de um <select> (fora da tela) que continua guardando o valor e avisando a troca ("change"), então quem lê o
 * select não muda. curtos: { valor: 'texto na barra' } quando o nome da opção é longo demais (o nome inteiro vai para o leitor de tela).
 */
export function barraDeEscolha(
  sel: HTMLSelectElement,
  curtos: Record<string, string> = {},
  desenhos: Record<string, DesenhoDaOpcao | undefined> = {},
) {
  // desenhos: { valor: path } da própria barra, quando o valor sozinho não diz o ícone (o 'outros' do Lançar)
  const barra = el("div", "compras-barra-escolha");
  barra.setAttribute("role", "radiogroup");
  const marca = el("span", "compras-barra-marca");
  marca.setAttribute("aria-hidden", "true");
  const validas = () => [...sel.options].filter((o) => o.value !== "");
  const botoes = validas().map((o) => {
    const b = opcaoDaBarra(o.value, curtos[o.value] || o.textContent || "", desenhos[o.value]);
    b.setAttribute("role", "radio");
    if (curtos[o.value]) b.setAttribute("aria-label", o.textContent || "");
    b.onclick = () => {
      if (sel.value !== o.value) {
        sel.value = o.value;
        sel.dispatchEvent(new Event("change"));
      }
      pintar();
    };
    return b;
  });
  barra.append(marca, ...botoes);
  let roleta: BarraDeslizante | null = null;
  let encaixando = false;
  let daRoleta = false; // daRoleta: a troca veio da própria roleta (ela mesma encaixa; não a puxa de volta)
  const encaixar = () => {
    if (encaixando) return;
    encaixando = true;
    const modo = encaixeDaBarra(barra, botoes);
    encaixando = false;
    if (!modo) return;
    if (modo !== "rolando" && roleta) roleta.posta = false; // ao voltar a ser roleta, centra de novo
    if (modo === "rolando") {
      if (!roleta) {
        roleta = barraDeslizante(
          validas().map((o) => [o.value, curtos[o.value] || o.textContent || "", desenhos[o.value]]),
          barra.getAttribute("aria-label") || "",
          sel.value,
          (v) => {
            if (sel.value !== v) {
              daRoleta = true;
              sel.value = v;
              sel.dispatchEvent(new Event("change"));
              daRoleta = false;
            }
          },
          88,
        );
        barra.append(roleta.barra);
      }
      const item = barra.style.getPropertyValue("--opcao-padrao");
      /* só ao entrar na roleta ou quando a largura do nome muda: medir de novo no meio da rolagem puxava a roleta de volta (Rodrigo, 21/12/2026) */
      if (roleta.barra.style.getPropertyValue("--item") !== item || !roleta.posta) {
        const r = roleta;
        r.posta = true;
        r.barra.style.setProperty("--item", item);
        r.definir(sel.value);
        requestAnimationFrame(() => r.levar(false));
      }
    }
    pintar();
  };
  function pintar() {
    if (roleta) roleta.definir(sel.value);
    botoes.forEach((b) => b.setAttribute("aria-checked", String(b.dataset["valor"] === sel.value)));
    const b = botoes.find((x) => x.dataset["valor"] === sel.value);
    marca.hidden = !b;
    if (b) {
      barra.style.setProperty("--marca-y", b.offsetTop + "px");
      barra.style.setProperty("--marca-x", b.offsetLeft + "px");
      barra.style.setProperty("--marca-w", b.offsetWidth + "px");
    }
  }
  // só a troca de fora leva ao meio: durante a rolagem isso brigava com o dedo e a roleta balançava (Rodrigo, 21/12/2026)
  sel.addEventListener("change", () => {
    pintar();
    if (roleta && !daRoleta && barra.classList.contains("rolando")) roleta.levar(true);
  });
  if (window.ResizeObserver) new ResizeObserver(encaixar).observe(barra);
  pintar();
  return barra;
}
/** Linha do cadastro com a barra de escolha: ícone e nome em cima, a barra de ponta a ponta embaixo. */
export function campoEmBarra(
  rotulo: string,
  sel: HTMLSelectElement,
  curtos?: Record<string, string>,
  desenhos?: Record<string, DesenhoDaOpcao | undefined>,
) {
  const l = el("div", "compras-campo compras-campo-barra");
  const barra = barraDeEscolha(sel, curtos, desenhos);
  barra.setAttribute("aria-label", rotulo);
  l.append(novoIconeDoCampo(rotulo), el("span", "compras-rotulo", rotulo), barra);
  return l;
}
export function seletor(opcoes: readonly OpcaoDoSelect[], valor: string | number | null = "", vazioTexto?: string) {
  const s = el("select");
  if (vazioTexto !== undefined) s.add(new Option(vazioTexto, ""));
  // Lista de estados (Rodrigo, 10/12/2026): a sigla, tracinho e o nome por extenso ("SP - São Paulo"); o valor gravado continua só a sigla.
  const deUf = opcoes.length > 0 && opcoes.every((o) => BANDEIRAS_UF[typeof o !== "string" ? o[0] : o]);
  const comSelo = opcoes.length > 0 && opcoes.every((o) => seloDaOpcao(typeof o !== "string" ? o[0] : o));
  opcoes.forEach((o) =>
    s.add(
      typeof o !== "string" ? new Option(o[1], o[0]) : new Option(deUf && NOMES_UF[o] ? o + " - " + NOMES_UF[o] : o, o),
    ),
  );
  s.value = valor == null ? "" : String(valor);
  if (comSelo) seloNaSelecao(s);
  return s;
}
/** O escolhido aparece com o selo (a bandeira da UF) antes do nome, como nas outras escolhas; acompanha a troca pela lista e a feita por código (CEP, CNPJ). */
function seloNaSelecao(s: HTMLSelectElement) {
  const selo = el("span", "compras-hier-icone compras-selecao-selo");
  selo.setAttribute("aria-hidden", "true");
  const nativo = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!;
  const pintar = () => {
    const x = seloDaOpcao(nativo.get!.call(s));
    selo.innerHTML = x ? x.html : "";
    selo.hidden = !x;
    if (x && s.parentElement && selo.nextSibling !== s) s.before(selo);
  };
  Object.defineProperty(s, "value", {
    configurable: true,
    get: () => nativo.get!.call(s),
    set: (v) => {
      nativo.set!.call(s, v);
      pintar();
    },
  });
  s.addEventListener("change", pintar);
  queueMicrotask(pintar); // depois de a linha montar o campo
}
/** Chips de escolha única (ex.: atalhos de prazo e margem). */
/**
 * Escolha curta (poucas opções) em botões ovais no lugar da lista que abre para cima e para baixo (Rodrigo, 28/11/2026).
 * O <select> continua no lugar, escondido, guardando o valor: quem já lê select.value e escuta "change" não muda.
 */
export function chipsDoSelect(select: HTMLSelectElement & { cicluzChips?: ReturnType<typeof chips> }) {
  const opcoes = [...select.options].map((o) => [o.value, o.textContent] as const);
  const box = chips(opcoes, select.value, (v) => {
    select.value = v;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  box.classList.add("chips-do-select");
  // Quem muda o valor por código (ao abrir outro cadastro) chama select.cicluzChips.atualizar(select.value).
  select.cicluzChips = box;
  select.hidden = true;
  select.after(box);
  return box;
}
export function chips(opcoes: readonly (readonly [string, string])[], valor: string, aoMudar: (valor: string) => void) {
  const box = el("div", "compras-chips");
  box.setAttribute("role", "group");
  const render = (atual: string) => {
    box.replaceChildren(
      ...opcoes.map(([v, t]) => {
        const b = botao(
          t,
          () => {
            render(v);
            aoMudar(v);
          },
          "compras-chip" + (String(v) === String(atual) ? " ativo" : ""),
        );
        b.setAttribute("aria-pressed", String(String(v) === String(atual)));
        return b;
      }),
    );
  };
  render(valor);
  return Object.assign(box, { atualizar: render });
}
export function busca(placeholder: string, aoBuscar: (texto: string) => void) {
  const i = entrada("search", "", { placeholder });
  i.setAttribute("aria-label", placeholder);
  i.className = "compras-busca";
  i.oninput = () => aoBuscar(i.value);
  return i;
}
/**
 * Campo de percentual que mostra o "%" enquanto a pessoa digita (18/11/2026, Rodrigo): só números e uma vírgula, com o símbolo
 * sempre no fim e o cursor antes dele.
 */
export function mascaraPercentual(input: HTMLInputElement) {
  const pintar = () => {
    const limpo = String(input.value)
      .replace(/[^\d,]/g, "")
      .replace(/,(?=.*,)/g, "");
    input.value = limpo ? limpo + "%" : "";
    if (limpo && document.activeElement === input) {
      try {
        input.setSelectionRange(limpo.length, limpo.length);
      } catch {
        /* campo sem seleção */
      }
    }
  };
  input.addEventListener("input", pintar);
  pintar();
  return input;
}
/** Caixa de marcar com rótulo (e dica opcional). O input fica em .input. */
export function interruptor(rotulo: string, marcado?: boolean, dica?: string) {
  const l = el("label", "compras-interruptor");
  const c = entrada("checkbox");
  c.checked = Boolean(marcado);
  l.append(c, el("span", null, rotulo));
  if (dica) l.append(el("small", "profiles-note", dica));
  return Object.assign(l, { input: c });
}
