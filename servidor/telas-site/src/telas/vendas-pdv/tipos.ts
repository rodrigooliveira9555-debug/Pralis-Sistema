import type { OpcoesVendasPdv, PaginaVendasPdv, TotaisVendasPdv, VendaPdv } from "@cicluz/shared/vendas-pdv.ts";

// O que a API /api/vendas-pdv devolve (o contrato é o de servidor/shared/src/vendas-pdv.ts) e o estado da tela. A tela só lê: não
// guarda venda e não recalcula dinheiro (fora o ticket médio e a soma das barras por tipo, as mesmas contas da tela antiga, em regras.ts).

export type Opcoes = OpcoesVendasPdv;
export type Totais = TotaisVendasPdv;
export type Venda = VendaPdv;
export type Pdv = OpcoesVendasPdv["pdvs"][number];
export type ListaVendas = Pick<PaginaVendasPdv, "itens" | "total">;

/** O filtro, com os mesmos nomes da tela antiga (window.CicluzVendasPdvDados.estado.filtro) e da consulta à API. */
export type Filtro = {
  dataInicio: string;
  dataFim: string;
  horaInicio: string;
  horaFim: string;
  janelaInicio: string;
  janelaFim: string;
  pdvId: string;
  grupoId: string;
  formaPagamentoId: string;
  turnoId: string;
  status: string;
  produto: string;
};

/** A janela do caixa aplicada à consulta (grupo de vendas escolhido). */
export type Janela = { inicio: string; fim: string; daPrimeiraVenda: boolean; primeiraVenda: string };

/** O total de um PDV ativo no mesmo filtro (Por PDV). */
export type TotalDoPdv = { pdv: Pdv; totais: Totais };

/** Aba do topo: id do PDV ('' = Todos), o rótulo e o nome completo (dica). */
export type AbaPdv = { id: string; rotulo: string; nome: string };

/** Subgrupo de "VND - Grupos de Vendas" com equipamento, ligado ao PDV do Sistema Pralis pelo nome da máquina. */
export type GrupoDeVendas = {
  id: string;
  nome: string;
  computador: string;
  inicio: string;
  fim: string;
  horarioId: string;
  letra: string;
  pdv: Pdv | null;
};

/** Erro de leitura (o mesmo formato do CicluzSync.api da tela antiga). */
export type ErroApi = {
  status?: number;
  /** O código do servidor (ex.: CREDOR_SO_DP). */
  codigo?: string;
  message?: string;
  detalhes?: { mensagem?: string; message?: string }[] | null;
};

/** O estado publicado em window.CicluzVendasPdvDados.estado (groups.js lê opcoes.pdvs). */
export type Estado = {
  filtro: Filtro;
  ordem: "asc" | "desc";
  pagina: number;
  porPagina: number;
  opcoes: Opcoes;
  vendas: ListaVendas;
  totais: Totais | null;
  canceladas: Totais | null;
  porPdv: TotalDoPdv[];
  carregando: boolean;
  erro: string;
  atualizadoEm: Date | null;
  configurada: boolean | null;
  janelaAplicada?: Janela | null;
  primeiraVenda: { chave: string; hora: string };
};
