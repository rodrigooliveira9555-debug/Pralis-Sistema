import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as exames from "./exames.service.ts";
import * as periodo from "./periodo-teste.service.ts";

const params = z.object({ id: z.string().trim().min(1).max(120) });
const exclusao = z.object({ versao: z.coerce.number().int().min(1) });

// Admissão no servidor (DP bloco 05a): exames ocupacionais (DES - Exames Ocupacionais) e Período de Teste (DES - Período de Teste).
// A ativação continua em POST /api/dp/colaboradores/:id/situacao, que agora confere as etapas.
export async function registrarRotasDpAdmissao(app: FastifyInstance) {
  app.get("/api/dp/exames", async (request) => ok(await exames.listar(perfilDaRequisicao(request))));
  app.post("/api/dp/exames", async (request, reply) =>
    reply.status(201).send(ok(await exames.gravar(perfilDaRequisicao(request), null, request.body)))
  );
  app.put("/api/dp/exames/:id", async (request) =>
    ok(await exames.gravar(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  app.delete("/api/dp/exames/:id", async (request) =>
    ok(await exames.excluir(perfilDaRequisicao(request), params.parse(request.params).id, exclusao.parse(request.query).versao))
  );
  app.put("/api/dp/colaboradores/:id/periodo-teste", async (request) =>
    ok(await periodo.gravar(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  app.post("/api/dp/colaboradores/:id/periodo-teste/decisao", async (request) =>
    ok(await periodo.decidir(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
}
