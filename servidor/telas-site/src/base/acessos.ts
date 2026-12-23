// Base do site, área Acessos: o que era dist/*.js puro e as outras telas (DP inclusive) leem por window. Vira dist/react/base-acessos.js
// (servidor/scripts/gerar-telas-dp.mjs). Peça nova: um arquivo em base/acessos/ que publica os MESMOS nomes de antes, ligado aqui na ordem.
import { ligarHierarquia } from "./acessos/hierarquia.ts";

ligarHierarquia();
