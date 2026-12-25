import { and, eq, sql } from "drizzle-orm";
import { camposObrigatorios, camposObrigatoriosHistorico, usuarioAutenticacao } from "@cicluz/db/schema";
import type { CamposObrigatorios } from "@cicluz/shared";
import { banco } from "../banco/conexao.ts";

// Campo obrigatório configurável (P-108, tabelas da 0111). Só SQL: a regra (catálogo, fixo, anexo) está no service e no shared.
type Configuracao = CamposObrigatorios.ConfiguracaoCampo;
export type LinhaConfiguracao = Configuracao & { atualizadoEm: string; atualizadoPorNome: string | null };

/** O que a empresa marcou num formulário, com quem mudou por último. */
export async function listarConfiguracao(empresaId: string, formulario: string): Promise<LinhaConfiguracao[]> {
  const linhas = await banco
    .select({ c: camposObrigatorios, nome: usuarioAutenticacao.name })
    .from(camposObrigatorios)
    .leftJoin(usuarioAutenticacao, eq(usuarioAutenticacao.id, camposObrigatorios.atualizadoPor))
    .where(and(eq(camposObrigatorios.empresaId, empresaId), eq(camposObrigatorios.formulario, formulario)))
    .orderBy(camposObrigatorios.campo);
  return linhas.map(({ c, nome }) => ({
    campo: c.campo,
    obrigatorio: c.obrigatorio,
    anexoObrigatorio: c.anexoObrigatorio,
    atualizadoEm: c.atualizadoEm.toISOString(),
    atualizadoPorNome: nome ?? null
  }));
}

/**
 * Grava os campos pedidos e o histórico SÓ do que mudou, na mesma transação. Campo igual ao gravado não é tocado (rodar 2× não
 * duplica histórico). Um cadeado por empresa e formulário: duas gravações ao mesmo tempo não leem o mesmo "antes".
 * Devolve quantos campos mudaram.
 */
export async function gravarConfiguracao(empresaId: string, formulario: string, usuarioId: string, campos: readonly Configuracao[]): Promise<number> {
  return banco.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${"campos-obrigatorios:" + empresaId + ":" + formulario}, 0))`);
    const atuais = await tx
      .select()
      .from(camposObrigatorios)
      .where(and(eq(camposObrigatorios.empresaId, empresaId), eq(camposObrigatorios.formulario, formulario)));
    const porCampo = new Map(atuais.map((x) => [x.campo, x]));
    const mudaram = campos.filter((x) => {
      const antes = porCampo.get(x.campo);
      return !antes || antes.obrigatorio !== x.obrigatorio || antes.anexoObrigatorio !== x.anexoObrigatorio;
    });
    if (!mudaram.length) return 0;
    const agora = new Date();
    await tx
      .insert(camposObrigatorios)
      .values(
        mudaram.map((x) => ({
          empresaId,
          formulario,
          campo: x.campo,
          obrigatorio: x.obrigatorio,
          anexoObrigatorio: x.anexoObrigatorio,
          atualizadoPor: usuarioId,
          atualizadoEm: agora
        }))
      )
      .onConflictDoUpdate({
        target: [camposObrigatorios.empresaId, camposObrigatorios.formulario, camposObrigatorios.campo],
        set: {
          obrigatorio: sql`excluded.obrigatorio`,
          anexoObrigatorio: sql`excluded.anexo_obrigatorio`,
          atualizadoPor: sql`excluded.atualizado_por`,
          atualizadoEm: sql`excluded.atualizado_em`
        }
      });
    await tx.insert(camposObrigatoriosHistorico).values(
      mudaram.map((x) => {
        const antes = porCampo.get(x.campo);
        return {
          empresaId,
          formulario,
          campo: x.campo,
          obrigatorioAntes: antes?.obrigatorio ?? null,
          obrigatorioDepois: x.obrigatorio,
          anexoAntes: antes?.anexoObrigatorio ?? null,
          anexoDepois: x.anexoObrigatorio,
          alteradoPor: usuarioId,
          alteradoEm: agora
        };
      })
    );
    return mudaram.length;
  });
}
