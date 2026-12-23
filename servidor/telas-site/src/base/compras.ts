// Base do site, área Compras: o que era dist/compras/*.js puro e as outras telas (DP, Produção e Agenda inclusive) leem por window. Vira
// dist/react/base-compras.js (servidor/scripts/gerar-telas-dp.mjs). A ordem importa: os dados leem o resumo dos produtos ao carregar.
import { ligarDados } from "./compras/dados.ts";
import { ligarDominio } from "./compras/dominio.ts";
import { ligarProdutos } from "./compras/produtos-api.ts";
import { ligarUnidades } from "./compras/unidades-api.ts";

ligarDominio();
ligarProdutos();
ligarUnidades();
ligarDados();
