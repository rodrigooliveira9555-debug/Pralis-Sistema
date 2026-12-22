import { and, asc, eq, sql } from "drizzle-orm";
import { cargoExames, documentos, dpTiposExame, postoExames } from "@cicluz/db/schema";
import type { banco, TransacaoBanco } from "../banco/conexao.ts";

// Tipos de exame (0093). Sempre filtrado pela empresa de quem pergunta.
type Executor = TransacaoBanco | typeof banco;
export type LinhaTipoExame = typeof dpTiposExame.$inferSelect;

// Uma importação da lista antiga por vez (duas telas abertas juntas na primeira leitura).
export async function travar(tx: TransacaoBanco, empresaId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"dp-tipos-exame:" + empresaId}))`);
}

export async function daEmpresa(executor: Executor, empresaId: string) {
  return executor.select().from(dpTiposExame).where(eq(dpTiposExame.empresaId, empresaId)).orderBy(asc(dpTiposExame.nome));
}

export async function tipo(tx: TransacaoBanco, empresaId: string, id: string) {
  const [linha] = await tx
    .select()
    .from(dpTiposExame)
    .where(and(eq(dpTiposExame.empresaId, empresaId), eq(dpTiposExame.id, id)))
    .limit(1)
    .for("update");
  return linha ?? null;
}

export async function mesmoNome(tx: TransacaoBanco, empresaId: string, nomeChave: string) {
  const [linha] = await tx
    .select({ id: dpTiposExame.id, ativo: dpTiposExame.ativo })
    .from(dpTiposExame)
    .where(and(eq(dpTiposExame.empresaId, empresaId), eq(dpTiposExame.nomeChave, nomeChave)))
    .limit(1);
  return linha ?? null;
}

type Campos = Pick<LinhaTipoExame, "nome" | "nomeChave" | "codigoEsocial" | "preparatorio" | "prestadorId" | "ativo" | "atualizadoPor">;

export async function inserir(tx: TransacaoBanco, empresaId: string, campos: Campos) {
  const [linha] = await tx.insert(dpTiposExame).values({ empresaId, grupo: "complementar", ...campos }).returning();
  return linha!;
}

export async function importar(
  tx: TransacaoBanco,
  empresaId: string,
  atualizadoPor: string,
  tipos: Pick<LinhaTipoExame, "nome" | "nomeChave" | "grupo">[]
) {
  await tx.insert(dpTiposExame).values(tipos.map((t) => ({ empresaId, atualizadoPor, ...t })));
}

// null se outro aparelho gravou antes (a versão do banco já não é a da tela).
export async function atualizar(tx: TransacaoBanco, empresaId: string, id: string, versaoBase: number, campos: Campos) {
  const [linha] = await tx
    .update(dpTiposExame)
    .set({ ...campos, versao: sql`${dpTiposExame.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(dpTiposExame.empresaId, empresaId), eq(dpTiposExame.id, id), eq(dpTiposExame.versao, versaoBase)))
    .returning();
  return linha ?? null;
}

// A lista de complementares que era um documento do site; o documento fica guardado como está.
export async function listaAntiga(executor: Executor, empresaId: string) {
  const [linha] = await executor
    .select({ valor: documentos.valor })
    .from(documentos)
    .where(and(eq(documentos.empresaId, empresaId), eq(documentos.chave, "cicluz-exames-complementares-v1")));
  return linha?.valor ?? null;
}

// ---------- Onde cada exame é sugerido (cargos e vagas guardam o nome) ----------
export async function dosCargos(executor: Executor, empresaId: string, travarLinhas = false) {
  const consulta = executor
    .select({ chave: cargoExames.cargoChave, complementares: cargoExames.complementares })
    .from(cargoExames)
    .where(eq(cargoExames.empresaId, empresaId))
    .orderBy(asc(cargoExames.cargoChave));
  return travarLinhas ? consulta.for("update") : consulta;
}

export async function dasVagas(executor: Executor, empresaId: string, travarLinhas = false) {
  const consulta = executor
    .select({ chave: postoExames.postoId, complementares: postoExames.complementares })
    .from(postoExames)
    .where(eq(postoExames.empresaId, empresaId))
    .orderBy(asc(postoExames.postoId));
  return travarLinhas ? consulta.for("update") : consulta;
}

// A versão sobe: quem está com o cargo aberto na tela recebe o aviso de que mudou, em vez de gravar o nome antigo por cima.
export async function gravarDoCargo(tx: TransacaoBanco, empresaId: string, cargoChave: string, complementares: string[], atualizadoPor: string) {
  await tx
    .update(cargoExames)
    .set({ complementares, atualizadoPor, versao: sql`${cargoExames.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(cargoExames.empresaId, empresaId), eq(cargoExames.cargoChave, cargoChave)));
}

export async function gravarDaVaga(tx: TransacaoBanco, empresaId: string, postoId: string, complementares: string[], atualizadoPor: string) {
  await tx
    .update(postoExames)
    .set({ complementares, atualizadoPor, versao: sql`${postoExames.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(postoExames.empresaId, empresaId), eq(postoExames.postoId, postoId)));
}
