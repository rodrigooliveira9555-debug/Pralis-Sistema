import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { ocorrencias } from "@cicluz/db/schema";
import { MapaLoja as M } from "@cicluz/shared";
import { banco } from "../banco/conexao.ts";

// DES - Mapa da Loja (DP bloco 11): as ausências REAIS do dia, lidas das Ocorrências (bloco 08). Os tipos com dias (M.TIPOS_AUSENCIA:
// faltas, suspensão, férias, afastamento, licença, falta legal) que cobrem o dia (data até data + dias − 1) e não foram cancelados.
// Só o tipo e se foi comunicada: o motivo e o dado de saúde não saem daqui.
const TIPOS_AUSENCIA = [...M.TIPOS_AUSENCIA];

export async function ausenciasDoDia(empresaId: string, dia: string) {
  return banco
    .select({ colaboradorId: ocorrencias.colaboradorId, tipo: ocorrencias.tipo, comunicado: ocorrencias.comunicado })
    .from(ocorrencias)
    .where(
      and(
        eq(ocorrencias.empresaId, empresaId),
        inArray(ocorrencias.tipo, TIPOS_AUSENCIA),
        ne(ocorrencias.situacao, "cancelado"),
        sql`${ocorrencias.data} <= ${dia}::date`,
        sql`${ocorrencias.data} + (coalesce(${ocorrencias.dias}, 1) - 1) >= ${dia}::date`
      )
    );
}
