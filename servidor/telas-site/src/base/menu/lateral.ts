// O desenho do menu principal: marca, risco de luz, barra de vidro de baixo (usuário, sair, Agenda, Conversas, Lançar no meio) e o lugar do botão
// "Menu inicial" no cabeçalho da tela aberta. Era dist/navigation-layout.js.
import { addBeam, faixaDeLuz, FITA, mascaraDaMarca, svgNS } from "../marca/luz.ts";
import { attachSymbol } from "./feixe.ts";

type JanelaDoMenu = Window & {
  CicluzSessao?: { perfil?: { nome?: string }; sair(): Promise<boolean> };
  CicluzAgenda?: { abrir(tela: string): void; conversas(): void };
};

const SAIR =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-2"/><path d="M9 12h12l-3-3m0 6 3-3"/></svg>';
const AGENDA = '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 11h18"/>';
const CONVERSAS =
  '<path d="M21 14l-3-3h-7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v10"/><path d="M14 15v2a1 1 0 0 1-1 1H6l-3 3V11a1 1 0 0 1 1-1h2"/>';

/** As origens do botão Lançar: começo do nome no menu e o que se lança. */
const ORIGENS = [
  ["Entradas", "Venda"],
  ["Transferências", "Transferência"],
  ["Saídas · Despesas", "Despesa"],
  ["Saídas · Mercadorias", "Mercadoria"],
  ["Saídas · Retiradas", "Retirada"],
] as const;

export const iniciais = (nome: string) =>
  nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");

function criarBotao(classe: string, rotulo: string) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = classe;
  b.title = rotulo;
  b.setAttribute("aria-label", rotulo);
  return b;
}

/** O usuário da sessão: círculo com as iniciais e nome (link para Minha Senha). */
function criarUsuario(avatar: HTMLElement | null) {
  const sessao = (window as JanelaDoMenu).CicluzSessao;
  const nomeUsuario = sessao?.perfil?.nome || "";
  const usuario = document.createElement("div");
  usuario.className = "sidebar-user";
  usuario.setAttribute("role", "group");
  usuario.setAttribute("aria-label", "Usuário: " + nomeUsuario);
  if (avatar) {
    avatar.textContent = iniciais(nomeUsuario);
    usuario.append(avatar);
  }
  const nome = document.createElement(sessao ? "a" : "span");
  nome.className = "sidebar-user-name";
  nome.textContent = nomeUsuario;
  if (nome instanceof HTMLAnchorElement) {
    nome.href = "#/configuracoes/senhas/acessos-senhas";
    nome.title = "Minha senha";
  }
  usuario.append(nome);
  if (!sessao) return { usuario, nome, nomeUsuario, sair: null };
  const sair = criarBotao("sidebar-user-sair", "Sair");
  sair.setAttribute("aria-label", "Sair do sistema");
  sair.innerHTML = SAIR;
  sair.onclick = async () => {
    sair.disabled = true;
    if (!(await sessao.sair())) sair.disabled = false;
  };
  usuario.append(sair);
  return { usuario, nome, nomeUsuario, sair };
}

/**
 * Rodapé do menu (Rodrigo, 17/12/2026): tudo na barra de vidro das telas, com a logomarca no meio; o usuário é o primeiro botão redondo.
 * Devolve o botão da logomarca.
 */
