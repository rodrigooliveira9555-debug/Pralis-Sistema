import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as servico from "./avaliacao-setor.service.ts";

const lugar = z.object({ localId: z.string().trim().min(1).max(120) });
const item = z.object({ id: z.string().uuid() });

// Avaliação do setor (DP bloco 14c, 14.6 e 14.7): Avaliações › Avaliação do setor.
export async function registrarRotasDpAvaliacaoSetor(app: FastifyInstance) {
  app.get("/api/dp/avaliacao-setor", async (request) => ok(await servico.ler(perfilDaRequisicao(request))));
  app.get("/api/dp/avaliacao-setor/setores/:localId", async (request) =>
    ok(await servico.doSetor(perfilDaRequisicao(request), lugar.parse(request.params).localId))
  );
  app.post("/api/dp/avaliacao-setor", async (request, reply) =>
    reply.status(201).send(ok(await servico.avaliar(perfilDaRequisicao(request), request.body)))
  );
  app.post("/api/dp/avaliacao-setor/itens/:id/confirmar", async (request) =>
    ok(await servico.confirmar(perfilDaRequisicao(request), item.parse(request.params).id, request.body))
  );
  app.post("/api/dp/avaliacao-setor/itens/:id/descartar", async (request) =>
    ok(await servico.descartar(perfilDaRequisicao(request), item.parse(request.params).id, request.body))
  );
}
