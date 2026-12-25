import * as acessos from "./acessos.ts";
import * as acessosPorTela from "./acessos-por-tela.ts";
import * as agenda from "./agenda.ts";
import * as auditoria from "./auditoria.ts";
import * as autenticacao from "./autenticacao.ts";
import * as cadastro from "./cadastro.ts";
// Campo obrigatório configurável (P-108, 0111).
import * as camposObrigatorios from "./campos-obrigatorios.ts";
import * as clientes from "./clientes.ts";
import * as compras from "./compras.ts";
import * as conplus from "./conplus.ts";
import * as documentos from "./documentos.ts";
import * as dp from "./dp.ts";
import * as dpAvaliacaoSetor from "./dp-avaliacao-setor.ts";
import * as dpPlanoCargos from "./dp-plano-cargos.ts";
import * as dpTiposExame from "./dp-tipos-exame.ts";
import * as estoqueCascata from "./estoque-cascata.ts";
import * as estrutura from "./estrutura.ts";
import * as fichas from "./fichas.ts";
import * as financeiro from "./financeiro.ts";
import * as lancamentos from "./lancamentos.ts";
// Transferências/Lançamentos: CNT - Transferências (0110).
import * as transferencias from "./transferencias.ts";
import * as convites from "./convites.ts";
import * as ocorrencias from "./ocorrencias.ts";
import * as patrimonio from "./patrimonio.ts";
import * as perfis from "./perfis.ts";
import * as pgr from "./pgr.ts";
import * as ponto from "./ponto.ts";
import * as producaoPedidos from "./producao-pedidos.ts";
import * as produtos from "./produtos.ts";
import * as projecoes from "./projecoes.ts";
import * as uniformes from "./uniformes.ts";
import * as whatsapp from "./whatsapp.ts";
// Compras/Empresa (migração para React, 22/12/2026)
import * as comprasEmpresa from "./compras-empresa.ts";
// fim Compras/Empresa

export * from "./acessos.ts";
export * from "./acessos-por-tela.ts";
export * from "./agenda.ts";
export * from "./auditoria.ts";
export * from "./autenticacao.ts";
export * from "./cadastro.ts";
export * from "./campos-obrigatorios.ts";
export * from "./clientes.ts";
export * from "./compras.ts";
export * from "./conplus.ts";
export * from "./documentos.ts";
export * from "./dp.ts";
export * from "./dp-avaliacao-setor.ts";
export * from "./dp-plano-cargos.ts";
export * from "./dp-tipos-exame.ts";
export * from "./estoque-cascata.ts";
export * from "./estrutura.ts";
export * from "./fichas.ts";
export * from "./financeiro.ts";
export * from "./lancamentos.ts";
// Transferências/Lançamentos
export * from "./transferencias.ts";
export * from "./convites.ts";
export * from "./ocorrencias.ts";
export * from "./patrimonio.ts";
export * from "./perfis.ts";
export * from "./pgr.ts";
export * from "./ponto.ts";
export * from "./producao-pedidos.ts";
export * from "./produtos.ts";
export * from "./projecoes.ts";
export * from "./uniformes.ts";
export * from "./whatsapp.ts";
// Compras/Empresa (migração para React, 22/12/2026)
export * from "./compras-empresa.ts";
// fim Compras/Empresa

export const schema = {
  ...acessos,
  ...acessosPorTela,
  ...agenda,
  ...auditoria,
  ...autenticacao,
  ...cadastro,
  ...camposObrigatorios,
  ...clientes,
  ...compras,
  ...conplus,
  ...convites,
  ...documentos,
  ...dp,
  ...dpAvaliacaoSetor,
  ...dpPlanoCargos,
  ...dpTiposExame,
  ...estoqueCascata,
  ...estrutura,
  ...fichas,
  ...financeiro,
  ...lancamentos, ...transferencias,
  ...ocorrencias,
  ...patrimonio,
  ...perfis,
  ...pgr,
  ...ponto,
  ...producaoPedidos,
  ...produtos,
  ...projecoes,
  ...uniformes,
  ...whatsapp,
  // Compras/Empresa (migração para React, 22/12/2026)
  ...comprasEmpresa,
};
export type Schema = typeof schema;
