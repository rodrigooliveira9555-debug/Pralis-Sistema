// Rotas das telas novas, pelo endereço (/novo/<tela>). Sem biblioteca de rotas enquanto houver poucas
// telas: uma tabela e o histórico do navegador bastam.

export const BASE = "/novo/";

/** Nome da tela a partir do caminho: "/novo/" → "", "/novo/tipos-processo/" → "tipos-processo". */
export function rotaDoCaminho(caminho: string): string {
  if (!caminho.startsWith(BASE)) return "";
  return caminho.slice(BASE.length).replace(/\/+$/, "").split("/")[0] ?? "";
}

/**
 * Para onde o "Voltar ao sistema" leva. Só aceita caminho do próprio site (começa com uma barra e não
 * com duas): um endereço de fora no ?volta= não pode virar um link para outro domínio.
 */
export function voltaSegura(valor: string | null | undefined): string {
  if (!valor || !valor.startsWith("/") || valor.startsWith("//") || valor.includes("\\")) return "/index.html";
  return valor;
}

export function irPara(rota: string): void {
  window.history.pushState(null, "", BASE + rota);
  window.dispatchEvent(new PopStateEvent("popstate"));
}
