import type { DadosCartoes, FonteCartoes, VendaCartao } from "@cicluz/shared/cartoes.ts";

// O que a API /api/cartoes devolve (o contrato é o de servidor/shared/src/cartoes.ts) e o estado da tela. A tela só lê: não guarda venda.
// Dinheiro em CENTAVOS inteiros, como vem da API.

export type Fonte = FonteCartoes;
export type Dados = DadosCartoes;
export type Venda = VendaCartao;
export type Contestacao = DadosCartoes["contestacoes"][number];
export type Alerta = DadosCartoes["alertas"][number];
export type { ErroApi } from "../vendas-pdv/tipos.ts";

/** Os filtros que só refazem a tela (não vão ao servidor): a maquininha (aba), forma, bandeira, situação e a busca. */
export type Filtro = { serie: string; forma: string; bandeira: string; situacao: string; busca: string };

export type Estado = {
  fonte: Fonte;
  /** O período (AAAA-MM-DD), a única coisa que vai ao servidor; continua o mesmo ao trocar de negócio. */
  desde: string;
  ate: string;
  filtro: Filtro;
  pagina: number;
  porPagina: number;
  dados: Dados | null;
  carregando: boolean;
  erro: string;
  atualizadoEm: Date | null;
  /** Se a leitura de cada negócio está ligada no servidor (lido uma vez por negócio). */
  configurado: Partial<Record<Fonte, boolean>>;
};

/** Uma barra (por maquininha, forma ou bandeira): o total aprovado em centavos e a quantidade. */
export type Grupo = { id: string; nome: string; total: number; quantidade: number };
/** Uma opção de filtro com a quantidade de vendas no período. */
export type Opcao = { id: string; nome: string; quantidade: number };
