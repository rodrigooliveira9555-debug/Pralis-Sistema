// Porta de entrada do SITE: só o que a base do site precisa da regra do servidor. Quem usa importa direto (a Discriminação da
// conferência do Modelo de lançamento, servidor/telas-site/src/base/design-system/modelos/itens-da-nota.ts); a cópia
// dist/lancamentos/regras.js saiu em 25/12/2026. A tela mostra a prévia com a MESMA conta que o servidor grava.
export { paraCentavos, jurosCentavos } from "./dinheiro.ts";
export { calcularDiscriminacao } from "./discriminacao.ts";
export { diaNegocio } from "./datas.ts";
export { apiParaDinheiro, campoInvalido, dinheiroParaApi, numeroParaApi } from "./entrada.ts";
