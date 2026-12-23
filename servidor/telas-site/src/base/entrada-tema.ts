// Aplica o tema Luz/Sombra escolhido no menu do site antes de a tela de entrada aparecer. Vira dist/react/base-entrada-tema.js, no <head> de
// dist/entrar.html, no lugar de entrar-tema.js.
try {
  if (localStorage.getItem("cicluz-tema") === "sombra") {
    document.documentElement.classList.add("tema-sombra");
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#151419");
  }
} catch {
  /* sem acesso ao armazenamento: fica no tema claro */
}
