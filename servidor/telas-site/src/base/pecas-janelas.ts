// Base do site: a cor das janelas, o Salvar do cabeçalho e a revisão de layout, entre menu-reveal.js e dp/uniformes-cargo-regras.js.
// Vira dist/react/base-pecas-janelas.js. A ordem é a dos antigos <script>: unified-dialogs, header-save e layout-review.
import { ligarEmOrdem } from "./em-ordem.ts";
import { ligarCorDasJanelas } from "./pecas/cor-das-janelas.ts";
import { ligarSalvarNoCabecalho } from "./pecas/salvar-no-cabecalho.ts";
import { ligarRevisaoDeLayout } from "./pecas/revisao-de-layout.ts";

ligarEmOrdem(ligarCorDasJanelas, ligarSalvarNoCabecalho, ligarRevisaoDeLayout);
