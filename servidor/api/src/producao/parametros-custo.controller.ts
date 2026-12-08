import type { FastifyInstance } from "fastify";
import { ok, parametrosCustoEdicaoSchema } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { obterParametrosCusto, salvarParametrosCusto } from "./parametros-custo.service.ts";

// MER - Parâmetros de Custo (0049). A tela nova (/novo/producao/parametros-custo) e a Produção do site antigo leem daqui.
export async function registrarRotasParametrosCusto(app: FastifyInstance) {
  app.get("/api/producao/parametros-custo", async (request) => ok(await obterParametrosCusto(perfilDaRequisicao(request))));
  app.put("/api/producao/parametros-custo", async (request) =>
    ok(await salvarParametrosCusto(perfilDaRequisicao(request), parametrosCustoEdicaoSchema.parse(request.body))));
}
