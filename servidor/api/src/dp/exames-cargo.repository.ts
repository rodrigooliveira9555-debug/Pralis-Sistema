import { and, asc, eq, isNull, ne, sql } from "drizzle-orm";
import { cargoExames, colaboradorExames, colaboradorPostos, postos } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

// Exames por cargo e vencimento do exame (DP bloco 06, 0040). Sempre filtrado pela empresa de quem pergunta.
type Executor = TransacaoBanco | typeof banco;
export type LinhaExamesCargo = typeof cargoExames.$inferSelect;

export async function doEmpresa(empresaId: string) {
  return banco.select().from(cargoExames).where(eq(cargoExames.empresaId, empresaId)).orderBy(asc(cargoExames.cargoChave));
}

export async function doCargo(executor: Executor, empresaId: string, cargoChave: string, travar = false) {
  const consulta = executor
    .select()
    .from(cargoExames)
    .where(and(eq(cargoExames.empresaId, empresaId), eq(cargoExames.cargoChave, cargoChave)))
    .limit(1);
  const [linha] = travar ? await consulta.for("update") : await consulta;
  return linha ?? null;
}

type Campos = Pick<LinhaExamesCargo, "periodicidadeMeses" | "complementares" | "observacao" | "atualizadoPor">;

// Primeira gravação do cargo; false se outro aparelho gravou antes (a tela mandou versão nula, mas a linha já existe).
export async function inserir(tx: TransacaoBanco, empresaId: string, cargoChave: string, campos: Campos) {
  const gravadas = await tx
    .insert(cargoExames)
    .values({ empresaId, cargoChave, ...campos })
    .onConflictDoNothing()
    .returning({ chave: cargoExames.cargoChave });
  return gravadas.length > 0;
}

export async function atualizar(tx: TransacaoBanco, empresaId: string, cargoChave: string, versaoBase: number, campos: Campos) {
  const [linha] = await tx
    .update(cargoExames)
    .set({ ...campos, versao: sql`${cargoExames.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(cargoExames.empresaId, empresaId), eq(cargoExames.cargoChave, cargoChave), eq(cargoExames.versao, versaoBase)))
    .returning();
  return linha ?? null;
}

// Cargo do posto em que a pessoa está hoje (um posto por vez); null se está sem posto.
export async function cargoDaPessoa(executor: Executor, empresaId: string, colaboradorId: string) {
  const [linha] = await executor
    .select({ cargoId: postos.cargoId })
    .from(colaboradorPostos)
    .innerJoin(postos, and(eq(postos.empresaId, colaboradorPostos.empresaId), eq(postos.id, colaboradorPostos.postoId)))
    .where(
      and(eq(colaboradorPostos.empresaId, empresaId), eq(colaboradorPostos.colaboradorId, colaboradorId), isNull(colaboradorPostos.fim))
    )
    .limit(1);
  return linha?.cargoId ?? null;
}

// Exames APTO (não demissionais) de quem está hoje num posto deste cargo: são os que a periodicidade do cargo pode recalcular.
export async function aptosDoCargo(tx: TransacaoBanco, empresaId: string, cargoChave: string) {
  return tx
    .select({
      id: colaboradorExames.id,
      tipo: colaboradorExames.tipo,
      resultado: colaboradorExames.resultado,
      data: colaboradorExames.data,
      venceEm: colaboradorExames.venceEm,
      dadosCifrados: colaboradorExames.dadosCifrados
    })
    .from(colaboradorExames)
    .innerJoin(
      colaboradorPostos,
      and(
        eq(colaboradorPostos.empresaId, colaboradorExames.empresaId),
        eq(colaboradorPostos.colaboradorId, colaboradorExames.colaboradorId),
        isNull(colaboradorPostos.fim)
      )
    )
    .innerJoin(postos, and(eq(postos.empresaId, colaboradorPostos.empresaId), eq(postos.id, colaboradorPostos.postoId)))
    .where(
      and(
        eq(colaboradorExames.empresaId, empresaId),
        eq(postos.cargoId, cargoChave),
        eq(colaboradorExames.resultado, "apto"),
        ne(colaboradorExames.tipo, "demissional")
      )
    )
    .for("update", { of: colaboradorExames });
}

// Só a data de vencimento: não é uma alteração do exame (não muda a versão que a tela de exames usa).
export async function gravarVencimento(tx: TransacaoBanco, empresaId: string, id: string, venceEm: string | null) {
  await tx
    .update(colaboradorExames)
    .set({ venceEm })
    .where(and(eq(colaboradorExames.empresaId, empresaId), eq(colaboradorExames.id, id)));
}
