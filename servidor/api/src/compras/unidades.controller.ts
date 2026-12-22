import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok, unidadeMedidaSchema } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { criarUnidadeMedida, editarUnidadeMedida, excluirUnidadeMedida, obterUnidadesMedida } from "./unidades.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(80) });

// Unidades de Medida (0092). A tela nova (/novo/unidades-medida), o cadastro do produto, a peça do patrimônio e o Compras do site antigo
// leem daqui. Login e empresa: o gancho geral das rotas /api (exigirAutenticacao); a permissão de gravar, no serviço.
export async function registrarRotasUnidadesMedida(app: FastifyInstance) {
  app.get("/api/compras/unidades", async (request) => ok(await obterUnidadesMedida(perfilDaRequisicao(request))));
  app.post("/api/compras/unidades", async (request, reply) =>
    reply.status(201).send(ok(await criarUnidadeMedida(perfilDaRequisicao(request), unidadeMedidaSchema.parse(request.body)))));
  app.put("/api/compras/unidades/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await editarUnidadeMedida(perfilDaRequisicao(request), id, unidadeMedidaSchema.parse(request.body)));
  });
  app.delete("/api/compras/unidades/:id", async (request, reply) => {
    const { id } = idParams.parse(request.params);
    await excluirUnidadeMedida(perfilDaRequisicao(request), id);
    return reply.status(204).send();
  });
}
