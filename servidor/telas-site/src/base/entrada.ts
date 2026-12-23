// Tela de entrada (dist/entrar.html). Vira dist/react/base-entrada.js (servidor/scripts/gerar-telas-dp.mjs), no lugar de cicluz-sync.js,
// marca-luz.js, entrar-luz.js e entrar.js (23/12/2026). O tema vem antes, no <head>: entrada-tema.ts.
import { ligarLuzDaEntrada } from "./entrada/luz.ts";
import { ligarEntrada } from "./entrada/tela.ts";

// A luz é enfeite: se falhar, a pessoa ainda entra.
try {
  ligarLuzDaEntrada();
} catch (erro) {
  console.warn("[entrada] luz da marca", erro);
}
ligarEntrada();
