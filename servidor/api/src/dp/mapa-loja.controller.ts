import type { FastifyInstance } from "fastify";
import { ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as servico from "./mapa-loja.service.ts";

// DES - Mapa da Loja (DP bloco 11, PROVISÓRIO: presença simulada até o ponto do bloco 10). Só leitura.
export async function registrarRotasDpMapaLoja(app: FastifyInstance) {
  app.get("/api/dp/mapa-loja", async (request) => ok(await servico.ler(perfilDaRequisicao(request))));
}
