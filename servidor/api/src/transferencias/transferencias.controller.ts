import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok, transferenciaSchema } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { criar, listar, obter } from "./transferencias.service.ts";

// CNT - Transferências (Transferências/Lançamentos, migração para TypeScript, 22/12/2026; tabela da 0110).
const idParams = z.object({ id: z.string().uuid() });

export async function registrarRotasTransferencias(app: FastifyInstance) {
  app.get("/api/transferencias", async (request) => ok(await listar(perfilDaRequisicao(request))));
  app.get("/api/transferencias/:id", async (request) => ok(await obter(perfilDaRequisicao(request), idParams.parse(request.params).id)));
  app.post("/api/transferencias", async (request, reply) =>
    reply.status(201).send(ok(await criar(perfilDaRequisicao(request), transferenciaSchema.parse(request.body))))
  );
}
