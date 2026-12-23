// Base do site, menu principal: a gaveta, o desenho, a busca, a marcação do item escolhido e a rolagem até o grupo aberto. Vira
// dist/react/base-menu.js (servidor/scripts/gerar-telas-dp.mjs), no lugar de mobile-menu.js, marca-luz.js, navigation-layout.js e menu-reveal.js
// (23/12/2026). A ordem é a mesma de antes: a gaveta cria o botão que o desenho posiciona, e a busca entra na barra já montada.
import { acenderLuz } from "./marca/luz.ts";
import { ligarBusca } from "./menu/busca.ts";
import { attachOutline, attachSymbol } from "./menu/feixe.ts";
import { ligarGaveta } from "./menu/gaveta.ts";
import { ligarSelecao, montarMenu } from "./menu/lateral.ts";
import { ligarRevelar } from "./menu/revelar.ts";

ligarGaveta();
acenderLuz();
montarMenu();
Object.assign(window, { CicluzBeam: { attachOutline, attachSymbol } });
ligarBusca();
ligarSelecao();
ligarRevelar();
