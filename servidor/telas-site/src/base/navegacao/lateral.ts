// A árvore do menu lateral: um grupo por menu de sections, um botão por submenu, a Visão Geral no começo e os controles (expandir, recolher,
// tema). O desenho da barra, a gaveta e a busca entram depois, em base/menu.ts.
import { menuTree } from "./arvore.ts";
import { desenhoDoMenu, icons, marcaDaOrigem, revisarIcone, subIcone } from "./icones.ts";
import { menuColor, sections } from "./secoes.ts";
import { esconderTelas, porId, site } from "./site.ts";
import { criarBotaoDoTema } from "./tema.ts";

/** A cor do texto de cada menu, na ordem de sections. */
const CORES_DO_TEXTO = [
  "#785600",
  "#9a3412",
  "#a11c1c",
  "#12672e",
  "#174ca1",
  "#5520ad",
  "#5520ad",
  "#5520ad",
  "#a11c1c",
];

const pagina = () => ({
  app: document.querySelector<HTMLElement>(".app")!,
  lateral: document.querySelector<HTMLElement>(".side")!,
  recolher: porId("toggleMenu"),
});

/** O botão que recolhe e expande o menu inteiro. */
export function ligarRecolher() {
  const { app, lateral, recolher } = pagina();
  const seta = () => (lateral.classList.contains("collapsed") ? "›" : "‹");
  recolher.onclick = () => {
    app.classList.toggle("collapsed");
    lateral.classList.toggle("collapsed");
    recolher.textContent = seta();
    recolher.setAttribute("aria-label", lateral.classList.contains("collapsed") ? "Expandir menu" : "Recolher menu");
  };
  recolher.textContent = seta();
  lateral.prepend(recolher);
}

const marcarBotao = (botao: HTMLElement) => {
  document.querySelectorAll(".nav button").forEach((x) => x.classList.remove("active"));
  botao.classList.add("active");
};

function criarSubmenu(menu: number, secao: string) {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset["secao"] = secao;
  const rotulo = site().rotuloMenu(secao);
  if (secao.endsWith("(revisar)"))
    b.innerHTML = '<span class="icone-revisar" aria-hidden="true">' + revisarIcone + "</span>" + secao;
  else if (subIcone[secao])
    b.innerHTML =
      '<span class="icone-sub" aria-hidden="true"><svg viewBox="0 0 24 24">' +
      subIcone[secao] +
      "</svg></span>" +
      rotulo;
  else b.textContent = rotulo;
  b.onclick = () => {
    marcarBotao(b);
    esconderTelas();
    site().openSection(sections[menu]![0], secao, menuTree[menu]?.[secao] ? "tree" : "empty", menuColor[menu]);
  };
  return b;
}

function criarTitulo(menu: number, nome: string, grupo: HTMLDetailsElement) {
  const { app, lateral, recolher } = pagina();
  const cor = menuColor[menu] || "#7c3aed";
  const [titulo, detalhe] = nome.split(" · ");
  const s = document.createElement("summary");
  s.style.setProperty("--item-color", cor);
  s.innerHTML =
    (menu < 6
      ? '<span class="money-icon" style="color:' + menuColor[menu] + '">' + marcaDaOrigem(menu) + "</span>"
      : '<span class="menu-icon-circle" style="color:' +
        menuColor[menu] +
        '"><svg class="lucide tree-icon" viewBox="0 0 24 24" aria-hidden="true">' +
        desenhoDoMenu(menu) +
        "</svg></span>") +
    '<span class="menu-name"><span>' +
    titulo +
    "</span>" +
    (detalhe === undefined ? "" : "<small>" + detalhe + "</small>") +
    "</span>";
  s.title = nome;
  // Com o menu recolhido, tocar no ícone de um grupo abre o menu já com o grupo aberto.
  s.addEventListener("click", (e) => {
    if (!lateral.classList.contains("collapsed")) return;
    e.preventDefault();
    app.classList.remove("collapsed");
    lateral.classList.remove("collapsed");
    grupo.open = true;
    recolher.textContent = "‹";
    recolher.setAttribute("aria-label", "Recolher menu");
  });
  return s;
}

function criarGrupo(menu: number, nome: string, submenus: string[]) {
  const d = document.createElement("details");
  d.style.setProperty("--item-color", menuColor[menu] || "#7c3aed");
  d.style.setProperty("--item-text", CORES_DO_TEXTO[menu] ?? "");
  d.dataset["menuName"] = nome;
  const filhos = document.createElement("div");
  filhos.className = "children";
  filhos.append(...submenus.map((secao) => criarSubmenu(menu, secao)));
  d.append(criarTitulo(menu, nome, d), filhos);
  return d;
}

function criarVisaoGeral() {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "overview-link";
  b.innerHTML =
    '<span class="menu-icon-circle overview-icon"><svg class="lucide" viewBox="0 0 24 24" aria-hidden="true">' +
    icons["overview"] +
    "</svg></span><span>Visão Geral</span>";
  b.onclick = () => {
    site().route("overview");
    marcarBotao(b);
  };
  const item = document.createElement("div");
  item.className = "overview-item";
  item.dataset["menuName"] = "Visão geral";
  item.append(b);
  return item;
}

function criarControle(rotulo: string, desenho: string, acao: () => void) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "tree-control";
  b.title = rotulo;
  b.setAttribute("aria-label", rotulo);
  b.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + desenho + '"/></svg>';
  b.onclick = acao;
  return b;
}

export function montarArvore() {
  const { app, lateral, recolher } = pagina();
  const arvore = document.createElement("div");
  arvore.className = "nav-tree";
  // P-66: conta de posto (PDV × turno) só vê Entradas › Criar / Lançar; o resto do menu não é montado.
  const contaDePosto = Boolean(site().CicluzSessao?.posto);
  if (contaDePosto) document.body.classList.add("conta-posto");
  arvore.append(
    criarVisaoGeral(),
    ...(contaDePosto
      ? [criarGrupo(0, sections[0]![0], ["Lançamentos"])]
      : sections.map(([nome, submenus], i) => criarGrupo(i, nome, submenus))),
  );
  document.querySelector(".nav")!.replaceChildren(arvore);

  const abrirGrupos = (abertos: boolean) =>
    arvore.querySelectorAll("details").forEach((d) => {
      d.open = abertos;
    });
  const controles = document.createElement("div");
  controles.className = "side-controls";
  controles.append(
    criarControle("Expandir menus", "m5 9 7 7 7-7", () => {
      if (lateral.classList.contains("collapsed")) recolher.click();
      abrirGrupos(true);
    }),
    criarControle("Recolher menus", "m5 15 7-7 7 7", () => abrirGrupos(false)),
    criarBotaoDoTema(),
  );
  document.querySelector(".top")!.append(controles);

  if (matchMedia("(max-width:760px)").matches) {
    lateral.classList.add("collapsed");
    app.classList.add("collapsed");
  }
}
