import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok, RotinaSetor as RS } from "@cicluz/shared";
import { sincronizarRotinas } from "../agenda/rotina-area.service.ts";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as servico from "./rotina-setor.service.ts";

const params = z.object({ cargoId: RS.cargoIdSchema });
const paramsVaga = z.object({ postoId: RS.postoIdSchema });
// Cada pedido grava até 50 modelos e sincroniza a empresa: limite próprio, abaixo do geral.
const limiteGravar = { rateLimit: { max: 20, timeWindow: "1 minute" } };

// Rotina do setor (DP 14.5): o bloco "Rotina do setor na Agenda" da DES - Ficha de Cargos.
export async function registrarRotasDpRotinaSetor(app: FastifyInstance) {
  app.get("/api/dp/rotina-setor/:cargoId", async (request) =>
    ok(await servico.ler(perfilDaRequisicao(request), params.parse(request.params).cargoId))
  );
  app.put("/api/dp/rotina-setor/:cargoId", { config: limiteGravar }, async (request) => {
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
  // Rotina da vaga (ficha da vaga, 0071; P-81 D4): só quem está no posto recebe, e sai da rotina do cargo.
  app.get("/api/dp/rotina-vaga/:postoId", async (request) =>
    ok(await servico.lerVaga(perfilDaRequisicao(request), paramsVaga.parse(request.params).postoId))
  );
  app.put("/api/dp/rotina-vaga/:postoId", { config: limiteGravar }, async (request) => {
    const perfil = perfilDaRequisicao(request);
    const { postoId } = paramsVaga.parse(request.params);
    await servico.levarVaga(perfil, postoId, RS.envioVagaSchema.parse(request.body));
    try {
      await sincronizarRotinas(perfil.empresa.id);
    } catch (e) {
      request.log.error({ err: e }, "dp: rotina da vaga gravada, mas as cópias não sincronizaram");
    }
    return ok(await servico.lerVaga(perfil, postoId));
  });
}
