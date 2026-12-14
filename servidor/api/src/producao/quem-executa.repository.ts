import { and, eq } from "drizzle-orm";
import { cargos, postos, produtos } from "@cicluz/db/schema";
import { QuemExecuta } from "@cicluz/shared";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

type Executor = TransacaoBanco | typeof banco;

/**
 * Ficha do Produto, Bloco E2: os cargos ligados a cada produto fabricado, com o nível de cada um. Lugares do produto = o setor responsável
 * (Como se pede) e os `lugarIds` do organograma; cargos ligados = os que têm posto (DP) nesses lugares, pelo id (QuemExecuta.cargosLigados).
 * O produto gravado antes, sem `lugarIds`, fica só com o setor responsável (o site também acha lugares pelo nome; aqui o vínculo é só por id).
 */
export async function cargosPorProduto(empresaId: string, executor: Executor = banco): Promise<Record<string, QuemExecuta.CargoParaEtapa[]>> {
  const [fabricados, listaPostos, listaCargos] = await Promise.all([
    executor
      .select({ id: produtos.id, setor: produtos.setorResponsavelId, dados: produtos.dados })
      .from(produtos)
      .where(and(eq(produtos.empresaId, empresaId), eq(produtos.origem, "fabricado"))),
    executor.select({ localId: postos.localId, cargoId: postos.cargoId }).from(postos).where(eq(postos.empresaId, empresaId)).orderBy(postos.id),
    executor
      .select({ chave: cargos.chave, cargoId: cargos.cargoId, nome: cargos.nome, nivel: cargos.nivel })
      .from(cargos)
      .where(eq(cargos.empresaId, empresaId))
      .orderBy(cargos.ordem)
  ]);
  const resultado: Record<string, QuemExecuta.CargoParaEtapa[]> = {};
  for (const p of fabricados) {
    const dados = (p.dados ?? {}) as { lugarIds?: unknown };
    const lugares = Array.isArray(dados.lugarIds) ? dados.lugarIds.filter((x): x is string => typeof x === "string") : [];
    resultado[p.id] = QuemExecuta.cargosLigados([p.setor, ...lugares], listaPostos, listaCargos);
  }
  return resultado;
}
