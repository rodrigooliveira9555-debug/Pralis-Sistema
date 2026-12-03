import type { FastifyInstance } from "fastify";
import { ok } from "@cicluz/shared";
import catalogoCargosReferencia from "@cicluz/db/dados/cargos-referencia.json" with { type: "json" };
import { perfilDaRequisicao } from "../auth/guards.ts";

// DES - Cargos C/Salários (DP bloco 03d): os 32 cargos de referência, a base sobre a qual "cicluz-cargos-referencia-v1"
// guarda as alterações. É o mesmo catálogo que o site já traz no index.html e que a projeção "cargos" usa; aqui só é lido.
export async function registrarRotasDpCargos(app: FastifyInstance) {
  app.get("/api/dp/cargos-referencia", async (request) => {
    perfilDaRequisicao(request);
    return ok({ cargos: catalogoCargosReferencia });
  });
}
