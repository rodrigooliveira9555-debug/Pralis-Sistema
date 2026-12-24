// A folha que sobe de baixo e o painel flutuante. Era parte de dist/compras/ui.js; migração para TypeScript, 23/12/2026, mesmo código.
import { type AoFazer, el, svg } from "./basico.ts";

/**
 * SELEÇÃO NA LINHA (Rodrigo, 28/11/2026 — supera a SELEÇÃO EM PAINEL de 26/11/2026, a lista flutuante na borda do quadro): nos formulários, tocar num
 * campo de seleção (<select>) abre a lista PARA BAIXO, dentro da própria linha, no padrão do grupo de produtos (U.escolhaNaLinha): a barra com a busca e o
 * botão redondo de expandir / recolher, e as opções com a marca redonda. Tocar numa opção escolhe e recolhe; tocar fora, de novo no campo ou Esc recolhe.
 * O <select> continua guardando o valor (quem lê select.value e escuta "change" não muda). Instalado uma vez, por delegação de eventos. Lista de UF
 * ganha a bandeirinha de cada estado no selo. Fora de formulário (busca, filtros da barra) e com data-nativo no select, continua a lista do navegador.
 */
/**
 * Painel que sobe de baixo (Rodrigo, 10/12/2026; PILOTO só no cadastro de cliente, .padrao-cadastro): a escolha (lista, dia e mês)
 * abre num bloco à parte, na largura inteira da tela, que sai de baixo e sobe só a altura que precisa. No cabeçalho, Fechar à esquerda e
 * o check à direita, as duas bolinhas cinza que ficam na cor do cabeçalho ao passar o mouse. Fora do piloto, nada muda.
 */
const ESCOPO_FOLHA = ".padrao-cadastro";
// Subida da folha sem tremer (Rodrigo, 11/12/2026): a animação nasce parada (CSS) e só é solta dois quadros depois, quando o desenho da lista
// já terminou; ao acabar, a marca sai, para a próxima abertura esperar de novo. Vale para toda folha, num lugar só.
// MENU SECUNDÁRIO (Rodrigo, 11/12/2026): a folha que expande para preencher tem só 3 alturas — metade, 2/3 ou 3/4 da tela (nunca a tela inteira).
// Fica a menor em que o conteúdo cabe; o que passar de 3/4 rola por dentro. Aberta, ela não encolhe: trocar o modo (grade x roleta) mantém a
// altura ou sobe para a próxima, sem ficar se mexendo para cada tamanho de conteúdo.
const ALTURAS_DA_FOLHA: [nome: string, parte: number][] = [
  ["metade", 1 / 2],
  ["dois-tercos", 2 / 3],
  ["tres-quartos", 3 / 4],
];
export function alturaDaFolha(caixa: HTMLElement | null, doZero = false) {
  if (!caixa) return;
  const antes = doZero ? -1 : ALTURAS_DA_FOLHA.findIndex(([nome]) => nome === caixa.dataset["altura"]);
  caixa.style.height = "auto";
  caixa.style.minHeight = "0";
  caixa.style.maxHeight = "none"; // só para medir o tamanho natural
  const precisa = caixa.scrollHeight;
  caixa.style.height = "";
  caixa.style.minHeight = "";
  caixa.style.maxHeight = "";
  const tela = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
  let i = ALTURAS_DA_FOLHA.findIndex(([, parte]) => parte * tela >= precisa);
  // Folha que precisa mostrar tudo (Mês e Ano da data, Rodrigo, 19/12/2026): passa de 3/4 e sobe até caber, nunca acima de 60 do alto da tela.
  if (i < 0 && caixa.dataset["ateCaber"]) {
    caixa.dataset["altura"] = "conteudo";
    return;
  }
  if (i < 0 && caixa.dataset["maisAlta"]) {
    caixa.dataset["altura"] = "quatro-quintos";
    return;
  } // folha que pode passar de 3/4 (Repetir, 19/12/2026)
  if (i < 0) i = ALTURAS_DA_FOLHA.length - 1;
  caixa.dataset["altura"] = ALTURAS_DA_FOLHA[Math.max(i, antes)]![0];
}
document.addEventListener("animationstart", (e) => {
  const caixa = e.target as HTMLElement;
  if (e.animationName !== "compras-folha-sobe" || caixa.dataset["solta"]) return;
  alturaDaFolha(caixa, true);
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      caixa.dataset["solta"] = "1";
    }),
  );
});
document.addEventListener("animationend", (e) => {
  if (e.animationName === "compras-folha-sobe") delete (e.target as HTMLElement).dataset["solta"];
});
/**
 * Cursor numa folha que está subindo (Rodrigo, 13/12/2026: "abre tremendo"). Pôr o foco no meio da subida faz o navegador (sobretudo o Safari
 * do iPad e do iPhone) rolar a tela para mostrar o campo, e a folha pula. Fonte única: espera a subida acabar e foca sem rolar nada.
 */
