import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok, tipoPatrimonioSchema } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { criarTipoPatrimonio, editarTipoPatrimonio, excluirTipoPatrimonio, obterTiposPatrimonio } from "./tipos.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(80) });

// RET - Tipos de Patrimônio (0056). A tela nova (/novo/tipos-patrimonio) e o Patrimônio do site antigo leem daqui.
export async function registrarRotasTiposPatrimonio(app: FastifyInstance) {
  app.get("/api/patrimonio/tipos", async (request) => ok(await obterTiposPatrimonio(perfilDaRequisicao(request))));
  app.post("/api/patrimonio/tipos", async (request, reply) =>
    reply.status(201).send(ok(await criarTipoPatrimonio(perfilDaRequisicao(request), tipoPatrimonioSchema.parse(request.body)))));
  app.put("/api/patrimonio/tipos/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await editarTipoPatrimonio(perfilDaRequisicao(request), id, tipoPatrimonioSchema.parse(request.body)));
  });
  app.delete("/api/patrimonio/tipos/:id", async (request, reply) => {
    const { id } = idParams.parse(request.params);
    await excluirTipoPatrimonio(perfilDaRequisicao(request), id);
    return reply.status(204).send();
  });
}
