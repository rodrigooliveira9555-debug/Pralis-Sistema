import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as servico from "./treinamentos.service.ts";

const params = z.object({ id: z.string().trim().min(1).max(120) });

// Capacitação (DP bloco 15.1): o cartão DES - Capacitação / Desenvolvimento e a seção Capacitação da pasta do colaborador.
export async function registrarRotasDpTreinamentos(app: FastifyInstance) {
  app.get("/api/dp/treinamentos", async (request) => ok(await servico.ler(perfilDaRequisicao(request))));
  app.post("/api/dp/treinamentos", async (request, reply) =>
    reply.status(201).send(ok(await servico.gravar(perfilDaRequisicao(request), null, request.body)))
  );
  app.put("/api/dp/treinamentos/:id", async (request) =>
    ok(await servico.gravar(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  app.post("/api/dp/treinamentos/registros", async (request, reply) =>
    reply.status(201).send(ok(await servico.registrar(perfilDaRequisicao(request), request.body)))
  );
  app.get("/api/dp/colaboradores/:id/treinamentos", async (request) =>
    ok(await servico.doColaborador(perfilDaRequisicao(request), params.parse(request.params).id))
  );
}
