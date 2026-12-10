import { and, asc, eq, isNull, ne, sql } from "drizzle-orm";
import { cargoExames, colaboradorExames, colaboradorPostos, postoExames, postos } from "@cicluz/db/schema";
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

const colunasDoApto = {
  id: colaboradorExames.id,
  tipo: colaboradorExames.tipo,
  resultado: colaboradorExames.resultado,
  data: colaboradorExames.data,
  venceEm: colaboradorExames.venceEm,
  dadosCifrados: colaboradorExames.dadosCifrados
};

// Exames APTO (não demissionais) de quem está hoje num posto deste cargo: são os que a periodicidade do cargo pode recalcular. Fica
// de fora quem está numa vaga com exame próprio para este cargo (0071, P-81: o da vaga substitui o do cargo).
export async function aptosDoCargo(tx: TransacaoBanco, empresaId: string, cargoChave: string) {
  return tx
    .select(colunasDoApto)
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
    .leftJoin(
      postoExames,
      and(eq(postoExames.empresaId, postos.empresaId), eq(postoExames.postoId, postos.id), eq(postoExames.cargoChave, postos.cargoId))
    )
    .where(
      and(
        eq(colaboradorExames.empresaId, empresaId),
        eq(postos.cargoId, cargoChave),
        isNull(postoExames.postoId),
        eq(colaboradorExames.resultado, "apto"),
        ne(colaboradorExames.tipo, "demissional")
      )
    )
    .for("update", { of: colaboradorExames });
}

// ---------- Exames da vaga (0071) ----------
export type LinhaExamesPosto = typeof postoExames.$inferSelect;

export async function postosDaEmpresa(empresaId: string) {
  return banco.select().from(postoExames).where(eq(postoExames.empresaId, empresaId)).orderBy(asc(postoExames.postoId));
}

export async function doPosto(executor: Executor, empresaId: string, postoId: string, travar = false) {
  const consulta = executor
    .select()
    .from(postoExames)
    .where(and(eq(postoExames.empresaId, empresaId), eq(postoExames.postoId, postoId)))
    .limit(1);
  const [linha] = travar ? await consulta.for("update") : await consulta;
  return linha ?? null;
}

type CamposPosto = Campos & { cargoChave: string };

export async function inserirPosto(tx: TransacaoBanco, empresaId: string, postoId: string, campos: CamposPosto) {
  const gravadas = await tx
    .insert(postoExames)
    .values({ empresaId, postoId, ...campos })
    .onConflictDoNothing()
    .returning({ id: postoExames.postoId });
  return gravadas.length > 0;
}

export async function atualizarPosto(tx: TransacaoBanco, empresaId: string, postoId: string, versaoBase: number, campos: CamposPosto) {
  const [linha] = await tx
    .update(postoExames)
    .set({ ...campos, versao: sql`${postoExames.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(postoExames.empresaId, empresaId), eq(postoExames.postoId, postoId), eq(postoExames.versao, versaoBase)))
    .returning();
  return linha ?? null;
}

export async function apagarPosto(tx: TransacaoBanco, empresaId: string, postoId: string, versaoBase: number) {
  const apagadas = await tx
    .delete(postoExames)
    .where(and(eq(postoExames.empresaId, empresaId), eq(postoExames.postoId, postoId), eq(postoExames.versao, versaoBase)))
    .returning({ id: postoExames.postoId });
  return apagadas.length > 0;
}

// Exames APTO (não demissionais) de quem está hoje neste posto: os que o exame da vaga recalcula. `travar` na gravação.
export async function aptosDoPosto(executor: Executor, empresaId: string, postoId: string, travar = false) {
  const consulta = executor
    .select(colunasDoApto)
    .from(colaboradorExames)
    .innerJoin(
      colaboradorPostos,
      and(
        eq(colaboradorPostos.empresaId, colaboradorExames.empresaId),
        eq(colaboradorPostos.colaboradorId, colaboradorExames.colaboradorId),
        isNull(colaboradorPostos.fim)
      )
    )
    .where(
      and(
        eq(colaboradorExames.empresaId, empresaId),
        eq(colaboradorPostos.postoId, postoId),
        eq(colaboradorExames.resultado, "apto"),
        ne(colaboradorExames.tipo, "demissional")
      )
    );
  return travar ? consulta.for("update", { of: colaboradorExames }) : consulta;
}

// Só a data de vencimento: não é uma alteração do exame (não muda a versão que a tela de exames usa).
export async function gravarVencimento(tx: TransacaoBanco, empresaId: string, id: string, venceEm: string | null) {
  await tx
    .update(colaboradorExames)
    .set({ venceEm })
    .where(and(eq(colaboradorExames.empresaId, empresaId), eq(colaboradorExames.id, id)));
}
