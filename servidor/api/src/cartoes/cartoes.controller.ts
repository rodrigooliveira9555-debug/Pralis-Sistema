import type { FastifyInstance, FastifyRequest } from "fastify";
import { consultaCartoesSchema, fonteCartoesSchema, ok, type FonteCartoes, type PerfilSessao } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { exigirPermissao } from "../auth/permissoes.ts";
import { proibido } from "../erros.ts";
import { buscarCartoes, cartoesConfigurados, ligacaoDosCartoes } from "./cartoes.cliente.ts";

// Vendas de cartão (Stone) da TNP, do HORA ou da Lisboa. Permissão própria E empresa: cada painel tem a sua empresa
// do S2; outra empresa nunca vê essas vendas. Limite por usuário (no preHandler, depois da sessão).
const SEM_ACESSO = "Você não tem acesso às vendas de cartão.";
function exigirAcesso(perfil: PerfilSessao, fonte: FonteCartoes) {
  exigirPermissao(perfil, "cartoes_visualizar", SEM_ACESSO);
  // Sem empresa configurada a leitura está desligada (a situação diz "não ligada"): não é falta de acesso da pessoa.
  const { empresaId } = ligacaoDosCartoes(fonte);
  if (empresaId && perfil.empresa.id !== empresaId) throw proibido(SEM_ACESSO, "INSUFFICIENT_PERMISSION");
}
const fonteDa = (query: unknown) => fonteCartoesSchema.parse((query as { fonte?: unknown } | null)?.fonte);
const chaveDoUsuario = (request: FastifyRequest) =>
  request.perfilUsuario ? `usuario:${request.perfilUsuario.usuarioId}` : `ip:${request.ip}`;
const limite = { rateLimit: { max: 30, timeWindow: "1 minute", hook: "preHandler" as const, keyGenerator: chaveDoUsuario } };

export async function registrarRotasCartoes(app: FastifyInstance) {
  app.get("/api/cartoes/situacao", async (request) => {
    const fonte = fonteDa(request.query);
    exigirAcesso(perfilDaRequisicao(request), fonte);
    return ok({ configurado: cartoesConfigurados(fonte) });
  });

  app.get("/api/cartoes", { config: limite }, async (request) => {
    const consulta = consultaCartoesSchema.parse(request.query);
    exigirAcesso(perfilDaRequisicao(request), consulta.fonte);
    return ok(await buscarCartoes(consulta));
  });
}
