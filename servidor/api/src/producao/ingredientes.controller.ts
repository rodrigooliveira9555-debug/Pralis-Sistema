import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ingredienteEdicaoSchema, ingredienteSchema, ok, tacoImportadaSchema, tbcaImportadaSchema } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import {
  criarIngrediente,
  editarIngrediente,
  importarTaco,
  importarTbca,
  obterIngredientes,
  obterTbca,
  removerIngrediente,
  removerTbca,
  voltarTacoOficial
} from "./ingredientes.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(80) });

// MER - Ingredientes Ficha Técnica / Tabela TACO (0065). A tela nova (/novo/ingredientes) e a Ficha Técnica do site leem daqui.
export async function registrarRotasIngredientes(app: FastifyInstance) {
  app.get("/api/producao/ingredientes", async (request) => ok(await obterIngredientes(perfilDaRequisicao(request))));
  app.post("/api/producao/ingredientes", async (request, reply) =>
    reply.status(201).send(ok(await criarIngrediente(perfilDaRequisicao(request), ingredienteSchema.parse(request.body)))));
  app.put("/api/producao/ingredientes/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await editarIngrediente(perfilDaRequisicao(request), id, ingredienteEdicaoSchema.parse(request.body)));
  });
  app.delete("/api/producao/ingredientes/:id", async (request, reply) => {
    const { id } = idParams.parse(request.params);
    await removerIngrediente(perfilDaRequisicao(request), id);
    return reply.status(204).send();
  });
  // A tabela TACO em uso: importar um CSV (já lido na tela) ou voltar à oficial.
  app.put("/api/producao/taco", async (request) => ok(await importarTaco(perfilDaRequisicao(request), tacoImportadaSchema.parse(request.body))));
  app.delete("/api/producao/taco", async (request) => ok(await voltarTacoOficial(perfilDaRequisicao(request))));
  // P-97, entrega 2 (0084): a TBCA importada por arquivo (milhares de alimentos: corpo de até 8 MB) e a consulta dela.
  app.get("/api/producao/tbca", async (request) => ok(await obterTbca(perfilDaRequisicao(request))));
  app.put("/api/producao/tbca", { bodyLimit: 8 * 1024 * 1024 }, async (request) => ok(await importarTbca(perfilDaRequisicao(request), tbcaImportadaSchema.parse(request.body))));
  app.delete("/api/producao/tbca", async (request) => ok(await removerTbca(perfilDaRequisicao(request))));
}