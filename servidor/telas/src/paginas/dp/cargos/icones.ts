// Ícones dos cargos na tela React (DP bloco 03d). Fonte única com o site, sem cópia:
// - /cargo-icones.js: os ícones do cadastro de cargos (o site monta jobIcons a partir dele);
// - /bakery-icons.js: a biblioteca de padaria;
// - "cicluz-icon-library-v1": os ícones próprios que a biblioteca de ícones do site guarda (menos os ocultos e excluídos).
// Os dois arquivos vêm do site, na mesma origem. Se não carregarem, a tela continua: mostra a sigla ou o ícone padrão.

export type IconeBiblioteca = { id: string; label: string; path: string };

declare global {
  interface Window {
    CicluzCargoIcones?: IconeBiblioteca[];
    CicluzBakeryIcons?: IconeBiblioteca[];
  }
}

const carregados = new Map<string, Promise<void>>();

function carregarScript(src: string): Promise<void> {
  const ja = carregados.get(src);
  if (ja) return ja;
  const promessa = new Promise<void>((resolve) => {
    const tag = document.createElement("script");
    tag.src = src;
    tag.async = true;
    tag.onload = () => resolve();
    tag.onerror = () => resolve();
    document.head.append(tag);
  });
  carregados.set(src, promessa);
  return promessa;
}

const valido = (i: unknown): i is IconeBiblioteca =>
  !!i &&
  typeof i === "object" &&
  typeof (i as IconeBiblioteca).id === "string" &&
  typeof (i as IconeBiblioteca).path === "string";

function proprios(valor: string | null | undefined): IconeBiblioteca[] {
  if (!valor) return [];
  try {
    const raiz = JSON.parse(valor) as { custom?: unknown; hidden?: unknown; deleted?: unknown };
    const fora = new Set([
      ...(Array.isArray(raiz.hidden) ? raiz.hidden.map(String) : []),
      ...(Array.isArray(raiz.deleted) ? raiz.deleted.map(String) : []),
    ]);
    return (Array.isArray(raiz.custom) ? raiz.custom : [])
      .filter(valido)
      .filter((i) => !fora.has(i.id))
      .map((i) => ({ id: i.id, label: String(i.label || i.id), path: i.path }));
  } catch {
    return [];
  }
}

// Lista na ordem da escolha de antes: cargos, padaria, próprios. Id repetido fica com o primeiro.
export async function carregarIcones(biblioteca: string | null | undefined): Promise<IconeBiblioteca[]> {
  await Promise.all([carregarScript("/cargo-icones.js"), carregarScript("/bakery-icons.js")]);
  const todos = [
    ...(window.CicluzCargoIcones ?? []).filter(valido),
    ...(window.CicluzBakeryIcons ?? []).filter(valido),
    ...proprios(biblioteca),
  ];
  const vistos = new Set<string>();
  return todos.filter((i) => (vistos.has(i.id) ? false : (vistos.add(i.id), true)));
}

// O desenho vira máscara CSS (url("data:…")): o SVG não entra no HTML da página, então o ícone próprio gravado no
// documento não passa por innerHTML. A cor vem de currentColor (tema claro e escuro).
export function mascaraDoIcone(path: string): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.8" ` +
    `stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
  return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
}

const semAcento = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");

export function buscarIcones(icones: IconeBiblioteca[], busca: string): IconeBiblioteca[] {
  const q = semAcento(busca.trim());
  return q ? icones.filter((i) => semAcento(`${i.label} ${i.id}`).includes(q)) : icones;
}
