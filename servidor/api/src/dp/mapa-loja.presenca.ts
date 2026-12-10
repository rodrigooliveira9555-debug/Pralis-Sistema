import { MapaLoja as M } from "@cicluz/shared";
import { banco } from "../banco/conexao.ts";
import * as ponto from "./ponto.repository.ts";

// DES - Mapa da Loja (DP bloco 11): de onde vem a presença do dia. Com ponto do RELÓGIO no dia (arquivo AFD importado que cobre hoje, ou
// batida de hoje), a fonte é "ponto": a primeira batida de hoje de cada pessoa é a entrada. Sem ponto do relógio no dia, a presença é a
// SIMULADA (o exemplo do ponto também é simulado e não entra aqui) e a tela marca o resumo como simulado. Quem a fonte não devolve fica
// "sem entrada" ou "ainda não é a hora" (MapaLoja.marcaSemBatida). A padaria de exemplo continua simulada.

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

/** Batidas do relógio de hoje: devolve só quem bateu, com a primeira batida como entrada (presente até a entrada + tolerância). */
export const presencaDoPonto: FonteDePresenca = {
  nome: "ponto",
  presencaDoDia: async ({ empresaId, dia, toleranciaMin, pessoas }) => {
    const [batidas, cadastro] = await Promise.all([ponto.batidas(banco, empresaId, dia, dia), ponto.pessoas(banco, empresaId)]);
    const primeira = new Map<string, string>();
    for (const b of batidas) if (b.origem === "relogio" && !primeira.has(b.cpfHash)) primeira.set(b.cpfHash, b.hora.slice(0, 5));
    const hashDe = new Map(cadastro.map((p) => [p.id, p.cpfHash]));
    return pessoas.flatMap(({ id, hoje }): Presenca[] => {
      const hora = primeira.get(hashDe.get(id) ?? "");
      if (!hora) return [];
      if (!hoje) return [{ id, marca: "folga", batida: hora }];
      const atrasou = hoje.entrada !== null && M.minutos(hora) > M.minutos(hoje.entrada) + toleranciaMin;
      return [{ id, marca: atrasou ? "atrasado" : "presente", batida: hora }];
    });
  }
};

/** A fonte do dia: o ponto quando o relógio já tem dado de hoje; senão, a simulada. */
export async function fonteDaPresenca(empresaId: string, dia: string): Promise<FonteDePresenca> {
  const relogio = await ponto.diasComRelogio(banco, empresaId, dia, dia);
  return relogio.tem(dia) ? presencaDoPonto : presencaSimulada;
}
