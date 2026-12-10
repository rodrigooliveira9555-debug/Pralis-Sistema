import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as servico from "./saneante.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(80) });

// Produto de limpeza (saneante, DP bloco 13) e o alerta de componente restrito na compra.
export async function registrarRotasProdutoSaneante(app: FastifyInstance) {
  app.get("/api/produtos/alertas-restritos", async (request) => ok(await servico.alertasRestritos(perfilDaRequisicao(request))));
  app.get("/api/produtos/item/:id/saneante", async (request) => ok(await servico.obter(perfilDaRequisicao(request), idParams.parse(request.params).id)));
  app.put("/api/produtos/item/:id/saneante", async (request) =>
    ok(await servico.gravar(perfilDaRequisicao(request), idParams.parse(request.params).id, request.body))
  );
}
