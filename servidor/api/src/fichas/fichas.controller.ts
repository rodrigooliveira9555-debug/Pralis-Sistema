import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { fichaEdicaoSchema, fichaEtapa1Schema, ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { criar, editar, listar, obter, opcoes, resumo } from "./fichas.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(80) });

// Ficha do Produto de Produção — Etapa 1 (passo 4). Toda rota exige sessão e lê só a empresa da sessão.
export async function registrarRotasFichas(app: FastifyInstance) {
  app.get("/api/fichas", async (request) => ok(await listar(perfilDaRequisicao(request))));

  app.get("/api/fichas/opcoes", async (request) => ok(await opcoes(perfilDaRequisicao(request))));

  // A Produção lê daqui a regra de pedido de cada fabricado (guarda no aparelho para funcionar sem internet).
  app.get("/api/fichas/resumo", async (request) => ok(await resumo(perfilDaRequisicao(request))));

  app.get("/api/fichas/item/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await obter(perfilDaRequisicao(request), id));
  });

  app.post("/api/fichas", async (request, reply) =>
    reply.status(201).send(ok(await criar(perfilDaRequisicao(request), fichaEtapa1Schema.parse(request.body)))));

  app.put("/api/fichas/item/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await editar(perfilDaRequisicao(request), id, fichaEdicaoSchema.parse(request.body)));
  });
}
