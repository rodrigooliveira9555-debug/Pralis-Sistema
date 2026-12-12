// O que a API /api/comandas-creare devolve (servidor/api/src/comandas-creare/comandas-creare.cliente.ts, lista branca do S1).
// A tela só lê: não guarda comanda nem recalcula dinheiro (a diferença comanda × venda vem pronta da API).

export type Aba = "abertas" | "fechadas" | "status4";
export type Situacao = "aberta" | "puxada" | "abandonada" | "conta" | "esquecida" | "fechada" | "cancelada";

export type Comanda = {
  idComanda: number;
  numero: number;
  mesa: number | null;
  status: number;
  situacao: Situacao | string;
  abertaEm: string | null;
  ultimoLancamentoEm: string | null;
  puxadaEm: string | null;
  puxadaAproximada: boolean;
  fechadaEm: string | null;
  segundosAberta: number | null;
  itensValidos: number;
  itensCancelados: number;
  valorTotalCentavos: number;
  valorVendaCentavos: number | null;
  diferencaVendaCentavos: number | null;
  lancadoPor: string | null;
  nomeCliente: string | null;
};

export type ItemComanda = {
  idItem: number;
  produtoCodigo: string | null;
  descricao: string;
  quantidade: number;
  valorTotalCentavos: number;
  funcionario: string | null;
  cancelado: boolean;
  motivoCancelamento: string | null;
  lancadoEm: string | null;
};

export type Evento = { tipo: string; em: string; texto: string };

export type DetalheComanda = Comanda & {
  observacao: string | null;
  vendaCreareId: number | null;
  valorSubtotalCentavos: number;
  valorDescontoCentavos: number;
  itens: ItemComanda[];
  linhaDoTempo: Evento[];
};

export type ListaComandas = { itens: Comanda[]; total: number };

export type Indicadores = {
  retratoEm: string | null;
  abertasAgora: number;
  puxadasAgora: number;
  abandonadas: number;
  contas: number;
  esquecidas: number;
  status4: number;
  valorEmAbertoCentavos: number;
  dia: string | null;
  fechadasNoDia: number;
  valorFechadoNoDiaCentavos: number;
  tempoMedioAbertaSegundos: number | null;
  tempoMedioPuxadaPagaSegundos: number | null;
  diferentesDaVendaNoDia: number;
};

export type Opcoes = { funcionarios: { codigo: string; nome: string }[] };

export type Filtro = { dia: string; situacao: string; funcionario: string; numero: string };
