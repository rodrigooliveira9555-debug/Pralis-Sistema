/*
 * Caixa — as formas do estado da demonstração (o mesmo objeto que as telas leem em window.CicluzCaixa.estado). Dinheiro em CENTAVOS
 * inteiros. As telas acrescentam campos ao estado (é um objeto comum, mudado no lugar, como no JavaScript de antes): por isso cada forma
 * aceita campos a mais.
 */

import type { Gerentes } from "./gerente-regras.ts";
import type { TotaisDaCasca } from "./totais-pdv-regras.ts";

type Aberto = { [campo: string]: unknown };

export type Conta = Aberto & {
  id: string;
  nome: string;
  tipo: "cofre" | "caixa" | string;
  inicial: number;
  pdv?: string;
  turno?: string;
};

export type Recusa = {
  motivo: string;
  contado: number;
  especie: number;
  moedas: number;
  lacre: string;
  por: string;
  em: string;
  encerrou: boolean;
};

export type Transferencia = Aberto & {
  id: string;
  data?: string;
  tipo: "malote" | "sem_lacre" | "sangria" | "retorno_final" | "comum" | string;
  origem: string;
  destino: string;
  valor: number;
  especie: number;
  moedas: number;
  valorRecebido: number | null;
  lacre: string;
  lacreFechamento?: string;
  bolsas?: string[];
  situacao: "pendente" | "recebida" | "divergente" | "cancelada" | string;
  caixaId: string | null;
  caixaRotulo?: string;
  criadoPor: string;
  criadoEm: string;
  observacao: string;
  recusas?: Recusa[];
};

export type Lacre = Aberto & {
  numero: string;
  tipo: string;
  transferenciaId: string;
  situacao: string;
};
export type Lancamento = Aberto & {
  contaId: string;
  tipo: string;
  valor: number;
  ref: string;
};

/** [produto, quantidade, unitário em centavos] */
export type ItemVendido = [string, number, number];
/** [forma, centavos] */
export type FormaPaga = [string, number];
/** [minuto depois da abertura, forma (ou formas), itens] */
export type VendaSemente = [number, string | FormaPaga[], ItemVendido[]];
export type Venda = Aberto & {
  id: string;
  hora: string;
  valor: number;
  itens: ItemVendido[];
  formas: FormaPaga[];
  descricao: string;
};
export type Canceladas = Aberto & {
  min: number;
  id: string;
  forma: string;
  autorizadoPor: string;
  motivo: string;
  justificativa: string;
  itens: ItemVendido[];
};
export type Comanda = {
  numero: number | string;
  pdv: string;
  inicio: number;
  fim: number | null;
};

export type Saida = Aberto & {
  id: string;
  tipo: string;
  valor: number;
  descricao: string;
  forma: "dinheiro" | "outra" | string;
  hora: string;
  por: string;
  correcoes?: {
    de: { tipo: string; valor: number; descricao: string; forma: string };
    por: string;
    em: string;
  }[];
  cancelada?: { por: string; em: string };
};

export type Turno = Aberto & {
  pdvLigado: boolean;
  parada: unknown;
  paradas: Aberto[];
  vendas: Venda[];
  semCaixa: Venda[];
  saidas: Saida[];
  comandas: Comanda[];
  canceladas: (Canceladas & {
    hora: string;
    valor: number;
    descricao: string;
  })[];
};

/** O que a Abertura manda ao abrir o caixa (o motor acrescenta o caixaId). */
export type DadosDaAbertura = Aberto & {
  maloteId: string;
  contaId: string;
  pdv: string;
  turno: string;
  responsavel: string;
  valorInicial: number;
  abertoEm: string;
  lacreFechamento: string;
  maquininhaId?: string;
  maquininha?: string;
  divergencia?: number;
  codigo?: string;
  grupoId?: string;
  grupoNome?: string;
  subgrupoNome?: string;
  usuarioId?: string;
  colaboradorId?: string;
  supervisor?: string;
  pelaPrimeiraVenda?: boolean;
  aCegas?: boolean;
};
export type Abertura = DadosDaAbertura & { caixaId: string };

export type ItemDaMaquininha = Aberto & {
  id?: string | undefined;
  rotulo?: string | undefined;
  comprovante: unknown;
  valores: Record<string, string> | null;
  desde?: string;
  motivo?: string;
};

