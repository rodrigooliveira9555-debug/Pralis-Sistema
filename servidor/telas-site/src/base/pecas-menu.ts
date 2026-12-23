// Base do site: menus, cores e botões, entre location-tree.js e agenda-menu.js. Vira dist/react/base-pecas-menu.js.
// A ordem é a dos antigos <script>: menu-order, shared-colors, ui-standards e desenvolvimento-menu.
import { ligarEmOrdem } from "./em-ordem.ts";
import { ligarOrdemDoMenu } from "./pecas/ordem-do-menu.ts";
import { ligarCoresUsadas } from "./pecas/cores-usadas.ts";
import { marcarSalvarECancelar, unirExpandirERecolher } from "./pecas/botoes-padrao.ts";
import { ligarMenuDesenvolvimento } from "./pecas/menu-desenvolvimento.ts";

ligarEmOrdem(
  ligarOrdemDoMenu,
  ligarCoresUsadas,
  marcarSalvarECancelar,
  unirExpandirERecolher,
  ligarMenuDesenvolvimento,
);
