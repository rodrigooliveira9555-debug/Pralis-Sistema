import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { cadastroFornecedorPublicoSchema, conviteCriacaoSchema, conviteDecisaoSchema, ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as servico from "./convites.service.ts";

// Link de cadastro externo do fornecedor (0023, P-29). As rotas /api/publico/* não pedem login (app.ts); cada uma tem teto
// próprio de pedidos por minuto e de tamanho do corpo.

const idParams = z.object({ id: z.string().uuid() });
// 32 bytes em base64url = 43 letras. Qualquer outra coisa nem chega ao banco.
const tokenParams = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) });
const LIMITE_CORPO_PUBLICO = 32 * 1024;
const limitePublicoLer = { rateLimit: { max: 30, timeWindow: "1 minute" } };
const limitePublicoEnviar = { rateLimit: { max: 10, timeWindow: "1 minute" } };
const limiteCriar = { rateLimit: { max: 30, timeWindow: "1 minute" } };

export const ROTAS_PUBLICAS_CONVITES = ["/api/publico/convites/:token"] as const;

export async function registrarRotasConvites(app: FastifyInstance) {
  app.get("/api/convites", async (request) => ok(await servico.listar(perfilDaRequisicao(request))));
  app.post("/api/convites", { config: limiteCriar }, async (request) => ok(await servico.criar(perfilDaRequisicao(request), conviteCriacaoSchema.parse(request.body))));
  app.post("/api/convites/:id/decidir", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await servico.decidir(perfilDaRequisicao(request), id, conviteDecisaoSchema.parse(request.body).aprovar));
  });
  app.post("/api/convites/:id/cancelar", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await servico.cancelar(perfilDaRequisicao(request), id));
  });

  app.get("/api/publico/convites/:token", { config: limitePublicoLer }, async (request, reply) => {
    reply.header("cache-control", "no-store");
    return ok(await servico.abrirPublico(tokenParams.parse(request.params).token));
  });
  app.post("/api/publico/convites/:token", { bodyLimit: LIMITE_CORPO_PUBLICO, config: limitePublicoEnviar }, async (request, reply) => {
    reply.header("cache-control", "no-store");
    const { token } = tokenParams.parse(request.params);
    return ok(await servico.enviarPublico(token, cadastroFornecedorPublicoSchema.parse(request.body)));
  });
}
