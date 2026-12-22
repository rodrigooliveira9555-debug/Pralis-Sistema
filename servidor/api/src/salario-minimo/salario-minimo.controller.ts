import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok, salarioMinimoEnvioSchema } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { excluirSalarioMinimo, obterSalarioMinimo, salvarSalarioMinimo } from "./salario-minimo.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(120) });

// Configurações › Diversos › Salário Mínimo Vigente (migração para React, 22/12/2026; sem migration: grava no documento do Compras).
// Login e empresa: o gancho geral das rotas /api; quem lê e quem grava, no serviço.
export async function registrarRotasSalarioMinimo(app: FastifyInstance) {
  app.get("/api/salario-minimo", async (request) => ok(await obterSalarioMinimo(perfilDaRequisicao(request))));
  app.post("/api/salario-minimo", async (request) =>
    ok(await salvarSalarioMinimo(perfilDaRequisicao(request), null, salarioMinimoEnvioSchema.parse(request.body)))
  );
  app.put("/api/salario-minimo/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await salvarSalarioMinimo(perfilDaRequisicao(request), id, salarioMinimoEnvioSchema.parse(request.body)));
  });
  app.delete("/api/salario-minimo/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await excluirSalarioMinimo(perfilDaRequisicao(request), id));
  });
}
