import { site } from "../../site/globais.ts";
import type { Icone } from "./regras.ts";
import type { PecasDosGrupos } from "./site.ts";

// Os ícones dos cadastros dos grupos (antes no começo de dist/groups.js): a lista do menu, os da padaria, os de computador e os
// importados na biblioteca. A lista guarda os números (0 = padrão do menu) e, como propriedades, os ids de texto, do mesmo jeito que a
// antiga: o ícone gravado (número ou id) é procurado nela.

export const COMPUTADORES = [
  { id: "pc-notebook", label: "Notebook", path: '<path d="M4 6h16v10H4zM2 19h20"/>' },
  { id: "pc-torre", label: "Computador (torre)", path: '<path d="M7 3h10v18H7zM10 7h4M10 11h4M12 17h.01"/>' },
  { id: "pc-servidor", label: "Servidor", path: '<path d="M3 4h18v6H3zM3 14h18v6H3zM7 7h.01M7 17h.01"/>' },
  { id: "pc-tablet", label: "Tablet", path: '<path d="M6 3h12v18H6zM12 18h.01"/>' },
  { id: "pc-celular", label: "Celular", path: '<path d="M8 3h8v18H8zM12 18h.01"/>' },
  { id: "pc-impressora", label: "Impressora", path: '<path d="M7 9V3h10v6M7 18H4v-7h16v7h-3M7 14h10v7H7z"/>' },
  {
    id: "pc-leitor",
    label: "Leitor de código de barras",
    path: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M8 8v8M12 8v8M16 8v8"/>',
  },
];

type Biblioteca = { custom: { id: string; label: string; path: string }[] };
const biblioteca = () => (site() as unknown as { CicluzIconLibrary?: Biblioteca }).CicluzIconLibrary;

/** A lista de ícones (números e ids), montada uma vez ao carregar o bundle, como a antiga ao carregar o script. */
export type ListaDeIcones = (string | null)[] & Record<string, string | null | undefined>;
let lista: ListaDeIcones | null = null;
let rotulos: string[] = [];

export function montarIcones(icons: Record<string, string>) {
  const l = [
    icons["groups"]!,
    icons["launch"]!,
    icons["records"]!,
    icons["overview"]!,
    icons["team"]!,
    icons["settings"]!,
  ];
  lista = [null, ...l] as ListaDeIcones;
  rotulos = ["Padrão do menu", "Grupos", "Carteira", "Relógio", "Painel", "Pessoas", "Configurações"];
  for (const item of (site() as unknown as { CicluzBakeryIcons?: { label: string; path: string }[] })
    .CicluzBakeryIcons || []) {
    lista.push(item.path);
    rotulos.push(item.label);
  }
  for (const i of COMPUTADORES) lista[i.id] = i.path;
  const registrar = (item: { id: string; path: string }) => void (lista![item.id] = item.path);
  biblioteca()?.custom.forEach(registrar);
  window.addEventListener("cicluz-icon-added", (e) => registrar((e as CustomEvent).detail));
}
/** O desenho guardado para o ícone (número ou id); o "Mais ícones" importado entra aqui também. */
export const desenhoDe = (icone: Icone) => lista![icone as never] as string | null | undefined;
export const registrarIcone = (id: string, path: string) => void (lista![id] = path);

/** As opções da galeria de ícones do cadastro, na ordem da antiga (no de Computadores, os de computador logo depois do padrão). */
export function opcoesDeIcone(chave: string) {
  const o: { path: string | null | undefined; id: Icone; label: string | undefined }[] = [
    ...lista!.map((path, id) => ({ path, id: id as Icone, label: rotulos[id] })),
    ...(biblioteca()?.custom || []).map((item) => ({ path: item.path, id: item.id as Icone, label: item.label })),
  ];
  return chave === "computadores" ? [o[0]!, ...COMPUTADORES, ...o.slice(1)] : o;
}

/** O selo de cada cadastro (a logomarca escolhida ou a do nome, o ícone, ou o ícone da origem), para uma origem aberta. */
export function pintorDeIcones(p: PecasDosGrupos, chave: string, iconePadrao: string) {
  type Item = { icon?: Icone; name?: unknown };
  const logoEscolhido = (item: Item, tipo = chave) =>
    tipo === "operadoras" && typeof item.icon === "string" && item.icon.startsWith("operator:")
      ? p.paymentMarks[item.icon.slice(9)]
      : !item.icon && p.getPaymentMark(tipo, item.name);
  const html = (item: Item, tipo = chave, reserva?: string) => {
    const fallback = reserva === undefined ? iconePadrao : reserva;
    const escolhido = logoEscolhido(item, tipo);
    if (escolhido) return '<img src="' + escolhido + '" alt="" class="payment-logo">';
    if (!item.icon && /^(?:I\s*-\s*)?DINHEIRO(?:\s|$)/i.test(String(item.name || ""))) return fallback;
    const logo = !item.icon && p.getPaymentMark(tipo, item.name);
    if (logo) return '<img src="' + logo + '" alt="" class="payment-logo">';
    return item.icon ? '<svg viewBox="0 0 24 24">' + (desenhoDe(item.icon) || p.icons["groups"]) + "</svg>" : fallback;
  };
  return { logoEscolhido, html };
}
export type Pintor = ReturnType<typeof pintorDeIcones>;

/** Ícone da bandeira que não é logo (Rodrigo, 29/11/2026): só a moldura e o desenho na cor da bandeira, fundo transparente. */
export function contornoDaBandeira(selo: HTMLElement, cor: string) {
  selo.classList.add("icone-contorno");
  selo.style.setProperty("--icon-accent", "transparent");
  selo.style.setProperty("--icone-cor", cor);
  selo.style.setProperty("--icon-ink", cor);
  selo.style.color = cor;
}
