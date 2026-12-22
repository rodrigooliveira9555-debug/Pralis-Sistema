import type {
  ContaExtratoTnp,
  ExtratoTnp,
  FaturaExtratoTnp,
  FonteExtrato,
  InvestimentoExtratoTnp,
  LancamentoExtratoTnp,
} from "@cicluz/shared/extrato-tnp.ts";

// O que a API /api/extrato-tnp devolve (o contrato é o de servidor/shared/src/extrato-tnp.ts) e o estado da tela. A tela só lê: o S2 não
// guarda extrato. Dinheiro em CENTAVOS inteiros, como vem da API (entrada positiva, saída negativa).

export type Fonte = FonteExtrato;
export type Dados = ExtratoTnp;
export type Conta = ContaExtratoTnp;
export type Lancamento = LancamentoExtratoTnp;
export type Fatura = FaturaExtratoTnp;
export type Investimento = InvestimentoExtratoTnp;
export type { ErroApi } from "../vendas-pdv/tipos.ts";

/** Os filtros que só refazem a tela (não vão ao servidor). Os valores são o texto do campo ("R$ 12,50"), lido por lerValor. */
export type Filtro = {
  busca: string;
  tipo: "" | "entrada" | "saida";
  operacao: string;
  categoria: string;
  situacao: string;
  valorMin: string;
  valorMax: string;
};

export type Estado = {
  fonte: Fonte;
  /** O período (AAAA-MM-DD), que vai ao servidor; continua o mesmo ao trocar de empresa. */
  desde: string;
  ate: string;
  /** A conta escolhida na aba ("" = Contas, as bancárias somadas), que também vai ao servidor. */
  conta: string;
  filtro: Filtro;
  dados: Dados | null;
  carregando: boolean;
  erro: string;
  /** Se a leitura de cada empresa está ligada no servidor (lido uma vez por empresa). */
  configurado: Partial<Record<Fonte, boolean>>;
  atualizadoEm: Date | null;
};

/** Uma barra da análise: o total (sempre positivo, em centavos) e a quantidade. Sem id ("Outras", "Sem categoria") não filtra. */
export type Grupo = { id: string | null; nome: string; total: number; quantidade: number };
/** Uma aba das contas: o id que vai ao servidor ("" = sem filtro), o texto curto e a dica. */
export type Aba = { id: string; rotulo: string; dica: string };
