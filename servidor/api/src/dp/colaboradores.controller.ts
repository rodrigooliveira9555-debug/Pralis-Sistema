import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as servico from "./colaboradores.service.ts";
import * as completo from "./completo.service.ts";

const params = z.object({ id: z.string().trim().min(1).max(120) });

// DES - Simples Colaborador (DP bloco 04a): o cadastro de pessoas no servidor, com o posto de cada uma.
export async function registrarRotasDpColaboradores(app: FastifyInstance) {
  app.get("/api/dp/colaboradores", async (request) => ok(await servico.listar(perfilDaRequisicao(request))));
  app.post("/api/dp/colaboradores", async (request, reply) =>
    reply.status(201).send(ok(await servico.criar(perfilDaRequisicao(request), request.body)))
  );
  app.put("/api/dp/colaboradores/:id", async (request) =>
    ok(await servico.editar(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  app.post("/api/dp/colaboradores/:id/situacao", async (request) =>
    ok(await servico.mudarSituacao(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  app.post("/api/dp/colaboradores/:id/posto", async (request) =>
    ok(await servico.vincularPosto(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  app.get("/api/dp/colaboradores/:id/postos", async (request) =>
    ok(await servico.historico(perfilDaRequisicao(request), params.parse(request.params).id))
  );
  // Cadastro Completo (bloco 04b): cifrado, só para quem edita pessoas. Sem pessoa escolhida, o CPF acha ou cria o cadastro.
  app.get("/api/dp/colaboradores/:id/completo", async (request) =>
    ok(await completo.ler(perfilDaRequisicao(request), params.parse(request.params).id))
  );
  app.put("/api/dp/colaboradores/:id/completo", async (request) =>
    ok(await completo.gravar(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  app.post("/api/dp/colaboradores/completo", async (request, reply) =>
    reply.status(201).send(ok(await completo.gravarSemVinculo(perfilDaRequisicao(request), request.body)))
  );
}
