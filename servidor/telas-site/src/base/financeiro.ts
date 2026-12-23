// Base do site, área financeira, começo da página: os componentes comuns dos cadastros e as marcas de bandeiras e operadoras. Vira
// dist/react/base-financeiro.js. A outra parte carrega mais adiante, porque depende de peças do meio da página:
// financeiro-lancamentos.ts (depois de compras/ui.js).
import { ligarComponentes } from "./financeiro/componentes.ts";
import { ligarMarcas } from "./financeiro/marcas.ts";

ligarComponentes();
ligarMarcas();
