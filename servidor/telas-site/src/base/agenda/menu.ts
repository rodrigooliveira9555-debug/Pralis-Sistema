import { site } from "./site.ts";

// Menu lateral (era dist/agenda-menu.js): acrescenta Agenda, Entrevistas e Avaliações antes de Configurações, deixa Desenvolvimento do Sistema por último
// e divide o menu em quadros. Roda cedo (dist/index.html), antes dos arquivos que arrumam e abrem o menu (navigation-layout, menu-reveal).

const CHAVE = "cicluz-sidebar-sections-v1";
const CALENDARIO = '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 11h18M7 15h3M14 15h3"/>';
/** Agenda (P-46, áudio do Rodrigo de 23/11/2026): só duas coisas — a Agenda em si e as Configurações da Agenda. */
const ITENS_DA_AGENDA: [string, string, () => void][] = [
  [
    "Agenda",
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 11h18M8 15h3M13 15h3"/>',
    () => site().CicluzAgenda?.abrir(""),
  ],
  [
    "Configurações da Agenda",
    '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    () => site().CicluzAgenda?.configuracoes(),
  ],
];

/** Avaliações (Marco, 22/12/2026: o DP não tem menu próprio): grupo do quadro Agenda, depois de Entrevistas. */
const LAPIS = '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>';
const fecharMenu = () => document.dispatchEvent(new Event("cicluz-close-menu"));
const avaliacao = (nome: string, qual: string): [string, string, () => void] => [
  nome,
  LAPIS,
  () => {
    site().showAvaliacoes?.(qual);
    fecharMenu();
  },
];
const ITENS_DE_AVALIACOES: [string, string, () => void][] = [
  avaliacao("Avaliação Individual", "individual"),
  avaliacao("Avaliação em Equipe", "equipe"),
  avaliacao("Avaliação Geral", "geral"),
  [
    "Avaliação do setor",
    LAPIS,
    () => {
      site().showAvaliacaoSetor?.();
      fecharMenu();
    },
  ],
  avaliacao("Avaliações salvas", "salvas"),
];

let abertos: Record<string, boolean> = {};

function lerAbertos() {
  try {
    abertos = JSON.parse(localStorage.getItem(CHAVE) || "{}") || {};
  } catch {
    /* sem armazenamento: tudo aberto */
  }
}
const menuRecolhido = () => Boolean(document.querySelector(".side")?.classList.contains("collapsed"));
const abrirMenu = () => document.getElementById("toggleMenu")?.click();
const desmarcarTodos = () => document.querySelectorAll(".nav button").forEach((n) => n.classList.remove("active"));

function itemDoMenu(chave: string, dica: string, nome: string, sub: string, desenho: string) {
  const d = document.createElement("details");
  d.className = "agenda-menu-item";
  d.dataset["menuName"] = chave;
  d.innerHTML = `<summary title="${dica}"><span class="menu-icon-circle" style="color:#7c3aed"><svg viewBox="0 0 24 24" aria-hidden="true">${desenho}</svg></span><span class="menu-name"><span>${nome}</span><small>${sub}</small></span></summary>`;
  return d;
}

/** Item que expande, com um botão por tela. */
function grupoDoMenu(grupo: HTMLDetailsElement, itens: [string, string, () => void][]) {
  grupo.querySelector("summary")?.addEventListener("click", (e) => {
    if (!menuRecolhido()) return;
    e.preventDefault();
    abrirMenu();
    grupo.open = true;
  });
  const filhos = document.createElement("div");
  filhos.className = "children";
  for (const [nome, desenho, abrir] of itens) {
    const b = document.createElement("button");
    b.type = "button";
    b.innerHTML = `<span class="icone-sub" aria-hidden="true"><svg viewBox="0 0 24 24">${desenho}</svg></span>${nome}`;
    b.onclick = () => {
      desmarcarTodos();
      b.classList.add("active");
      abrir();
    };
    filhos.append(b);
  }
  grupo.append(filhos);
  return grupo;
}
const itemAgenda = () =>
  grupoDoMenu(
    itemDoMenu("Agenda/Atividades", "Agenda · Atividades", "Agenda", "Atividades", CALENDARIO),
    ITENS_DA_AGENDA,
  );
