// Tema Luz/Sombra: a MESMA chave do botão do site e do app ("cicluz-tema" = "luz" | "sombra").
// Trocar aqui troca lá também.
export const CHAVE_TEMA = "cicluz-tema";

export type Tema = "luz" | "sombra";

export function temaSalvo(): Tema {
  try {
    return localStorage.getItem(CHAVE_TEMA) === "sombra" ? "sombra" : "luz";
  } catch {
    return "luz"; // sem acesso ao armazenamento: tema claro
  }
}

/** Aplica no <html>: o CSS (tema.css) lê data-tema, e color-scheme ajusta os controles nativos. */
export function aplicarTema(tema: Tema): void {
  document.documentElement.dataset["tema"] = tema;
  document.documentElement.style.colorScheme = tema === "sombra" ? "dark" : "light";
}

export function salvarTema(tema: Tema): void {
  aplicarTema(tema);
  try {
    localStorage.setItem(CHAVE_TEMA, tema);
  } catch {
    // sem armazenamento: vale só nesta visita
  }
}
