import type { FastifyInstance } from "fastify";
import { ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as servico from "./postos.service.ts";

// Postos com as vagas previstas (DP bloco 03b), só leitura: as vagas se mudam na janela do cargo do Organograma Multifuncional.
export async function registrarRotasDpPostos(app: FastifyInstance) {
  app.get("/api/dp/postos", async (request) => ok(await servico.listar(perfilDaRequisicao(request))));
}