const itemAvaliacoes = () =>
  grupoDoMenu(
    itemDoMenu(
      "Avaliações",
      "Avaliações",
      "Avaliações",
      "Pessoas e equipes",
      '<path d="M9 4h6v3H9zM7 5H5v16h14V5h-2M9 14l2 2 4-4"/>',
    ),
    ITENS_DE_AVALIACOES,
  );

/** Entrevistas: item direto. */
function itemEntrevistas() {
  const d = itemDoMenu(
    "Entrevistas",
    "Entrevistas",
    "Entrevistas",
    "Candidatos",
    '<path d="M4 5h16v11H9l-5 4zM8 9h8M8 12h5"/>',
  );
  d.querySelector("summary")?.addEventListener("click", (e) => {
    e.preventDefault();
    if (menuRecolhido()) abrirMenu();
    desmarcarTodos();
    site().showEntrevistas?.();
    document.dispatchEvent(new Event("cicluz-close-menu"));
  });
  return d;
}

/**
 * Menu em quadros (Rodrigo, 17/12/2026): cada seção é um quadro com o nome e a palavra Expandir/Recolher; os itens são blocos dentro dele.
 * Ciclo do título: fechado → Expandir mostra os itens → Expandir tudo abre os submenus → Recolher fecha tudo e volta ao começo.
 */
function quadro(id: string, nome: string, itens: HTMLElement[], antesDe: Element | null) {
  if (!antesDe) return;
  const q = document.createElement("div");
  q.className = "menu-quadro";
  q.dataset["quadro"] = id;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "sidebar-section-toggle";
  b.dataset["section"] = id;
  const palavra = document.createElement("span");
  palavra.className = "menu-quadro-palavra";
  b.innerHTML = `<span>${nome}</span><span class="menu-quadro-acao"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg></span>`;
  b.querySelector(".menu-quadro-acao")?.prepend(palavra);
  antesDe.before(q);
  q.append(b, ...itens);
  const submenus = itens.filter((n) => n instanceof HTMLDetailsElement);
  const etapa = () => {
    if (abertos[id] === false) return "Expandir";
    return submenus.length && !submenus.every((d) => d.open) ? "Expandir tudo" : "Recolher";
  };
  const atualizar = () => {
    const aberto = abertos[id] !== false;
    const acao = etapa();
    b.setAttribute("aria-expanded", String(aberto));
    b.setAttribute("aria-label", acao + " " + nome);
    palavra.textContent = acao;
    q.classList.toggle("menu-quadro-fechado", !aberto);
    q.classList.toggle("menu-quadro-tudo", acao === "Recolher");
    itens.forEach((n) => n.classList.toggle("sidebar-section-hidden", !aberto));
  };
  b.onclick = () => {
    const acao = etapa();
    if (acao === "Expandir") abertos[id] = true;
    else {
      submenus.forEach((d) => {
        d.open = acao === "Expandir tudo";
      });
      if (acao === "Recolher") abertos[id] = false;
    }
    atualizar();
    try {
      localStorage.setItem(CHAVE, JSON.stringify(abertos));
    } catch {
      /* segue só nesta abertura */
    }
  };
  submenus.forEach((d) => d.addEventListener("toggle", atualizar));
  atualizar();
}

export function ligarMenu() {
  const arvore = document.querySelector(".nav-tree");
  if (!arvore) return;
  const membros = [...arvore.children] as HTMLElement[];
  const com = (nome: string) => membros.find((n) => n.dataset["menuName"] === nome);
  const configuracoes = com("Configurações");
  // Desenvolvimento do Sistema (Washington, 03/12/2026): desde 11/12/2026 (Rodrigo) fica por último, depois das Configurações.
  const desenvolvimento = com("Desenvolvimento do Sistema");
  if (!configuracoes) return;
  lerAbertos();
  const agenda = itemAgenda();
  const entrevistas = itemEntrevistas();
  const avaliacoes = itemAvaliacoes();
  configuracoes.before(agenda, entrevistas, avaliacoes);
  if (desenvolvimento) configuracoes.after(desenvolvimento);
  arvore.classList.add("sidebar-sectioned");
  const gestao = membros.filter((n) => n !== configuracoes && n !== desenvolvimento);
  quadro("management", "Gestão", gestao, arvore.firstElementChild);
  quadro("agenda", "Agenda", [agenda, entrevistas, avaliacoes], agenda);
  quadro("others", "Configurações", [configuracoes], configuracoes);
  if (desenvolvimento) quadro("desenvolvimento", "Sistema", [desenvolvimento], desenvolvimento);
}
