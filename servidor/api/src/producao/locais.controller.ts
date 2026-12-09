import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { equipeProducaoSchema, localProducaoEdicaoSchema, localProducaoSchema, ok, regrasVinculoSchema } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import {
  criarLocalProducao,
  editarLocalProducao,
  excluirLocalProducao,
  obterLocaisProducao,
  salvarEquipe,
  salvarRegrasVinculo
} from "./locais.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(80) });

// MER - Locais de Produção (0055). A tela nova (/novo/locais-producao), a Produção do Produto e a Produção do site antigo leem daqui.
export async function registrarRotasLocaisProducao(app: FastifyInstance) {
  app.get("/api/producao/locais", async (request) => ok(await obterLocaisProducao(perfilDaRequisicao(request))));
  app.post("/api/producao/locais", async (request, reply) =>
    reply.status(201).send(ok(await criarLocalProducao(perfilDaRequisicao(request), localProducaoSchema.parse(request.body)))));
  app.put("/api/producao/locais/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await editarLocalProducao(perfilDaRequisicao(request), id, localProducaoEdicaoSchema.parse(request.body)));
  });
  app.delete("/api/producao/locais/:id", async (request, reply) => {
    const { id } = idParams.parse(request.params);
    await excluirLocalProducao(perfilDaRequisicao(request), id);
    return reply.status(204).send();
  });
  app.put("/api/producao/regras-vinculo", async (request) =>
    ok(await salvarRegrasVinculo(perfilDaRequisicao(request), regrasVinculoSchema.parse(request.body).regras)));
  app.put("/api/producao/equipe", async (request) =>
    ok(await salvarEquipe(perfilDaRequisicao(request), equipeProducaoSchema.parse(request.body).equipe)));
}
