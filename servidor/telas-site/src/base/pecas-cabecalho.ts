// Base do site: o cabeçalho das telas e os campos, entre agenda-menu.js e mobile-menu.js. Vira dist/react/base-pecas-cabecalho.js.
// A ordem é a dos antigos <script>: sticky-headers, header-normalize, field-validation e date-fields. As telas do DP, carregadas
// depois, leem window.CicluzFieldRules já ao abrir a página.
import { ligarEmOrdem } from "./em-ordem.ts";
import {
  fixarFerramentas,
  medirCabecalho,
  ordenarBotoes,
  recolherBuscas,
  recolherFiltros,
} from "./pecas/cabecalho-fixo.ts";
import { montarFerramentasDeSalarios, padronizarCabecalhos } from "./pecas/cabecalho-padrao.ts";
import { ligarValidacaoDeCampos } from "./pecas/validacao-de-campos.ts";
import { ligarCamposDeData } from "./pecas/campos-de-data.ts";

ligarEmOrdem(
  medirCabecalho,
  fixarFerramentas,
  recolherBuscas,
  ordenarBotoes,
  recolherFiltros,
  padronizarCabecalhos,
  montarFerramentasDeSalarios,
  ligarValidacaoDeCampos,
  ligarCamposDeData,
);
