import { MapaLoja as M } from "@cicluz/shared";

// DES - Mapa da Loja (DP bloco 11, PROVISÓRIO): de onde vem a presença do dia. Hoje só existe a fonte SIMULADA, porque ainda não há
// batidas de ponto no servidor (o REP-P e o relógio do bloco 10 não foram comprados). Quando o bloco 10 gravar as batidas, entra
// aqui uma fonte "ponto" com a mesma assinatura (lê as batidas de entrada do dia; pode devolver só quem bateu) e `fonteDaPresenca`
// passa a devolvê-la: a tela, o serviço e as regras do mapa não mudam (quem não voltou fica "sem entrada" ou "ainda não é a hora", por
// MapaLoja.marcaSemBatida), e o selo "Dados simulados" some porque a resposta diz fonte = "ponto". A padaria de exemplo continua simulada.

export type PedidoPresenca = {
  empresaId: string;
  dia: string;
  agora: string;
  toleranciaMin: number;
  pessoas: readonly M.EntradaPresenca[];
};
export type Presenca = { id: string; marca: M.MarcaPresenca; batida: string | null };
export type FonteDePresenca = { nome: M.FontePresenca; presencaDoDia(pedido: PedidoPresenca): Promise<Presenca[]> };

export const presencaSimulada: FonteDePresenca = {
  nome: "simulada",
  presencaDoDia: async ({ dia, agora, toleranciaMin, pessoas }) => M.presencaSimulada(dia, agora, toleranciaMin, pessoas)
};

export const fonteDaPresenca = (): FonteDePresenca => presencaSimulada;
