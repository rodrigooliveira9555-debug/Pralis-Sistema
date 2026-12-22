import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { Cotacao as C, ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as s from "./cotacao.service.ts";

// MER - Cotação por Fornecedor (migração para React, 22/12/2026). As rotas de /api/publico/cotacao não pedem login (app.ts): a autorização é
// o token do link, que vem no cabeçalho x-cotacao-token, NUNCA no endereço (o endereço fica nos registros). Rota nova aqui nasce sem login.
const id = z.string().trim().min(1).max(120);
const idParams = z.object({ id });
const aceiteSchema = z.object({ produtoId: id, valor: z.number().positive().max(1e7), quantidade: z.number().min(0).max(1e9).nullable(), reajustar: z.boolean().default(false) });
const propostaSchema = z.object({ produtoId: id, valor: z.number().max(1e7) });
const cabecalho = z.object({ "x-cotacao-token": z.string().regex(C.TOKEN_FORTE, "Link incompleto") });
const tokenDe = (headers: unknown) => cabecalho.parse(headers)["x-cotacao-token"];
const ler = { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } };
const enviar = { bodyLimit: 64 * 1024, config: { rateLimit: { max: 15, timeWindow: "1 minute" } } };
const BASE = "/api/publico/cotacao";
export const ROTAS_PUBLICAS_COTACAO = [BASE, BASE + "/contraproposta", BASE + "/separacao", BASE + "/produtos"] as const;

export async function registrarRotasCotacao(app: FastifyInstance) {
  app.get("/api/compras/cotacoes", async (r) => ok(await s.obterCotacao(perfilDaRequisicao(r))));
  app.post("/api/compras/cotacoes/urgente", async (r) => ok(await s.pedirUrgente(perfilDaRequisicao(r), C.urgenteSchema.parse(r.body))));
  app.post("/api/compras/cotacoes/:id/encerrar", async (r) => ok(await s.encerrar(perfilDaRequisicao(r), idParams.parse(r.params).id)));
  app.post("/api/compras/solicitacoes/:id/encerrar", async (r) => ok(await s.encerrarSolicitacao(perfilDaRequisicao(r), idParams.parse(r.params).id)));
  app.post("/api/compras/convites/:id/aceitar", async (r) => ok(await s.aceitar(perfilDaRequisicao(r), idParams.parse(r.params).id, aceiteSchema.parse(r.body))));
  app.post("/api/compras/convites/:id/contrapropor", async (r) => {
    const e = propostaSchema.parse(r.body);
    return ok(await s.contrapropor(perfilDaRequisicao(r), idParams.parse(r.params).id, e.produtoId, e.valor));
  });

  app.addHook("onRequest", async (r, reply) => {
    if (r.url.startsWith(BASE)) reply.header("cache-control", "no-store");
  });
  app.get(ROTAS_PUBLICAS_COTACAO[0], ler, async (r) => ok(await s.abrirPagina(tokenDe(r.headers))));
  app.post(ROTAS_PUBLICAS_COTACAO[0], enviar, async (r) => ok(await s.responder(tokenDe(r.headers), C.respostaSchema.parse(r.body))));
  app.post(ROTAS_PUBLICAS_COTACAO[1], enviar, async (r) => {
    const e = propostaSchema.parse(r.body);
    return ok(await s.aceitarContraproposta(tokenDe(r.headers), e.produtoId, e.valor));
  });
  app.post(ROTAS_PUBLICAS_COTACAO[2], enviar, async (r) => ok(await s.separar(tokenDe(r.headers), C.separacaoSchema.parse(r.body).quantidades)));
  app.post(ROTAS_PUBLICAS_COTACAO[3], enviar, async (r) => ok(await s.vender(tokenDe(r.headers), C.vendoSchema.parse(r.body).produtoIds)));
}