function montarBarra(rodape: HTMLElement, controles: HTMLElement, dono: ReturnType<typeof criarUsuario>) {
  const janela = window as JanelaDoMenu;
  rodape.append(controles);
  controles.setAttribute("role", "toolbar");
  controles.setAttribute("aria-label", "Controles do menu");
  if (dono.sair) controles.append(dono.sair);
  controles.prepend(dono.usuario);
  const atalho = (classe: string, rotulo: string, desenho: string, abrir: () => void) => {
    const b = criarBotao("menu-vidro-atalho " + classe, rotulo);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + desenho + "</svg>";
    b.onclick = () => {
      abrir();
      document.dispatchEvent(new Event("cicluz-close-menu"));
    };
    return b;
  };
  controles.append(
    atalho("menu-vidro-agenda", "Agenda", AGENDA, () => janela.CicluzAgenda?.abrir("")),
    // Abre a aba Mensagens da Agenda (grupos e chats dos compromissos), que já existe.
    atalho("menu-vidro-conversas", "Conversas", CONVERSAS, () => janela.CicluzAgenda?.conversas()),
  );
  dono.usuario.title = dono.nomeUsuario;
  if (dono.nome instanceof HTMLAnchorElement)
    dono.usuario.addEventListener("click", (e) => {
      if (e.target !== dono.nome) dono.nome.click();
    });
  const marca = criarBotao("menu-vidro-marca", "Lançar");
  marca.setAttribute("aria-expanded", "false");
  marca.setAttribute("aria-controls", "menu-vidro-lancar");
  controles.append(marca);
  return marca;
}

/**
 * Botão do meio = Lançar (Rodrigo, 17/12/2026): sobe um painel de vidro com os quadradinhos de lançar de cada origem; cada um aciona o mesmo
 * "Criar / Lançar" do menu (um caminho só).
 */
function montarLancar(lateral: HTMLElement, controles: HTMLElement, marca: HTMLButtonElement) {
  const painel = document.createElement("div");
  painel.className = "menu-vidro-lancar";
  painel.id = "menu-vidro-lancar";
  painel.setAttribute("role", "group");
  painel.setAttribute("aria-label", "Lançar");
  painel.hidden = true;
  const fechar = () => {
    painel.hidden = true;
    marca.setAttribute("aria-expanded", "false");
  };
  const menus = [...lateral.querySelectorAll<HTMLDetailsElement>(".nav-tree details[data-menu-name]")];
  for (const [prefixo, nome] of ORIGENS) {
    const menu = menus.find((d) => d.dataset["menuName"]!.startsWith(prefixo));
    const alvo = menu?.querySelector<HTMLElement>(':scope>.children>button[data-secao="Lançamentos"]');
    if (!menu || !alvo) continue;
    const b = criarBotao("menu-vidro-lancar-item", "Lançar " + nome.toLowerCase());
    b.style.setProperty("--item-color", menu.style.getPropertyValue("--item-color"));
    const icone = menu.querySelector(":scope>summary>:first-child")?.cloneNode(true) as Element | undefined;
    if (icone) {
      icone.removeAttribute("style");
      icone.setAttribute("aria-hidden", "true");
      b.append(icone);
    }
    b.onclick = () => {
      fechar();
      menu.open = true;
      alvo.click();
    };
    painel.append(b);
  }
  marca.onclick = () => {
    painel.hidden = !painel.hidden;
    marca.setAttribute("aria-expanded", String(!painel.hidden));
  };
  controles.before(painel);
  document.addEventListener("cicluz-menu-visibility", fechar);
  document.addEventListener("cicluz-close-menu", fechar);
  painel.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    fechar();
    marca.focus();
  });
}

/** Menu recolhido: a marca vira o botão que o abre. */
function ligarMarca(lateral: HTMLElement, marca: HTMLElement) {
  const recolhido = () => lateral.classList.contains("collapsed");
  const abrir = () => document.dispatchEvent(new Event("cicluz-open-menu"));
  function conferir() {
    if (recolhido()) {
      marca.setAttribute("role", "button");
      marca.setAttribute("tabindex", "0");
      marca.setAttribute("aria-label", "Expandir menu principal");
    } else for (const atributo of ["role", "tabindex", "aria-label"]) marca.removeAttribute(atributo);
  }
  marca.addEventListener("click", () => {
    if (recolhido()) abrir();
  });
  marca.addEventListener("keydown", (e) => {
    if (!recolhido() || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    abrir();
  });
  new MutationObserver(conferir).observe(lateral, {
    attributes: true,
    attributeFilter: ["class"],
  });
  conferir();
}

/** O botão "Menu inicial" mora no cabeçalho da tela aberta; sem cabeçalho com ações, numa faixa própria no topo. */
function posicionarBotaoDoMenu(conteudo: HTMLElement) {
  const botao = document.querySelector<HTMLElement>(".mobile-menu-open");
  const faixa = document.createElement("div");
  faixa.className = "mobile-menu-dock";
  conteudo.prepend(faixa);
  function posicionar() {
    if (!botao) return;
    const acoes = conteudo.querySelector(".view.show>.panel>.head")?.querySelector(".shortcut-actions");
    const lugar = acoes || faixa;
    if (botao.parentElement !== lugar) lugar.prepend(botao);
    faixa.hidden = Boolean(acoes);
  }
  let marcado = false;
  new MutationObserver(() => {
    if (marcado) return;
    marcado = true;
    queueMicrotask(() => {
      marcado = false;
      posicionar();
    });
  }).observe(conteudo, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["class"],
  });
  posicionar();
}

