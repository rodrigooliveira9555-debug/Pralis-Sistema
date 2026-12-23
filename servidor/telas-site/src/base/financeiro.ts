// Base do site, área financeira, começo da página: os componentes comuns dos cadastros e as marcas de bandeiras e operadoras. Vira
// dist/react/base-financeiro.js. As outras duas partes carregam mais adiante, porque dependem de peças do meio da página:
// financeiro-referencias.ts (depois de uniforms.js) e financeiro-lancamentos.ts (depois de compras/ui.js).
import { ligarComponentes } from "./financeiro/componentes.ts";
import { ligarMarcas } from "./financeiro/marcas.ts";

ligarComponentes();
ligarMarcas();
