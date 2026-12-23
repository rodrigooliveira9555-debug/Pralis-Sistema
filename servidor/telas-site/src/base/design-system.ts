// Base do site, área Design System: os tópicos, os Modelos de Tela e a conferência automática (eram dist/acessos/design-system.js,
// ds-modelos.js e ds-conferencia.js). Vira dist/react/base-design-system.js (servidor/scripts/gerar-telas-dp.mjs), no lugar do design-system.js
// no dist/index.html: depois de acessos/modulo.js e compras/ui.js, lidos ao carregar. O resto do site é lido só ao abrir cada tela.
import { ligarConferencia } from "./design-system/conferencia/painel.ts";
import { ligarModelos } from "./design-system/modelos.ts";
import { A, U } from "./design-system/site.ts";
import { ligarTopicos } from "./design-system/topicos.ts";

if (A && U) {
  ligarTopicos();
  ligarModelos();
}
ligarConferencia();
