// Endereço antigo do link de cadastro do fornecedor (dist/cadastro-fornecedor.html): a página é React (/novo/cadastro-fornecedor,
// 22/12/2026). Os links já enviados continuam valendo: o token vem depois do "#" e segue junto. Vira dist/react/base-cadastro-fornecedor.js
// (servidor/scripts/gerar-telas-dp.mjs).
location.replace("/novo/cadastro-fornecedor" + location.hash);
