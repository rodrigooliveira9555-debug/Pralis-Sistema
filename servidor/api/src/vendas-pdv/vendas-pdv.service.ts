import type { ConsultaVendasPdv, PerfilSessao, PrimeiraVendaPdvConsulta, TotaisDoCaixaConsulta } from "@cicluz/shared";
import { env } from "../env.ts";
import { exigirPermissao } from "../auth/permissoes.ts";
import { proibido } from "../erros.ts";
import { buscarOpcoes, buscarPrimeiraVenda, buscarTotaisDoCaixa, buscarTotais, buscarVendas, leituraConfigurada } from "./vendas-pdv.cliente.ts";

const SEM_ACESSO = "Você não tem acesso às vendas dos PDVs.";

// O token do S1 é de uma loja só; outra empresa do S2 nunca vê essas vendas.
function exigirEmpresa(perfil: PerfilSessao) {
  // Sem empresa configurada a leitura está desligada (situação diz "não ligada"), não é falta de acesso da pessoa.
  if (env.S1_VENDAS_EMPRESA_ID && perfil.empresa.id !== env.S1_VENDAS_EMPRESA_ID) throw proibido(SEM_ACESSO, "INSUFFICIENT_PERMISSION");
}

// Permissão E empresa.
function exigirAcesso(perfil: PerfilSessao) {
  exigirPermissao(perfil, "vendas_pdv_visualizar", SEM_ACESSO);
  exigirEmpresa(perfil);
}

export async function listarVendas(perfil: PerfilSessao, consulta: ConsultaVendasPdv) {
  exigirAcesso(perfil);
  return buscarVendas(consulta);
}

export async function totaisVendas(perfil: PerfilSessao, consulta: ConsultaVendasPdv) {
  exigirAcesso(perfil);
  return buscarTotais(consulta);
}

export async function opcoesVendas(perfil: PerfilSessao) {
  exigirAcesso(perfil);
  return buscarOpcoes();
}

/** Para a tela decidir entre mostrar o relatório ou o aviso de configuração, sem bater no S1. */
export function situacaoVendas(perfil: PerfilSessao) {
  exigirAcesso(perfil);
  return { configurada: leituraConfigurada() };
}

/**
 * Primeira venda do PDV no dia, para a Abertura do Caixa (P-66 item 1). Quem opera o caixa recebe SÓ o instante dessa venda: a permissão de ver as vendas
 * continua só de quem a tem (hoje o administrador), e nenhum valor, produto ou nome de pessoa sai por aqui.
 */
export async function primeiraVendaDoPdv(perfil: PerfilSessao, consulta: PrimeiraVendaPdvConsulta) {
  exigirPermissao(perfil, ["caixa_operar", "vendas_pdv_visualizar"], "Você não tem acesso à primeira venda do PDV.");
  exigirEmpresa(perfil);
  return buscarPrimeiraVenda(consulta);
}

/** Totais do PDV desde o início das vendas do caixa, para cruzar com a folha no Fechamento (P-66). Mesma permissão estreita da primeira venda; só totais por forma. */
export async function totaisDoCaixa(perfil: PerfilSessao, consulta: TotaisDoCaixaConsulta) {
  exigirPermissao(perfil, ["caixa_operar", "vendas_pdv_visualizar"], "Você não tem acesso aos totais do PDV.");
  exigirEmpresa(perfil);
  return buscarTotaisDoCaixa(consulta);
}
