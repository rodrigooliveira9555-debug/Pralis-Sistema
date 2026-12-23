// O tema Luz / Sombra e o botão que o troca (vai na barra de controles do menu, montada em lateral.ts).
import { site } from "./site.ts";

const CHAVE = "cicluz-tema";
const SOL =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/></svg>';
const LUA =
  '<svg class="moon-outline" viewBox="0 0 24 24" aria-hidden="true" style="fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round"><path d="M9.671 3.307A9 9 0 1 0 20.693 14.329C13.1 17.5 6.5 10.9 9.671 3.307Z"/></svg>';

const botao = document.createElement("button");

export function criarBotaoDoTema() {
  botao.type = "button";
  botao.className = "theme-switch";
  botao.innerHTML = '<span class="theme-icon" aria-hidden="true">☾</span><span class="theme-label">Sombra</span>';
  botao.setAttribute("aria-label", "Alternar tema Luz e Sombra");
  botao.onclick = () => site().setTheme(!document.body.classList.contains("dark-theme"));
  return botao;
}

/** O botão mostra o tema para o qual ele leva, não o de agora. */
export function setTheme(escuro: boolean) {
  document.body.classList.toggle("dark-theme", escuro);
  botao.querySelector(".theme-icon")!.innerHTML = escuro ? SOL : LUA;
  botao.querySelector(".theme-label")!.textContent = escuro ? "Luz" : "Sombra";
  botao.title = escuro ? "Ativar tema claro" : "Ativar tema escuro";
  try {
    localStorage.setItem(CHAVE, escuro ? "sombra" : "luz");
  } catch {
    /* sem espaço ou bloqueado: o tema vale só nesta visita */
  }
}

export function temaGuardado() {
  try {
    return localStorage.getItem(CHAVE) === "sombra";
  } catch {
    return false;
  }
}
