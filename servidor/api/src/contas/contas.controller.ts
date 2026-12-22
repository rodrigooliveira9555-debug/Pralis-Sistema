import type { FastifyInstance } from "fastify";
import { contaCadastroSchema, ok, ordemContasSchema } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { obterCadastro, ordenar, salvar } from "./contas.service.ts";

// CNT - Grupos de Contas. A lista simples (GET /api/contas) continua em consultas: é a que as outras telas leem.
export async function registrarRotasContas(app: FastifyInstance) {
  app.get("/api/contas/cadastro", async (request) => ok(await obterCadastro(perfilDaRequisicao(request))));
  app.put("/api/contas/cadastro", async (request) => ok(await salvar(perfilDaRequisicao(request), contaCadastroSchema.parse(request.body))));
  app.put("/api/contas/cadastro/ordem", async (request) => ok(await ordenar(perfilDaRequisicao(request), ordemContasSchema.parse(request.body).nomes)));
}
