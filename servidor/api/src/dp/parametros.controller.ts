import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { novaVigenciaParametroSchema, ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as servico from "./parametros.service.ts";

const vigenciaParams = z.object({
  chave: z.string().trim().min(1).max(60),
  vigenteDesde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
});

// Parâmetros do DP com vigência (bloco 02): tela DES - Parâmetros do DP no app React.
export async function registrarRotasDpParametros(app: FastifyInstance) {
  app.get("/api/dp/parametros", async (request) => ok(await servico.listar(perfilDaRequisicao(request))));
  app.post("/api/dp/parametros", async (request, reply) =>
    reply.status(201).send(ok(await servico.criarVigencia(perfilDaRequisicao(request), novaVigenciaParametroSchema.parse(request.body))))
  );
  app.delete("/api/dp/parametros/:chave/:vigenteDesde", async (request) => {
    const { chave, vigenteDesde } = vigenciaParams.parse(request.params);
    return ok(await servico.cancelarVigencia(perfilDaRequisicao(request), chave, vigenteDesde));
  });
}
