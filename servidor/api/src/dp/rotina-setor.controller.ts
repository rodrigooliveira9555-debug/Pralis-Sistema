import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok, RotinaSetor as RS } from "@cicluz/shared";
import { sincronizarRotinas } from "../agenda/rotina-area.service.ts";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as servico from "./rotina-setor.service.ts";

const params = z.object({ cargoId: RS.cargoIdSchema });

// Rotina do setor (DP 14.5): o bloco "Rotina do setor na Agenda" da DES - Ficha de Cargos.
export async function registrarRotasDpRotinaSetor(app: FastifyInstance) {
  app.get("/api/dp/rotina-setor/:cargoId", async (request) =>
    ok(await servico.ler(perfilDaRequisicao(request), params.parse(request.params).cargoId))
  );
  app.put("/api/dp/rotina-setor/:cargoId", async (request) => {
    const perfil = perfilDaRequisicao(request);
    const { cargoId } = params.parse(request.params);
    await servico.levar(perfil, cargoId, RS.envioSchema.parse(request.body));
    // As cópias de cada pessoa saem agora (a Agenda também sincroniza a cada leitura): um erro aqui fica no registro e não desfaz a gravação.
    try {
      await sincronizarRotinas(perfil.empresa.id);
    } catch (e) {
      request.log.error({ err: e }, "dp: rotina do setor gravada, mas as cópias não sincronizaram");
    }
    return ok(await servico.ler(perfil, cargoId));
  });
}