export function montarMenu() {
  const lateral = document.querySelector<HTMLElement>(".side");
  const conteudo = document.querySelector<HTMLElement>(".main");
  const topo = document.querySelector<HTMLElement>(".top");
  if (!lateral || !conteudo || !topo) return;
  const nav = lateral.querySelector(".nav");
  const controles = topo.querySelector<HTMLElement>(".side-controls");
  const recolher = document.getElementById("toggleMenu");

  const risco = document.createElement("div");
  risco.className = "menu-top-divider";
  risco.setAttribute("aria-hidden", "true");
  lateral.insertBefore(risco, nav);
  const rodape = document.createElement("footer");
  rodape.className = "sidebar-footer";
  const dono = criarUsuario(topo.querySelector<HTMLElement>(".avatar"));
  rodape.append(dono.usuario);
  lateral.append(rodape);
  let marcaDoMeio: HTMLButtonElement | null = null;
  if (controles) {
    if (recolher) {
      recolher.classList.add("menu-layout-toggle");
      controles.append(recolher);
    }
    marcaDoMeio = montarBarra(rodape, controles, dono);
  }

  // A linha e a marca compartilham o motor de luz: mesmo perfil, espessura, relógio e velocidade.
  const marca = lateral.querySelector<HTMLElement>(".brand");
  const logo = marca?.querySelector(".brand-logo-wrap");
  if (logo) {
    for (const el of logo.querySelectorAll(".logo-path-light,.logo-color-light")) el.remove();
    const luz = document.createElementNS(svgNS, "svg");
    luz.setAttribute("class", "logo-color-light");
    luz.setAttribute("viewBox", "0 0 220 64");
    luz.setAttribute("aria-hidden", "true");
    luz.innerHTML = mascaraDaMarca("logo-ribbon-alpha-mask", "220");
    logo.append(luz);
    addBeam(luz, FITA, "url(#logo-ribbon-alpha-mask)");
  }
  const linha = document.createElementNS(svgNS, "svg");
  linha.classList.add("divider-beam");
  linha.setAttribute("aria-hidden", "true");
  risco.append(linha);
  faixaDeLuz(linha, risco);

  if (controles && marcaDoMeio) {
    attachSymbol(marcaDoMeio, "menu-logo-alpha");
    montarLancar(lateral, controles, marcaDoMeio);
  }
  if (marca) ligarMarca(lateral, marca);
  posicionarBotaoDoMenu(conteudo);
}

/** Abrir um grupo e escolher um item são coisas separadas: só o último destino do menu fica marcado. */
export function ligarSelecao() {
  const nav = document.querySelector(".nav-tree");
  nav?.addEventListener("click", (e) => {
    const origem = e.target as Element;
    if (origem.closest(".sidebar-section-toggle")) return;
    const alvo = origem.closest("summary,button");
    if (!alvo || !nav.contains(alvo)) return;
    for (const item of nav.querySelectorAll(".menu-selected,.active,[aria-current]")) {
      item.classList.remove("menu-selected", "active");
      item.removeAttribute("aria-current");
    }
    alvo.classList.add("menu-selected", "active");
    alvo.setAttribute("aria-current", "true");
  });
}
