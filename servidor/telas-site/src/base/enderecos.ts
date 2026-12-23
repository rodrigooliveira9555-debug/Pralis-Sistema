// Base do site, endereços das telas: o ÚLTIMO script do index.html (embrulha o openSection que as telas já embrulharam). Vira
// dist/react/base-enderecos.js (servidor/scripts/gerar-telas-dp.mjs), no lugar de rotas.js (23/12/2026).
import { ligarRotas } from "./enderecos/rotas.ts";

ligarRotas();
