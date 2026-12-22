import { and, asc, eq, inArray } from "drizzle-orm";
import { perfilCaracteristicas, perfilPessoas, perfisUsuarios } from "@cicluz/db/schema";
import {
  AgendaRegras as R,
  type CaracteristicasPerfil,
  type PerfilPessoaEnvio,
  type PerfilSessao,
  type PerfisResposta,
  type QuestionarioPerfilEnvio,
  type SugestaoPerfilResposta
} from "@cicluz/shared";
import { tem } from "../auth/permissoes.ts";
import { banco } from "../banco/conexao.ts";
import { ErroDominio, proibido } from "../erros.ts";

// Perfis comportamentais (0019, P-67). Seis traços fixos (regras.ts); as características são da empresa; cada pessoa tem um
// nível de 0 a 5 por traço e as características que tem. Muda: o administrador e quem gerencia pessoas (adotado em 30/11/2026,
// confirmar com o Rodrigo). O perfil de uma pessoa é dado pessoal: quem não edita vê só o próprio; a Agenda recebe só a nota
// de quem combina (sugestao), nunca o perfil dos outros.

const podeEditar = (perfil: PerfilSessao) => perfil.papel === "administrador" || tem(perfil, "pessoas_editar");
const semAcesso = () => proibido("Mudar perfis comportamentais é do administrador ou de quem gerencia pessoas.", "PERFIS_SEM_ACESSO");
const invalido = (msg: string) => new ErroDominio(msg, 400, "PERFIS_INVALIDO");

const niveisDe = (v: unknown): Record<string, number> => {
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  return Object.fromEntries(R.TRACOS_PERFIL.map((t) => [t.id, Math.max(0, Math.min(5, Number(o[t.id]) || 0))]));
};

async function lerCaracteristicas(empresaId: string) {
  return banco.select().from(perfilCaracteristicas).where(eq(perfilCaracteristicas.empresaId, empresaId)).orderBy(asc(perfilCaracteristicas.ordem));
}

export async function listar(perfil: PerfilSessao): Promise<PerfisResposta> {
  const empresaId = perfil.empresa.id;
  const editor = podeEditar(perfil);
  const [cs, contas, perfis] = await Promise.all([
    lerCaracteristicas(empresaId),
    banco
      .select({ id: perfisUsuarios.usuarioId, nome: perfisUsuarios.nome, ativo: perfisUsuarios.ativo, postoPdv: perfisUsuarios.postoPdv })
      .from(perfisUsuarios)
      .where(eq(perfisUsuarios.empresaId, empresaId))
      .orderBy(asc(perfisUsuarios.nome)),
    banco.select().from(perfilPessoas).where(eq(perfilPessoas.empresaId, empresaId))
  ]);
  // Pessoas: contas ativas de gente (o posto do caixa não é pessoa). Quem não edita vê só a própria.
  const pessoas = contas
    .filter((c) => c.ativo && c.postoPdv === null && (editor || c.id === perfil.usuarioId))
    .map((c) => {
      const p = perfis.find((x) => x.usuarioId === c.id);
      return {
        usuarioId: c.id, nome: c.nome, niveis: niveisDe(p?.niveis), caracteristicaIds: p?.caracteristicaIds ?? [], atualizadoEm: p ? p.atualizadoEm.toISOString() : "",
        origem: p?.origem ?? "", respondidoEm: p?.respondidoEm ? p.respondidoEm.toISOString() : "", respostas: (p?.respostas ?? {}) as Record<string, number>
      };
    });
  return {
    podeEditar: editor,
    caracteristicas: cs.map((c) => ({ id: c.id, traco: c.traco, nome: c.nome, descricao: c.descricao, ativa: c.ativa, ordem: c.ordem })),
    pessoas
  };
}

/** Grava a lista inteira das características. A que não veio fica inativa (uma atividade ou pessoa pode usar): nada se apaga. */
export async function salvarCaracteristicas(perfil: PerfilSessao, e: CaracteristicasPerfil) {
  if (!podeEditar(perfil)) throw semAcesso();
  const empresaId = perfil.empresa.id;
  const ids = e.caracteristicas.map((c) => c.id);
  if (new Set(ids).size !== ids.length) throw invalido("Há duas características com o mesmo id.");
  const nomes = e.caracteristicas.map((c) => c.traco + "|" + c.nome.trim().toLocaleLowerCase("pt-BR"));
  if (new Set(nomes).size !== nomes.length) throw invalido("Há duas características com o mesmo nome no mesmo traço.");
  await banco.transaction(async (tx) => {
    const atuais = await tx.select().from(perfilCaracteristicas).where(eq(perfilCaracteristicas.empresaId, empresaId));
    const agora = new Date();
    for (const [ordem, c] of e.caracteristicas.entries()) {
      const antes = atuais.find((x) => x.id === c.id);
      if (antes && antes.traco !== c.traco) throw invalido(`A característica "${antes.nome}" não muda de traço; crie outra.`);
      await tx
        .insert(perfilCaracteristicas)
        .values({ empresaId, id: c.id, traco: c.traco, nome: c.nome.trim(), descricao: c.descricao, ativa: c.ativa, ordem, atualizadoPor: perfil.usuarioId })
        .onConflictDoUpdate({
          target: [perfilCaracteristicas.empresaId, perfilCaracteristicas.id],
          set: { nome: c.nome.trim(), descricao: c.descricao, ativa: c.ativa, ordem, atualizadoEm: agora, atualizadoPor: perfil.usuarioId }
        });
    }
    const sumiram = atuais.filter((x) => !ids.includes(x.id) && x.ativa).map((x) => x.id);
    if (sumiram.length) {
      await tx
        .update(perfilCaracteristicas)
        .set({ ativa: false, atualizadoEm: agora, atualizadoPor: perfil.usuarioId })
        .where(and(eq(perfilCaracteristicas.empresaId, empresaId), inArray(perfilCaracteristicas.id, sumiram)));
    }
  });
  return listar(perfil);
}

