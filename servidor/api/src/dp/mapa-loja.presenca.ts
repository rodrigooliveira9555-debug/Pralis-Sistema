import { MapaLoja as M, Ponto as P } from "@cicluz/shared";
import { banco } from "../banco/conexao.ts";
import * as ponto from "./ponto.repository.ts";

// DES - Mapa da Loja (DP bloco 11): de onde vem a presença do dia. Com ponto do RELÓGIO no dia (arquivo AFD importado que cobre hoje, ou
// batida de hoje), a fonte é "ponto": a primeira batida de hoje de cada pessoa é a entrada. Sem ponto do relógio no dia, a presença é a
// SIMULADA (o exemplo do ponto também é simulado e não entra aqui) e a tela marca o resumo como simulado. A padaria de exemplo continua
// simulada. Com o ponto, quem não bateu é julgado só até onde o arquivo cobre a pessoa (ponto-cobertura.ts: relógio do lugar dela e
// hora em que o arquivo foi gerado): depois disso, ou sem arquivo do relógio da loja dela, fica "ainda não é a hora", nunca "sem entrada".

export type PedidoPresenca = {
  empresaId: string;
  dia: string;
  agora: string;
  toleranciaMin: number;
  pessoas: readonly M.EntradaPresenca[];
  /** O lugar do posto da pessoa e os de cima (para saber que relógio a cobre). */
  lugaresDe: (pessoaId: string) => string[] | null;
};
export type Presenca = { id: string; marca: M.MarcaPresenca; batida: string | null };
export type FonteDePresenca = { nome: M.FontePresenca; presencaDoDia(pedido: PedidoPresenca): Promise<Presenca[]> };

export const presencaSimulada: FonteDePresenca = {
  nome: "simulada",
  presencaDoDia: async ({ dia, agora, toleranciaMin, pessoas }) => M.presencaSimulada(dia, agora, toleranciaMin, pessoas)
};

/** Batidas do relógio de hoje: a primeira batida é a entrada (presente até a entrada + tolerância). Quem não bateu: pela hora até onde
 *  o arquivo cobre a pessoa. */
export const presencaDoPonto: FonteDePresenca = {
  nome: "ponto",
  presencaDoDia: async ({ empresaId, dia, agora, toleranciaMin, pessoas, lugaresDe }) => {
    const [batidas, cadastro, relogios, periodos] = await Promise.all([
      ponto.batidas(banco, empresaId, dia, dia),
      ponto.pessoas(banco, empresaId),
      ponto.relogiosQueCobrem(banco, empresaId),
      ponto.periodosCobertos(banco, empresaId, dia, dia)
    ]);
    const primeira = new Map<string, string>();
    for (const b of batidas) if (b.origem === "relogio" && !primeira.has(b.cpfHash)) primeira.set(b.cpfHash, b.hora.slice(0, 5));
    const hashDe = new Map(cadastro.map((p) => [p.id, p.cpfHash]));
    return pessoas.map(({ id, hoje }): Presenca => {
      const hora = primeira.get(hashDe.get(id) ?? "");
      if (!hora) {
        const c = P.coberturaDoDia(dia, lugaresDe(id), relogios, periodos);
        // "Agora" para julgar a falta de batida: só até onde o arquivo cobre (sem arquivo, nada passou da hora).
        const ate = !c.coberto ? "00:00" : c.ate !== null && c.ate < agora ? c.ate : agora;
        return { id, marca: M.marcaSemBatida(hoje, ate, toleranciaMin), batida: null };
      }
      if (!hoje) return { id, marca: "folga", batida: hora };
      const atrasou = hoje.entrada !== null && M.minutos(hora) > M.minutos(hoje.entrada) + toleranciaMin;
      return { id, marca: atrasou ? "atrasado" : "presente", batida: hora };
    });
  }
};

/** A fonte do dia: o ponto quando o relógio já tem dado de hoje; senão, a simulada. */
export async function fonteDaPresenca(empresaId: string, dia: string): Promise<FonteDePresenca> {
  const relogio = await ponto.diasComRelogio(banco, empresaId, dia, dia);
  return relogio.tem(dia) ? presencaDoPonto : presencaSimulada;
}
