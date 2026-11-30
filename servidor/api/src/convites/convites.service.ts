import { createHash, randomBytes } from "node:crypto";
import { and, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { convitesCadastro, empresas } from "@cicluz/db/schema";
import {
  podeGravarDocumento,
  prazoDoConvite,
  type CadastroFornecedorPublico,
  type ConviteCriacao,
  type ConviteResposta,
  type PerfilSessao
} from "@cicluz/shared";
import { banco } from "../banco/conexao.ts";
import { conflito, ErroDominio, proibido } from "../erros.ts";

// Link de cadastro externo do fornecedor (0023, P-29). Quem pode gravar no Compras (as mesmas permissões do documento do
// Compras, onde o fornecedor mora) gera o link, vê o que chegou e aprova ou recusa. O fornecedor, sem login, só abre o link
// e envia uma vez. O token vai só no link; aqui fica o resumo (sha-256), então quem lê o banco não consegue usar um link.

const MAXIMO_ABERTOS = 200;
const resumo = (token: string) => createHash("sha256").update(token).digest("hex");
const podeUsar = (perfil: PerfilSessao) => podeGravarDocumento(perfil, "cicluz-compras-v1");
const semAcesso = () => proibido("Cadastrar fornecedor por link é de quem grava no Compras.", "CONVITES_SEM_ACESSO");
const linkInvalido = () => new ErroDominio("Este link de cadastro não existe. Peça um novo a quem enviou.", 404, "CONVITE_NAO_ENCONTRADO");
const linkVencido = () => new ErroDominio("Este link de cadastro já foi usado ou venceu. Peça um novo a quem enviou.", 410, "CONVITE_VENCIDO");

type Linha = typeof convitesCadastro.$inferSelect;
const resposta = (c: Linha): ConviteResposta => ({
  id: c.id, tipo: c.tipo, canal: c.canal, situacao: c.situacao, criadoEm: c.criadoEm.toISOString(), expiraEm: c.expiraEm.toISOString(),
  recebidoEm: c.recebidoEm ? c.recebidoEm.toISOString() : "",
  dados: c.situacao === "recebido" ? (c.dados as CadastroFornecedorPublico) : null
});

export async function criar(perfil: PerfilSessao, e: ConviteCriacao) {
  if (!podeUsar(perfil)) throw semAcesso();
  const agora = new Date();
  const expiraEm = prazoDoConvite(e.prazo, agora);
  if (!expiraEm) throw new ErroDominio("Escolha um prazo depois de agora e em até 60 dias.", 400, "CONVITE_PRAZO_INVALIDO");
  const [contagem] = await banco
    .select({ abertos: sql<number>`count(*)::int` })
    .from(convitesCadastro)
    .where(and(eq(convitesCadastro.empresaId, perfil.empresa.id), eq(convitesCadastro.situacao, "aberto"), gt(convitesCadastro.expiraEm, agora)));
  if ((contagem?.abertos ?? 0) >= MAXIMO_ABERTOS) throw conflito(`Já há ${MAXIMO_ABERTOS} links abertos. Cancele os que não vão ser usados.`, "CONVITES_DEMAIS");
  const token = randomBytes(32).toString("base64url");
  const [c] = await banco
    .insert(convitesCadastro)
    .values({ empresaId: perfil.empresa.id, tipo: "fornecedor", tokenHash: resumo(token), canal: e.canal, criadoPor: perfil.usuarioId, expiraEm })
    .returning();
  if (!c) throw new Error("convite não gravado");
  return { convite: resposta(c), token };
}

/** O que chegou e espera decisão, e os links ainda abertos (para cancelar). Os vencidos sem resposta não aparecem. */
export async function listar(perfil: PerfilSessao): Promise<ConviteResposta[]> {
  if (!podeUsar(perfil)) throw semAcesso();
  const linhas = await banco
    .select()
    .from(convitesCadastro)
    .where(and(eq(convitesCadastro.empresaId, perfil.empresa.id), inArray(convitesCadastro.situacao, ["aberto", "recebido"])))
    .orderBy(desc(convitesCadastro.criadoEm))
    .limit(500);
  const agora = Date.now();
  return linhas.filter((c) => c.situacao === "recebido" || c.expiraEm.getTime() > agora).map(resposta);
}

/**
 * Aprovar ou recusar o que chegou. Na aprovação, devolve os dados uma última vez: o aparelho cria o fornecedor no documento
 * do Compras com eles. Depois da decisão os dados saem daqui (já estão no cadastro, ou foram recusados). Só uma decisão vale:
 * dois aparelhos aprovando ao mesmo tempo não criam dois fornecedores.
 */
export async function decidir(perfil: PerfilSessao, id: string, aprovar: boolean) {
  if (!podeUsar(perfil)) throw semAcesso();
  return banco.transaction(async (tx) => {
    const [c] = await tx
      .select()
      .from(convitesCadastro)
      .where(and(eq(convitesCadastro.id, id), eq(convitesCadastro.empresaId, perfil.empresa.id)))
      .for("update");
    if (!c) throw new ErroDominio("Cadastro não encontrado.", 404, "CONVITE_NAO_ENCONTRADO");
    if (c.situacao !== "recebido") throw conflito("Este cadastro já foi decidido por outra pessoa.", "CONVITE_JA_DECIDIDO");
    await tx
      .update(convitesCadastro)
      .set({ situacao: aprovar ? "aprovado" : "recusado", dados: {}, decididoPor: perfil.usuarioId, decididoEm: new Date() })
      .where(eq(convitesCadastro.id, c.id));
    return { situacao: aprovar ? "aprovado" : "recusado", dados: aprovar ? (c.dados as CadastroFornecedorPublico) : null };
  });
}

export async function cancelar(perfil: PerfilSessao, id: string) {
  if (!podeUsar(perfil)) throw semAcesso();
  const feitos = await banco
    .update(convitesCadastro)
    .set({ situacao: "cancelado", decididoPor: perfil.usuarioId, decididoEm: new Date() })
    .where(and(eq(convitesCadastro.id, id), eq(convitesCadastro.empresaId, perfil.empresa.id), eq(convitesCadastro.situacao, "aberto")))
    .returning({ id: convitesCadastro.id });
  if (!feitos.length) throw conflito("Este link já foi usado ou cancelado.", "CONVITE_JA_DECIDIDO");
  return { situacao: "cancelado" };
}

// ---- Página pública (sem login): só o nome da empresa e o prazo saem daqui. ----

async function abertoPeloToken(token: string) {
  const [c] = await banco
    .select({ id: convitesCadastro.id, situacao: convitesCadastro.situacao, expiraEm: convitesCadastro.expiraEm, tipo: convitesCadastro.tipo, empresa: empresas.nome, empresaAtiva: empresas.ativo })
    .from(convitesCadastro)
    .innerJoin(empresas, eq(empresas.id, convitesCadastro.empresaId))
    .where(eq(convitesCadastro.tokenHash, resumo(token)));
  if (!c || !c.empresaAtiva) throw linkInvalido();
  if (c.situacao !== "aberto" || c.expiraEm.getTime() <= Date.now()) throw linkVencido();
  return c;
}

export async function abrirPublico(token: string) {
  const c = await abertoPeloToken(token);
  return { tipo: c.tipo, empresa: c.empresa, expiraEm: c.expiraEm.toISOString() };
}

/** Uma vez só: a troca de "aberto" para "recebido" é atômica, então dois envios do mesmo link não gravam duas vezes. */
export async function enviarPublico(token: string, dados: CadastroFornecedorPublico) {
  await abertoPeloToken(token);
  const feitos = await banco
    .update(convitesCadastro)
    .set({ situacao: "recebido", dados, recebidoEm: new Date() })
    .where(and(eq(convitesCadastro.tokenHash, resumo(token)), eq(convitesCadastro.situacao, "aberto"), gt(convitesCadastro.expiraEm, new Date())))
    .returning({ id: convitesCadastro.id });
  if (!feitos.length) throw linkVencido();
  return { recebido: true };
}
