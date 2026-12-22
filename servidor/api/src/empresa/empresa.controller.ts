import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { empresaEnvioSchema, ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { excluirEmpresa, listarEmpresas, salvarEmpresa } from "./empresa.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(80) });

// Configurações › Empresa › Dados da Empresa (migração para React, 22/12/2026; migration 0100). Login e empresa: o gancho geral das rotas
// /api; quem lê, quem grava e quem vê os dados pessoais dos assinantes, no serviço.
export async function registrarRotasEmpresa(app: FastifyInstance) {
  // Tem CPF e RG de quem assina: nenhuma cópia fica no navegador nem no caminho.
  app.addHook("onSend", async (r, reply) => {
    if (r.url.startsWith("/api/empresas")) reply.header("cache-control", "no-store");
  });
  app.get("/api/empresas", async (request) => ok(await listarEmpresas(perfilDaRequisicao(request))));
  app.post("/api/empresas", async (request) => ok(await salvarEmpresa(perfilDaRequisicao(request), null, empresaEnvioSchema.parse(request.body))));
  app.put("/api/empresas/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await salvarEmpresa(perfilDaRequisicao(request), id, empresaEnvioSchema.parse(request.body)));
  });
  app.delete("/api/empresas/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await excluirEmpresa(perfilDaRequisicao(request), id));
  });
}
