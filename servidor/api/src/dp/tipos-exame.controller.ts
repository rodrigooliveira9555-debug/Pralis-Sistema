import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as servico from "./tipos-exame.service.ts";

const idParams = z.object({ id: z.uuid() });

// DES - Tipos de Exame (0093). Toda resposta devolve o cadastro inteiro da empresa.
export async function registrarRotasTiposExame(app: FastifyInstance) {
  app.get("/api/dp/tipos-exame", async (request) => ok(await servico.listar(perfilDaRequisicao(request))));
  app.post("/api/dp/tipos-exame", async (request) => ok(await servico.gravar(perfilDaRequisicao(request), null, request.body)));
  app.put("/api/dp/tipos-exame/:id", async (request) =>
    ok(await servico.gravar(perfilDaRequisicao(request), idParams.parse(request.params).id, request.body))
  );
}