export function focarNaFolha(alvo: HTMLElement | null | undefined) {
  if (!alvo) return;
  const caixa = alvo.closest(".compras-folha-caixa");
  const ir = () => {
    if (alvo.isConnected) alvo.focus({ preventScroll: true });
  };
  const subindo =
    caixa &&
    caixa.getAnimations &&
    caixa
      .getAnimations()
      .some((a) => (a as CSSAnimation).animationName === "compras-folha-sobe" && a.playState !== "finished");
  if (!subindo) {
    ir();
    return;
  }
  let feito = false;
  const uma = () => {
    if (!feito) {
      feito = true;
      ir();
    }
  };
  caixa.addEventListener("animationend", uma, { once: true });
  setTimeout(uma, 700); // se a subida não terminar (aba escondida), foca assim mesmo
}
/* Folha que sai fluida (Rodrigo, 19/12/2026): fechar não some de uma vez; a folha desce sumindo (classe saindo, 240 ms) e só então fica hidden. Fonte única do abrir e fechar das folhas
   (a escolha em lista e o painel de data e hora); sim = true cancela uma saída em andamento. aoFim roda quando a folha acabou de sair. */
const SAIDA_DA_FOLHA = 240;
const saidas = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();
export function mostrarFolha(folha: HTMLElement, sim: boolean, aoFim?: () => void) {
  clearTimeout(saidas.get(folha));
  if (sim) {
    folha.classList.remove("saindo");
    folha.hidden = false;
    return;
  }
  if (folha.hidden || folha.classList.contains("saindo")) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    folha.hidden = true;
    if (aoFim) aoFim();
    return;
  }
  folha.classList.add("saindo");
  saidas.set(
    folha,
    setTimeout(() => {
      folha.classList.remove("saindo");
      folha.hidden = true;
      if (aoFim) aoFim();
    }, SAIDA_DA_FOLHA + 20),
  );
}
export const PAUSA_DO_CHECK = 280;
// ms que o escolhido fica à vista, marcado, antes de a folha fechar
export const emFolha = (no: Element | null | undefined): boolean =>
  Boolean(no && no.closest && no.closest(ESCOPO_FOLHA));
export const tituloDaLinha = (no: Element | null, reserva: string | null) => {
  const l = no && no.closest(".compras-campo, label");
  const r = l && l.querySelector(":scope > .compras-rotulo");
  return String((r && r.textContent) || reserva || "").replace(/ *\*$/, "");
};
// Ícone da linha que abriu a folha (o mesmo da coluna da esquerda do quadro), para o título da folha (Rodrigo, 19/12/2026).
export const iconeDaLinha = (no: Element | null): Node | null => {
  const l = no && no.closest(".compras-campo, label");
  const i = l && l.querySelector(":scope > .compras-campo-icone");
  return i ? i.cloneNode(true) : null;
};
// Botão redondo da folha (✕, ✓ e os da barra de baixo): o mesmo desenho e o mesmo passar do mouse em todo lugar.
export const botaoDaFolha = (classe: string, rotulo: string, desenho: string, acao: AoFazer) => {
  const b = el("button", "compras-folha-botao " + classe);
  b.type = "button";
  b.title = rotulo;
  b.setAttribute("aria-label", rotulo);
  b.innerHTML = svg(desenho);
  b.onclick = acao;
  return b;
};
export const DESENHO_FECHAR = '<path d="M6 6l12 12M18 6 6 18"/>';
export const DESENHO_LIMPAR =
  '<path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>';
