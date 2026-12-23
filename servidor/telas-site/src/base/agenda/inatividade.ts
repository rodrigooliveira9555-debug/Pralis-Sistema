import { minhaConfig } from "./dados.ts";
import { site } from "./site.ts";

// Sair do sistema depois do tempo parado. Padrão de 15 minutos no sistema todo (P-46 item 4); posto do caixa não sai. O site sai sozinho e,
// enquanto a pessoa mexe, avisa o servidor a cada minuto (as atualizações automáticas não contam como uso lá).

let limiteMs = 0;
let saida: ReturnType<typeof setTimeout> | undefined;
let avisoSaida: ReturnType<typeof setTimeout> | undefined;
let ultimo = 0;
let ultimoSinal = Date.now();

function sair() {
  const b = document.querySelector<HTMLElement>('[aria-label="Sair do sistema"]');
  if (b) b.click();
  else location.href = "entrar.html?sair=1";
}

function mexeu() {
  const agora = Date.now();
  if (agora - ultimo < 2000) return; // não refaz o relógio a cada movimento
  ultimo = agora;
  const api = site().CicluzSync?.api;
  if (agora - ultimoSinal > 60000 && api) {
    ultimoSinal = agora;
    api("/sessao").catch(() => undefined);
  }
  if (!limiteMs) return;
  clearTimeout(saida);
  clearTimeout(avisoSaida);
  if (limiteMs > 60000)
    avisoSaida = setTimeout(
      () => site().CicluzComprasUI.avisar("Você vai sair do sistema em 1 minuto por falta de uso."),
      limiteMs - 60000,
    );
  saida = setTimeout(sair, limiteMs);
}

export async function ligarInatividade() {
  for (const gesto of ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"])
    window.addEventListener(gesto, mexeu, { passive: true, capture: true });
  const r = await minhaConfig();
  if (r.dados?.inatividadeEfetivaMinutos) limiteMs = r.dados.inatividadeEfetivaMinutos * 60000;
  mexeu();
}
