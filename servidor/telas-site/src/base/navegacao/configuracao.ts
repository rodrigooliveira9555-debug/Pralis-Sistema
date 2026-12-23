// A tela "Configurar …" (#config-view). DES - Área / Setor embrulha showConfig (dp/react/telas-dp.js) e abre a tela dela.
import { MENU_PESSOAS, menuBack, menuCrumb } from "./secoes.ts";
import { mostrarTela, porId, site } from "./site.ts";
import { addShortcuts } from "./voltar.ts";

/** O submenu de onde a tela foi aberta: é para lá que o Voltar leva. */
let origem = "TI";

export function showConfig(tipo: string, pai: string) {
  origem = pai;
  mostrarTela("config-view");
  porId("config-title").textContent = "Configurar " + tipo;
  porId("config-name-label").firstChild!.textContent = "Nome de " + tipo;
  porId("crumb").textContent = site().rotuloMenu(menuCrumb(MENU_PESSOAS, pai, tipo));
}

export function ligarConfiguracao() {
  addShortcuts("config-view", () => menuBack(MENU_PESSOAS, origem)());
}
