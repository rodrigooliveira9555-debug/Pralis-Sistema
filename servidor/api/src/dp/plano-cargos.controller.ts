import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as servico from "./plano-cargos.service.ts";

const carreira = z.object({ id: z.string().uuid() });

// DES - Plano de Cargos (DP item 3.8): carreiras, degraus e quem está apto a subir (só sugestão; o salário não muda aqui).
export async function registrarRotasDpPlanoCargos(app: FastifyInstance) {
  app.get("/api/dp/plano-cargos", async (request) => ok(await servico.ler(perfilDaRequisicao(request))));
  app.post("/api/dp/plano-cargos", async (request, reply) =>
    reply.status(201).send(ok(await servico.gravar(perfilDaRequisicao(request), null, request.body)))
  );
  app.put("/api/dp/plano-cargos/:id", async (request) =>
    ok(await servico.gravar(perfilDaRequisicao(request), carreira.parse(request.params).id, request.body))
  );
}
