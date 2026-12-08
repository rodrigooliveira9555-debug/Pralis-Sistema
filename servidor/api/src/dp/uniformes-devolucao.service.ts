import { Uniformes as U } from "@cicluz/shared";
import { valorDoParametro } from "./parametros.service.ts";
import type * as repo from "./uniformes.repository.ts";

// Devolução de uniforme (DP bloco 07c, 0046; Marco, 07/12/2026). As regras do estado, destino e motivo são as do shared
// (uniformes-devolucao.ts), conferidas pelo Zod e pela conferência do lançamento. Aqui fica só o valor SUGERIDO para apuração:
// % do parâmetro do DP vigente na data da devolução × valor de venda da peça × quantidade, arredondado ao centavo. Nunca é desconto:
// o bloqueio sem termo assinado é mostrado na tela e o desconto em folha é do bloco 12, com o contador.
// Corrigir a devolução mantém o % e o valor já gravados enquanto a peça, o estado e a quantidade forem os mesmos (o preço ou o
// parâmetro mudarem depois não altera o que foi sugerido); mudou algum deles, calcula de novo.

type ItemEnvio = U.MovimentoEnvio["itens"][number];

export async function itensDaDevolucao(
  empresaId: string,
  data: string,
  itens: ItemEnvio[],
  t: repo.Tudo,
  antes: { itens: repo.ItemMovimento[] } | null
): Promise<repo.ItemMovimento[]> {
  const venda = new Map(t.pecas.map((p) => [p.pecaId, p.vendaCentavos]));
  const percentuais = new Map<string, number>();
  const percentualDe = async (chave: NonNullable<ReturnType<typeof U.Devolucao.chaveDoPercentual>>) => {
    if (!percentuais.has(chave)) percentuais.set(chave, await valorDoParametro(empresaId, chave, data));
    return percentuais.get(chave)!;
  };
  const resultado: repo.ItemMovimento[] = [];
  for (const i of itens) {
    const base = {
      pecaId: i.pecaId,
      quantidade: i.quantidade,
      valorUnitarioCentavos: null,
      estado: i.estado,
      destino: i.estado === "nao_devolvido" ? null : i.destino,
      motivo: U.Devolucao.pedeMotivo(i.estado) ? i.motivo : null,
      contestacao: U.Devolucao.pedeMotivo(i.estado) ? i.contestacao : null
    };
    const chave = U.Devolucao.chaveDoPercentual(i.estado);
    if (!chave) {
      resultado.push({ ...base, percentualSugerido: null, valorSugeridoCentavos: null });
      continue;
    }
    const anterior = antes?.itens.find((a) => a.pecaId === i.pecaId && a.estado === i.estado && a.quantidade === i.quantidade);
    if (anterior && anterior.percentualSugerido !== null && anterior.percentualSugerido !== undefined) {
      resultado.push({ ...base, percentualSugerido: anterior.percentualSugerido, valorSugeridoCentavos: anterior.valorSugeridoCentavos ?? null });
      continue;
    }
    const percentual = await percentualDe(chave);
    resultado.push({ ...base, percentualSugerido: percentual, valorSugeridoCentavos: U.Devolucao.valorSugerido(venda.get(i.pecaId), i.quantidade, percentual) });
  }
  return resultado;
}
