import { and, asc, eq } from "drizzle-orm";
import { cargos, documentos, horarios, locais, postos } from "@cicluz/db/schema";
import { banco } from "../banco/conexao.ts";

export async function lugaresDaEmpresa(empresaId: string) {
  return banco
    .select({ id: locais.id, paiId: locais.paiId, nivel: locais.nivel, ordem: locais.ordem, nome: locais.nome, sigla: locais.sigla, cor: locais.cor })
    .from(locais)
    .where(eq(locais.empresaId, empresaId))
    .orderBy(asc(locais.nivel), asc(locais.ordem));
}

export async function postosDaEmpresa(empresaId: string) {
  return banco
    .select({
      id: postos.id,
      localId: postos.localId,
      cargoId: postos.cargoId,
      horarioId: postos.horarioId,
      horarioNome: horarios.nome,
      contratacao: postos.contratacao,
      pagamento: postos.pagamento,
      vagasPrevistas: postos.vagasPrevistas
    })
    .from(postos)
    .leftJoin(horarios, and(eq(horarios.empresaId, postos.empresaId), eq(horarios.id, postos.horarioId)))
    .where(eq(postos.empresaId, empresaId))
    .orderBy(asc(postos.localId), asc(postos.id));
}

// Nome dos cargos de referência ("ref:N") pela tabela cargos.
export async function cargosDeReferencia(empresaId: string) {
  return banco.select({ chave: cargos.chave, nome: cargos.nome }).from(cargos).where(and(eq(cargos.empresaId, empresaId), eq(cargos.origem, "referencia")));
}

// Os cargos cadastrados na tela têm id próprio, que a tabela cargos não guarda (ela usa "local:i"): o nome vem do documento.
export async function documentoDeCargos(empresaId: string) {
  const [linha] = await banco
    .select({ valor: documentos.valor })
    .from(documentos)
    .where(and(eq(documentos.empresaId, empresaId), eq(documentos.chave, "cicluz-cargos-v1")));
  return linha?.valor ?? null;
}
