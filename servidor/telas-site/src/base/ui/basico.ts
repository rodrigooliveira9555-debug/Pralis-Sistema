// Peças de base: a cor do módulo, os desenhos dos ícones, el() e botao(). Era parte de dist/compras/ui.js; migração para TypeScript, 23/12/2026, mesmo código.

export type Relogio = ReturnType<typeof setTimeout> | undefined;
export type Conteudo = Node | string;
export type AoFazer = () => unknown;
export type Controle = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
export type Cores = { cor?: string; corTexto?: string };
export const COR = "#22c55e";
export const COR_TEXTO = "#12672e";
export const ICONES: Record<string, string> = {
  compras: '<path d="M2 3h3l3 13h12l2-10H6M10 21h1m6 0h1"/>',
  estoque: '<path d="M3 6l9-4 9 4v14l-9 3-9-3Z M3 6l9 4 9-4M12 10v13"/>',
  fornecedor: '<path d="M3 21V8l6-4v4l6-4v4l6-4v17ZM7 17h2m4 0h2"/>',
  produto:
    '<path d="M2 3h3l3 13h12l2-10H6M10 21h1m6 0h1"/>' /* carrinho (19/11/2026, Rodrigo): o produto usa o carrinho em toda tela, inclusive na árvore de escolha */,
  agenda: '<path d="M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M9 15l2 2 4-4"/>',
  lista: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  caminhao: '<path d="M2 6h11v10H2zM13 10h4l4 4v2h-8M6 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01"/>',
  conferencia: '<path d="M6 4h12v17H6zM9 2h6v4H9zM9 13l2 2 4-4"/>',
  cadastro:
    '<path d="M12 3c4.4 0 8 1.3 8 3v12c0 1.7-3.6 3-8 3s-8-1.3-8-3V6c0-1.7 3.6-3 8-3ZM4 6c0 1.7 3.6 3 8 3s8-1.3 8-3M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  cotacao:
    '<path d="M12 3v18M7 21h10M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2M2 16l3-8 3 8a4.4 4.4 0 0 1-6 0ZM16 16l3-8 3 8a4.4 4.4 0 0 1-6 0Z"/>',
  raio: '<path d="M13 2 4 14h7l-1 8 9-12h-7Z"/>',
  send: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4Z"/>',
  lancar: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>', // o lápis com o traço: Lançar (Rodrigo, 21/12/2026)
  whatsapp:
    '<path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1"/>',
  email: '<path d="M3 6h18v12H3zM3 7l9 6 9-6"/>',
  sms: '<path d="M4 5h16v11H9l-5 4zM8 10h.01M12 10h.01M16 10h.01"/>',
  voltar: '<path d="m15 5-7 7 7 7"/>',
  lixo: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
};
export const svg = (path: string | undefined) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + path + "</svg>";
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string | null,
  texto?: string | number | null,
): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (texto !== undefined && texto !== null) n.textContent = String(texto);
  return n;
}
export function botao(texto: string, acao: AoFazer, cls = "btn secondary") {
  const b = el("button", cls, texto);
  b.type = "button";
  b.onclick = acao;
  return b;
}
export const dobrar = (s: unknown) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("pt-BR");
export const vazio = (titulo: string, texto?: string) => {
  const v = el("div", "compras-vazio");
  v.append(el("b", null, titulo));
  if (texto) v.append(el("p", null, texto));
  return v;
};
/** Etiqueta de situação (tons: neutro, info, marca, atencao, positivo, negativo). */
export const situacao = (texto: string, tom = "neutro") => el("span", "compras-situacao tom-" + tom, texto);
export const nota = (texto: string) => el("p", "profiles-note", texto);
