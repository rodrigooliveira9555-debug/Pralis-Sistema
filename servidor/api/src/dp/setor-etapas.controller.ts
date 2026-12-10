import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok, SetorEtapas as S } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as servico from "./setor-etapas.service.ts";

const params = z.object({ localId: z.string().trim().min(1).max(120) });
const envio = z.object({
  etapas: z
    .array(z.number().int().min(1).max(S.TOTAL_ETAPAS))
    .max(S.TOTAL_ETAPAS)
    .refine((l) => new Set(l).size === l.length, "Etapa repetida.")
});

// Etapas do setor (DP bloco 14a): a janela "Etapas do setor" do DES - Estrutura.
export async function registrarRotasDpSetorEtapas(app: FastifyInstance) {
  app.get("/api/dp/setor-etapas", async (request) => ok(await servico.listar(perfilDaRequisicao(request))));
  app.get("/api/dp/setor-etapas/:localId", async (request) =>
    ok(await servico.doSetor(perfilDaRequisicao(request), params.parse(request.params).localId))
  );
  app.put("/api/dp/setor-etapas/:localId", async (request) =>
    ok(await servico.gravar(perfilDaRequisicao(request), params.parse(request.params).localId, envio.parse(request.body).etapas))
  );
}
