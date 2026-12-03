import { asc, eq } from "drizzle-orm";
import { horarios } from "@cicluz/db/schema";
import { banco } from "../banco/conexao.ts";

export async function horariosDaEmpresa(empresaId: string) {
  return banco
    .select({
      id: horarios.id,
      nome: horarios.nome,
      sigla: horarios.sigla,
      escala: horarios.escala,
      diasSemana: horarios.diasSemana,
      entrada: horarios.entrada,
      saida: horarios.saida,
      intervaloInicio: horarios.intervaloInicio,
      intervaloMin: horarios.intervaloMin,
      cargaSemanalMin: horarios.cargaSemanalMin,
      porDia: horarios.porDia,
      ativo: horarios.ativo
    })
    .from(horarios)
    .where(eq(horarios.empresaId, empresaId))
    .orderBy(asc(horarios.nome), asc(horarios.id));
}
