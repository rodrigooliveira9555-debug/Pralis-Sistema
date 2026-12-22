import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { feriadoEnvioSchema, ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { cancelarFeriado, listarFeriados, salvarFeriado } from "./feriados.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(120) });

// Configurações › Empresa › Feriados (entrega 21; sem migration: grava no documento do Compras). Login e empresa: o gancho geral das rotas
// /api; quem lê e quem grava, no serviço.
export async function registrarRotasFeriados(app: FastifyInstance) {
  app.get("/api/feriados", async (request) => ok(await listarFeriados(perfilDaRequisicao(request))));
  app.post("/api/feriados", async (request) => ok(await salvarFeriado(perfilDaRequisicao(request), null, feriadoEnvioSchema.parse(request.body))));
  app.put("/api/feriados/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await salvarFeriado(perfilDaRequisicao(request), id, feriadoEnvioSchema.parse(request.body)));
  });
  app.post("/api/feriados/:id/cancelar", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await cancelarFeriado(perfilDaRequisicao(request), id));
  });
}