/** Uma correção da contagem: a primeira contagem fica no histórico. */
export type CorrecaoDaContagem = {
  de: number;
  para: number;
  justificativa: string;
};

export type Fechamento = Aberto & {
  etapa: number;
  gerente: string;
  gerenteId?: string;
  gerenteOk: boolean;
  corte: string;
  contagem: {
    especie: string;
    moedas: string;
    registrada: null | {
      total: number;
      especie: number;
      moedas: number;
      esperado: number;
      diferenca: number;
      correcoes: CorrecaoDaContagem[];
      em?: string;
    };
  };
  folha: {
    anexo: unknown;
    campos: Record<string, string> | null;
    travados: boolean;
    correcao: string;
    periodoDe: string;
  };
  relatorioGerado: boolean;
  maq: { itens: ItemDaMaquininha[] };
  folhaFechamento: unknown;
  lacre: string;
  observacao: string;
  resultado: Fechado | null;
  quebraAceita?: { valor: number; em: string; por?: string };
  /** Os totais do PDV lidos da API ao gerar o relatório (null na demonstração, com a API fora do ar). */
  totaisApi?: { totais: TotaisDaCasca | null; fonte: string; em: string };
  /** O que o organograma respondeu sobre o gerente responsável. */
  gerenteBusca?: Gerentes;
  gerenteMotivoOriginal?: string;
  gerentePorAdministrador?: boolean;
};

/** Um caixa fechado (os de "ontem" e os desta sessão): o retrato que os Fechamentos de Caixa e a Tesouraria leem. */
export type Fechado = Aberto & {
  id: string;
  data: string;
  pdv: string;
  turno: string;
  contaId: string;
  operador: string;
  abertura: string;
  fechamento: string;
  entradas: number;
  transfEntrada: number;
  transfSaida: number;
  esperado: number;
  contado: number;
  diferenca: number;
  conferencias: {
    resultado: string;
    observacao?: string;
    por?: string;
    em?: string;
  }[];
  operadorId?: string;
  operadorColaboradorId?: string;
  quebraAceita?: { por: string; em: string; despesaId: string };
  codigo?: string;
  grupo?: string;
  subgrupo?: string;
  fechadoPor: string;
  supervisor?: string | undefined;
  lacreFechamento: string;
  lacreReservado: string;
  observacao: string;
  retornoId: string | null;
  anexos: { folha: number; creare: number; comprovantes: number };
  contagem: {
    especie: number;
    moedas: number;
    total: number;
    correcoes: CorrecaoDaContagem[];
  };
  folha: { campos: Record<string, string>; correcao: string };
  maquininha: Record<string, string>;
  maquininhas?: {
    rotulo?: string | undefined;
    desde: string;
    motivo: string;
    valores: Record<string, string>;
  }[];
  pdvForma: Record<string, number>;
  paradas: { [campo: string]: unknown }[];
  canceladas: number;
  pelaPrimeiraVenda?: boolean;
  saidas?: Saida[];
  periodoFolha?: string;
  desta_sessao?: boolean;
};

export type CaixaFicticio = Aberto & {
  id: string;
  pdv: string;
  turno: string;
  contaId: string;
  operador: string;
  abertura: string;
  entradas: number;
  transfEntrada: number;
  transfSaida: number;
  saldo: number;
  situacao: string;
  ficticio: boolean;
};

export type Mensagem = Aberto & {
  encerrada?: boolean;
  validade?: string;
  alvoTipo: "empresa" | "pdvs" | string;
  pdvs: string[];
  entregas: { operador: string; pdv: string; situacao: string }[];
};

export type EstadoDoCaixa = {
  perfil: string;
  status: "fechado" | "aberto" | "em_fechamento" | string;
  abertura: Abertura | null;
  turno: Turno | null;
  fechamento: Fechamento | null;
  contas: Conta[];
  transferencias: Transferencia[];
  lacres: Lacre[];
  lancamentos: Lancamento[];
  fechamentos: Fechado[];
  caixasFicticios: CaixaFicticio[];
  mensagens: Mensagem[];
  notificacoes: Aberto[];
  quebras: Aberto[];
  despesasColaborador: Aberto[];
  alertasComandas: Aberto[];
  [campo: string]: unknown;
};
