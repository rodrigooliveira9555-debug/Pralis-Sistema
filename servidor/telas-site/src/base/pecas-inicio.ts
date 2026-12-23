// Base do site, peças que carregam ANTES do script do dist/index.html, que já usa os ícones ao rodar. Vira dist/react/base-pecas-inicio.js.
// A ordem é a dos antigos <script>: icon-search-terms, icon-library-manager, bakery-icons, stepper e doc-capture.
import { ligarEmOrdem } from "./em-ordem.ts";
import { ligarBuscaDeIcones } from "./pecas/busca-de-icones.ts";
import { ligarBibliotecaDeIcones } from "./pecas/biblioteca-de-icones.ts";
import { ligarIconesDaPadaria } from "./pecas/icones-da-padaria.ts";
import { ligarEtapas } from "./pecas/etapas.ts";
import { ligarCapturaDeDocumento } from "./pecas/captura-de-documento.ts";

ligarEmOrdem(ligarBuscaDeIcones, ligarBibliotecaDeIcones, ligarIconesDaPadaria, ligarEtapas, ligarCapturaDeDocumento);
