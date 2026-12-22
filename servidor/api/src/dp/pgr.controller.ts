import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok, Pgr as P } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as servico from "./pgr.service.ts";

const idParams = z.object({ id: z.uuid() });

// DES - PGR / Riscos (DP bloco 13): componentes químicos e riscos por cargo. Toda resposta devolve o PGR inteiro da empresa.
export async function registrarRotasDpPgr(app: FastifyInstance) {
  app.get("/api/dp/pgr", async (request) => ok(await servico.listar(perfilDaRequisicao(request))));
  app.post("/api/dp/pgr/componentes", async (request) => ok(await servico.gravarComponente(perfilDaRequisicao(request), null, request.body)));
  app.put("/api/dp/pgr/componentes/:id", async (request) =>
    ok(await servico.gravarComponente(perfilDaRequisicao(request), idParams.parse(request.params).id, request.body))
  );
  app.post("/api/dp/pgr/riscos", async (request) => ok(await servico.gravarRisco(perfilDaRequisicao(request), null, request.body)));
  // DES - Vinculação Rápida: os riscos de vários cargos de uma vez (gravar e tirar), tudo ou nada.
  app.put("/api/dp/pgr/riscos", async (request) => ok(await servico.gravarRiscos(perfilDaRequisicao(request), request.body)));
  app.put("/api/dp/pgr/riscos/:id", async (request) =>
    ok(await servico.gravarRisco(perfilDaRequisicao(request), idParams.parse(request.params).id, request.body))
  );
  app.delete("/api/dp/pgr/riscos/:id", async (request) =>
    ok(
      await servico.excluirRisco(
        perfilDaRequisicao(request),
        idParams.parse(request.params).id,
        P.exclusaoSchema.parse(request.query).versao
      )
    )
  );
}
