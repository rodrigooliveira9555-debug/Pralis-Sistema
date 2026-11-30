import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { cadastroFornecedorPublicoSchema, conviteCriacaoSchema, conviteDecisaoSchema, ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as servico from "./convites.service.ts";

// Link de cadastro externo do fornecedor (0023, P-29). A rota /api/publico/convite não pede login (app.ts); tem teto próprio de
// pedidos por minuto e de tamanho do corpo. O token vem no cabeçalho x-convite-token, NUNCA no endereço: o endereço fica nos
// registros (da API e da Vercel) e quem os lesse poderia usar o link.

const idParams = z.object({ id: z.string().uuid() });
// 32 bytes em base64url = 43 letras. Qualquer outra coisa nem chega ao banco.
const tokenCabecalho = z.object({ "x-convite-token": z.string().regex(/^[A-Za-z0-9_-]{43}$/, "Link incompleto") });
const LIMITE_CORPO_PUBLICO = 32 * 1024;
const limitePublicoLer = { rateLimit: { max: 30, timeWindow: "1 minute" } };
const limitePublicoEnviar = { rateLimit: { max: 10, timeWindow: "1 minute" } };
const limiteCriar = { rateLimit: { max: 30, timeWindow: "1 minute" } };

// Só GET e POST existem neste endereço. Rota nova aqui nasce sem login: não crie outra (ponha em /api/convites).
export const ROTAS_PUBLICAS_CONVITES = ["/api/publico/convite"] as const;

export async function registrarRotasConvites(app: FastifyInstance) {
  app.get("/api/convites", async (request) => ok(await servico.listar(perfilDaRequisicao(request))));
  app.post("/api/convites", { config: limiteCriar }, async (request) => ok(await servico.criar(perfilDaRequisicao(request), conviteCriacaoSchema.parse(request.body))));
  app.post("/api/convites/:id/decidir", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await servico.decidir(perfilDaRequisicao(request), id, conviteDecisaoSchema.parse(request.body).aprovar));
  });
  app.post("/api/convites/:id/concluir", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await servico.concluir(perfilDaRequisicao(request), id));
  });
  app.post("/api/convites/:id/cancelar", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await servico.cancelar(perfilDaRequisicao(request), id));
  });

  app.get("/api/publico/convite", { config: limitePublicoLer }, async (request, reply) => {
    reply.header("cache-control", "no-store");
    return ok(await servico.abrirPublico(tokenCabecalho.parse(request.headers)["x-convite-token"]));
  });
  app.post("/api/publico/convite", { bodyLimit: LIMITE_CORPO_PUBLICO, config: limitePublicoEnviar }, async (request, reply) => {
    reply.header("cache-control", "no-store");
    const token = tokenCabecalho.parse(request.headers)["x-convite-token"];
    return ok(await servico.enviarPublico(token, cadastroFornecedorPublicoSchema.parse(request.body)));
  });
}