const DESENHO_CONFIRMAR = '<path d="m5 12 5 5 9-10"/>';
export type OpcoesDaFolha = {
  aoFechar: AoFazer;
  aoConfirmar?: AoFazer | undefined;
  extra?: HTMLElement | null | undefined;
  /** rodape (Rodrigo, 19/12/2026, folha da data): o ✕ e o ✓ descem para a barra de baixo (o elemento dado), ✕ no começo e ✓ no fim; o cabeçalho fica só com o nome e o extra. */
  rodape?: HTMLElement | null | undefined;
  icone?: Node | null | undefined;
  /** centro: a data ou a hora digitada, no meio da tarja (Rodrigo, 19/12/2026). */
  centro?: HTMLElement | null | undefined;
};
// Título (Rodrigo, 19/12/2026): em 16, encostado à esquerda, com o ícone da linha antes do nome, a 12 da borda e a 12 do nome.
export function cabecalhoFolha(
  titulo: string,
  { aoFechar, aoConfirmar, extra = null, rodape = null, icone = null, centro = null }: OpcoesDaFolha,
) {
  const cab = el("div", "compras-folha-cab" + (rodape ? " compras-folha-cab-sem-botoes" : ""));
  const nome = el("strong", "compras-folha-titulo");
  if (icone) nome.append(icone);
  nome.append(el("span", "compras-folha-titulo-texto", titulo));
  if (rodape) {
    rodape.prepend(botaoDaFolha("fechar", "Fechar", DESENHO_FECHAR, aoFechar));
    if (aoConfirmar) rodape.append(botaoDaFolha("confirmar", "Confirmar", DESENHO_CONFIRMAR, aoConfirmar));
    cab.append(nome, ...(centro ? [centro] : []), ...(extra ? [extra] : []));
    return cab;
  }
  cab.append(
    botaoDaFolha("fechar", "Fechar", DESENHO_FECHAR, aoFechar),
    nome,
    ...(extra ? [extra] : []),
    ...(aoConfirmar ? [botaoDaFolha("confirmar", "Confirmar", DESENHO_CONFIRMAR, aoConfirmar)] : []),
  );
  return cab;
}
// Engole o resto de um toque (mousedown, mouseup, click; no iPad eles vêm depois do toque) para ele não agir no que fica embaixo.
export function engolirToque() {
  const parar = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const tipos = ["mousedown", "mouseup", "click"];
  tipos.forEach((t) => document.addEventListener(t, parar, true));
  const soltar = () => tipos.forEach((t) => document.removeEventListener(t, parar, true));
  document.addEventListener("pointerup", () => setTimeout(soltar, 400), { capture: true, once: true });
  setTimeout(soltar, 1500);
}
export type OpcoesDoFlutuante = {
  foco?: HTMLElement;
  cabecalhoExtra?: (HTMLElement & { pintar?(): void }) | null;
  aoAbrir?: (() => void) | null;
  /** aoFechar: fechou por qualquer caminho (✓, ✕, toque fora, Esc), ex.: os Horários do Agendar. */
  aoFechar?: (() => void) | null;
  rodape?: HTMLElement | null;
  cabecalhoCentro?: HTMLElement | null;
  /** titulo: o nome da folha quando não é o da linha (ex.: Personalizar cor). */
  titulo?: string | null;
  aoConfirmar?: (() => void) | null;
};
export function flutuante(
  ancora: HTMLElement,
  painel: HTMLElement,
  {
    foco,
    cabecalhoExtra = null,
    aoAbrir = null,
    aoFechar = null,
    rodape = null,
    cabecalhoCentro = null,
    titulo: tituloProprio = null,
    aoConfirmar = null,
  }: OpcoesDoFlutuante = {},
) {
  painel.hidden = true;
  ancora.setAttribute("aria-haspopup", "dialog");
  ancora.setAttribute("aria-expanded", "false");
  // Toque fora (Rodrigo, 19/12/2026): só fecha. O mesmo toque não chega ao que está no fundo (nem foco, nem clique num campo).
  const soFechar = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
    abrir(false);
    engolirToque();
  };
  const fora = (e: Event) => {
    const alvo = e.target as Node;
    if (!painel.isConnected || !(painel.contains(alvo) || ancora.contains(alvo))) soFechar(e);
  };
  let medidor: ResizeObserver | null = null;
  let folha: boolean | null = null; // decide na 1ª abertura (aí a âncora já está na tela)
  function vestirFolha() {
    if (folha !== null) return folha;
    folha = emFolha(ancora);
    if (!folha) return false;
    const titulo = tituloProprio || tituloDaLinha(ancora, painel.getAttribute("aria-label"));
    const caixa = el(
      "div",
      "compras-folha-caixa " + [...painel.classList].filter((c) => c !== "compras-escolha-painel").join(" "),
    );
    const sair = () => {
      abrir(false);
      ancora.focus();
    };
    caixa.append(
      cabecalhoFolha(titulo, {
        aoFechar: sair,
        aoConfirmar: aoConfirmar
          ? () => {
              aoConfirmar();
              sair();
            }
          : sair,
        extra: cabecalhoExtra,
        rodape,
        icone: iconeDaLinha(ancora),
        centro: cabecalhoCentro,
      }),
      ...painel.childNodes,
    );
    painel.className = "compras-escolha-painel compras-folha";
    painel.append(caixa);
    painel.addEventListener("pointerdown", (e) => {
      if (e.target === painel) soFechar(e);
    }); // o fundo escuro só fecha
    return true;
  }
  // Posição do painel: para baixo se couber; senão para cima; se não couber em nenhum lado (ex.: o calendário aberto no mês e ano), usa o lado com mais espaço e rola por dentro.
  // A barra de baixo (ou a do topo) conta como borda da tela: o painel nunca fica escondido embaixo dela.
  function posicionar() {
    if (painel.hidden || folha) return; // a folha é posta pelo CSS: embaixo, na largura toda
    // Padrão único (Rodrigo, 26/11/2026): quando o campo mora numa linha do quadro (.compras-campo), o painel se alinha à LINHA inteira — a borda direita dele é a borda direita do quadro e a face de cima fica sempre 6 px abaixo da linha. Fora de linhas, vale o próprio campo.
    const linhaDoCampo = ancora.closest(
      ".compras-campo, .compras-fieldset > .compras-campo, .form-fields[data-quadro] > label",
    );
    const r = (linhaDoCampo || ancora).getBoundingClientRect();
    // A borda direita do painel é a borda de fora do quadro que guarda a linha.
    const quadroDaLinha =
      linhaDoCampo && linhaDoCampo.closest(".transferencia-quadro, .compras-fieldset, .form-fields[data-quadro]");
    const direita = (quadroDaLinha || linhaDoCampo || ancora).getBoundingClientRect().right;
    let topo = 8;
    let base = window.innerHeight - 8;
    const casca = ancora.closest(".app-screen-shell");
    const barra = casca && casca.querySelector(".people-bottom-header");
    if (barra) {
      const b = barra.getBoundingClientRect();
      if (b.height) {
        if (b.top > window.innerHeight / 2) base = Math.min(base, b.top - 8);
        else topo = Math.max(topo, b.bottom + 8);
      }
    }
    const natural = painel.scrollHeight + (painel.offsetHeight - painel.clientHeight);
    const abaixo = base - (r.bottom + 6);
    const acima = r.top - 6 - topo;
    let y;
    let altura = natural;
    // Altura padrão (Rodrigo escolheu a opção B, 26/11/2026): na Nova Transferência TODOS os painéis (data, hora, dias, anexos) começam na mesma altura da tela — 6 px abaixo do quadro laranja do valor, que fica fixo no topo — e rolam por dentro se passarem da barra de baixo.
    const quadroFixo =
      ancora.closest(".transferencia-tela") &&
      ancora.closest(".transferencia-tela")!.querySelector(".transferencia-valor-cab");
    // Nas demais telas (Rodrigo, 26/11/2026, opção B): 6 px abaixo do cabeçalho da tela (ou 14 px do alto, com o cabeçalho oculto).
    let topoPadrao = quadroFixo ? Math.round(quadroFixo.getBoundingClientRect().bottom + 6) : 0;
    if (!topoPadrao) {
      const casca = ancora.closest(".app-screen-shell");
      if (casca) {
        const cab = casca.querySelector(":scope > .panel > .head");
        const rc = cab ? cab.getBoundingClientRect() : null;
        topoPadrao =
          rc && rc.height > 0 ? Math.round(rc.bottom + 6) : Math.round(casca.getBoundingClientRect().top + 14);
      }
    }
    if (topoPadrao && base - topoPadrao >= 160) {
      y = topoPadrao;
      altura = Math.min(natural, base - topoPadrao);
    } else if (natural <= abaixo) y = r.bottom + 6;
    else if (natural <= acima) y = r.top - 6 - natural;
    else if (abaixo >= acima) {
      altura = Math.max(120, abaixo);
      y = r.bottom + 6;
    } else {
      altura = Math.max(120, acima);
      y = r.top - 6 - altura;
    }
    painel.style.maxHeight = altura < natural ? Math.round(altura) + "px" : "";
    painel.style.overflowY = altura < natural ? "auto" : "";
    painel.style.top = Math.max(topo, Math.round(y)) + "px";
    // Padrão (Rodrigo, 25/11/2026): o painel abre sempre alinhado ao canto direito do campo.
    painel.style.left =
      Math.max(8, Math.min(Math.round(direita - painel.offsetWidth), window.innerWidth - painel.offsetWidth - 8)) +
      "px";
  }
  function abrir(sim: boolean) {
    const estava = ancora.getAttribute("aria-expanded") === "true";
    if (painel.classList.contains("compras-folha")) mostrarFolha(painel, sim);
    else painel.hidden = !sim;
    ancora.setAttribute("aria-expanded", String(sim));
    document.removeEventListener("pointerdown", fora, true);
    window.removeEventListener("resize", posicionar);
    if (medidor) {
      medidor.disconnect();
      medidor = null;
    }
    if (!sim) {
      if (estava && aoFechar) aoFechar();
      return;
    } // aoFechar: fechou por qualquer caminho (✓, ✕, toque fora, Esc), ex.: os Horários do Agendar
    vestirFolha();
    if (cabecalhoExtra && cabecalhoExtra.pintar) cabecalhoExtra.pintar();
    if (aoAbrir) aoAbrir();
    document.addEventListener("pointerdown", fora, true);
    window.addEventListener("resize", posicionar);
    posicionar();
    // Se o conteúdo muda de altura com o painel aberto (calendário → mês e ano), reposiciona.
    if (typeof ResizeObserver === "function") {
      let ultimaAltura = painel.scrollHeight;
      medidor = new ResizeObserver(() => {
        if (painel.scrollHeight !== ultimaAltura) {
          ultimaAltura = painel.scrollHeight;
          posicionar();
        }
      });
      medidor.observe(painel);
      for (const c of painel.children) medidor.observe(c);
    }
    if (foco) focarNaFolha(foco);
  }
  painel.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      abrir(false);
      ancora.focus();
    }
  });
  return abrir;
}