/** O perfil de uma pessoa (conta ativa da empresa): níveis e características (só as que existem). */
export async function salvarPessoa(perfil: PerfilSessao, usuarioId: string, e: PerfilPessoaEnvio) {
  if (!podeEditar(perfil)) throw semAcesso();
  const empresaId = perfil.empresa.id;
  const [conta] = await banco
    .select({ id: perfisUsuarios.usuarioId, ativo: perfisUsuarios.ativo })
    .from(perfisUsuarios)
    .where(and(eq(perfisUsuarios.empresaId, empresaId), eq(perfisUsuarios.usuarioId, usuarioId)));
  if (!conta || !conta.ativo) throw new ErroDominio("Pessoa não encontrada.", 404, "PERFIS_PESSOA_NAO_ENCONTRADA");
  const existentes = new Set((await lerCaracteristicas(empresaId)).map((c) => c.id));
  const desconhecida = e.caracteristicaIds.find((id) => !existentes.has(id));
  if (desconhecida) throw invalido("Característica não encontrada; atualize a tela.");
  const niveis = niveisDe(e.niveis);
  const caracteristicaIds = [...new Set(e.caracteristicaIds)];
  await banco
    .insert(perfilPessoas)
    .values({ empresaId, usuarioId, niveis, caracteristicaIds, origem: "gestor", atualizadoPor: perfil.usuarioId })
    .onConflictDoUpdate({ target: [perfilPessoas.empresaId, perfilPessoas.usuarioId], set: { niveis, caracteristicaIds, origem: "gestor", atualizadoEm: new Date(), atualizadoPor: perfil.usuarioId } });
  return listar(perfil);
}

/**
 * A própria pessoa responde o questionário (0022): o nível de cada traço sai das respostas (regra única niveisDoQuestionario) e as
 * características são as que ela marcou (só as ativas). Qualquer conta de gente responde o seu; responder de novo substitui.
 */
export async function responderQuestionario(perfil: PerfilSessao, e: QuestionarioPerfilEnvio) {
  const empresaId = perfil.empresa.id;
  const falta = R.faltaNoQuestionario(e.respostas);
  if (falta) throw invalido(`Responda todas as frases (falta: "${falta}").`);
  const ativas = new Set((await lerCaracteristicas(empresaId)).filter((c) => c.ativa).map((c) => c.id));
  if (e.caracteristicaIds.some((id) => !ativas.has(id))) throw invalido("Característica não encontrada; atualize a tela.");
  const respostas = Object.fromEntries(R.QUESTIONARIO_PERFIL.map((q) => [q.id, e.respostas[q.id]!]));
  const niveis = R.niveisDoQuestionario(respostas);
  const caracteristicaIds = [...new Set(e.caracteristicaIds)];
  const agora = new Date();
  const valores = { niveis, caracteristicaIds, respostas, origem: "questionario", respondidoEm: agora, atualizadoEm: agora, atualizadoPor: perfil.usuarioId };
  await banco
    .insert(perfilPessoas)
    .values({ empresaId, usuarioId: perfil.usuarioId, ...valores })
    .onConflictDoUpdate({ target: [perfilPessoas.empresaId, perfilPessoas.usuarioId], set: valores });
  return listar(perfil);
}

/**
 * Quem combina com o que a atividade pede (P-67): a nota de 0 a 100 de cada candidato (regra única combinaPerfil). Só a nota sai
 * daqui. Candidato sem perfil gravado conta como tudo zero. Qualquer conta logada pede (a Agenda mostra para quem monta a atividade).
 */
export async function sugestao(perfil: PerfilSessao, pedido: { tracos: string[]; caracteristicaIds: string[]; candidatos: string[] }): Promise<SugestaoPerfilResposta> {
  const empresaId = perfil.empresa.id;
  const [cs, perfis] = await Promise.all([
    lerCaracteristicas(empresaId),
    banco.select().from(perfilPessoas).where(and(eq(perfilPessoas.empresaId, empresaId), inArray(perfilPessoas.usuarioId, pedido.candidatos)))
  ]);
  const tracoDe = (id: string) => cs.find((c) => c.id === id)?.traco;
  return [...new Set(pedido.candidatos)]
    .map((usuarioId) => {
      const p = perfis.find((x) => x.usuarioId === usuarioId);
      const r = R.combinaPerfil(p ? { niveis: niveisDe(p.niveis), caracteristicaIds: p.caracteristicaIds } : null, pedido, tracoDe);
      return { usuarioId, pontos: r?.pontos ?? 0, caracteristicas: r?.caracteristicas ?? 0, deCaracteristicas: r?.deCaracteristicas ?? 0 };
    })
    .sort((a, b) => b.pontos - a.pontos);
}
