import type { FastifyInstance } from "fastify";
import { ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as convites from "./mapa-loja-convites.service.ts";
import * as servico from "./mapa-loja.service.ts";

// DES - Mapa da Loja (DP bloco 11, PROVISÓRIO: presença simulada até o ponto do bloco 10). Leitura e o convite às reservas pelo WhatsApp
// (Evolution, TESTE desde 10/12/2026).
export async function registrarRotasDpMapaLoja(app: FastifyInstance) {
  app.get("/api/dp/mapa-loja", async (request) => ok(await servico.ler(perfilDaRequisicao(request))));
  app.post("/api/dp/mapa-loja/convites", async (request) => ok(await convites.convidar(perfilDaRequisicao(request), request.body)));
}
