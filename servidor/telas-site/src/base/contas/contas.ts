// As contas do cadastro antigo (CNT - Grupos de Contas) guardadas no aparelho: a leitura, a lista inicial de uma vez só e as contas ativas.
import { site, type Detalhes, type Grupos } from "./site.ts";

const CHAVE_GRUPOS = "cicluz-ti-groups-v1";
const CHAVE_DETALHES = "cicluz-ti-account-details-v1";
/** Marca de que a lista inicial já entrou neste aparelho. */
const CHAVE_SEMENTE = "cicluz-ti-contas-seed-v1";
const CONTAS_INICIAIS = [
  "CNT Conta - Caixa Economica",
  "CNT Conta - Caixa Polpança",
  "CNT Conta - Santander",
  "CNT Conta - Safra",
  "CNT Conta - Itau",
  "CNT Conta - Bradesco",
  "CNT Conta - Nubank",
  "CNT Conta - Pagbank",
  "CNT Conta - Stone",
  "CNT Conta - Getnet",
  "CNT Conta - Safrapay",
  "CNT Conta - Fluxo Credito",
  "CNT Conta - Fluxo Debito",
  "CNT Conta - Fluxo Voucher",
  "CNT Conta - Fluxo Pix",
  "CNT Conta - Fluxo Crediario",
  "CNT Conta - Fluxo Cartões",
  "CNT Conta - Cofre Principal",
  "CNT Conta - Cofre Troco",
  "CNT Conta - Fluxo Caixa",
  "CNT Conta - Caixa 1M",
  "CNT Conta - Caixa 1T",
  "CNT Conta - Caixa 2M",
  "CNT Conta - Caixa 2T",
  "CNT Conta - Caixa 3M",
  "CNT Conta - Caixa 3T",
  "CNT Conta - Caixa 4M",
  "CNT Conta - Caixa 4T",
  "CNT Conta - Diretor",
  "CNT Conta - Diretor Operação",
  "CNT Conta - Diretor Financeiro",
  "CNT Conta - Gerencia",
  "CNT Conta - Compras",
  "CNT Conta - Manutenção",
];

function ler<T extends object>(chave: string): T {
  try {
    return JSON.parse(localStorage.getItem(chave) || "{}") as T;
  } catch {
    return {} as T;
  }
}
export const lerGrupos = () => ler<Grupos>(CHAVE_GRUPOS);
export const lerDetalhes = () => ler<Detalhes>(CHAVE_DETALHES);

/** Junta a lista inicial com o que a pessoa já tinha, sem repetir nome (maiúscula e minúscula são iguais). */
export function juntarContas(jaTinha: string[]) {
  const igual = (a: string, b: string) => a.toLocaleLowerCase("pt-BR") === b.toLocaleLowerCase("pt-BR");
  return [...CONTAS_INICIAIS, ...jaTinha.filter((nome) => !CONTAS_INICIAIS.some((x) => igual(x, nome)))];
}

export function semearContas(grupos: Grupos) {
  if (localStorage.getItem(CHAVE_SEMENTE)) return;
  grupos.contas = juntarContas(Array.isArray(grupos.contas) ? grupos.contas : []);
  localStorage.setItem(CHAVE_GRUPOS, JSON.stringify(grupos));
  localStorage.setItem(CHAVE_SEMENTE, "1");
}

/**
 * Contas ativas do cadastro CNT - Grupos de Contas (fonte única: campo Grupo de Contas das taxas e Conta Origem / Destino da Nova
 * Transferência). manter: o nome da conta inativa já escolhida.
 */
export function contasAtivas(manter?: string) {
  const { tiGroups, accountDetails } = site();
  return (tiGroups.contas || []).filter((nome) => accountDetails[nome]?.status !== "INATIVA" || nome === manter);
}
