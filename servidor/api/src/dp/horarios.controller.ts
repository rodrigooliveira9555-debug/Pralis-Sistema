import type { FastifyInstance } from "fastify";
import { ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as servico from "./horarios.service.ts";

// Modelos de Horário / Escala (DP bloco 03a), só leitura: a tela grava o documento cicluz-horarios-v1.
export async function registrarRotasDpHorarios(app: FastifyInstance) {
  app.get("/api/dp/horarios", async (request) => ok(await servico.listar(perfilDaRequisicao(request))));
}
