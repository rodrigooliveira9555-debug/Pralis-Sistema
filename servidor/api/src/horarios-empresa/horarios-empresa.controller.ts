import type { FastifyInstance } from "fastify";
import { horariosEmpresaSemanaSchema, ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { obterHorarios, salvarHorarios } from "./horarios-empresa.service.ts";

// Configurações › Empresa › Horários Empresa (entrega 20; sem migration: grava no documento do Compras). Login e empresa: o gancho geral
// das rotas /api; quem lê e quem grava, no serviço.
export async function registrarRotasHorariosEmpresa(app: FastifyInstance) {
  app.get("/api/horarios-empresa", async (request) => ok(await obterHorarios(perfilDaRequisicao(request))));
  app.put("/api/horarios-empresa", async (request) =>
    ok(await salvarHorarios(perfilDaRequisicao(request), horariosEmpresaSemanaSchema.parse(request.body)))
  );
}