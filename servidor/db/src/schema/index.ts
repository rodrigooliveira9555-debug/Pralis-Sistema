import * as acessos from "./acessos.ts";
import * as acessosPorTela from "./acessos-por-tela.ts";
import * as agenda from "./agenda.ts";
import * as autenticacao from "./autenticacao.ts";
import * as cadastro from "./cadastro.ts";
import * as documentos from "./documentos.ts";
import * as estrutura from "./estrutura.ts";
import * as financeiro from "./financeiro.ts";
import * as lancamentos from "./lancamentos.ts";
import * as perfis from "./perfis.ts";
import * as produtos from "./produtos.ts";
import * as projecoes from "./projecoes.ts";

export * from "./acessos.ts";
export * from "./acessos-por-tela.ts";
export * from "./agenda.ts";
export * from "./autenticacao.ts";
export * from "./cadastro.ts";
export * from "./documentos.ts";
export * from "./estrutura.ts";
export * from "./financeiro.ts";
export * from "./lancamentos.ts";
export * from "./perfis.ts";
export * from "./produtos.ts";
export * from "./projecoes.ts";

export const schema = { ...acessos, ...acessosPorTela, ...agenda, ...autenticacao, ...cadastro, ...documentos, ...estrutura, ...financeiro, ...lancamentos, ...perfis, ...produtos, ...projecoes };
export type Schema = typeof schema;
