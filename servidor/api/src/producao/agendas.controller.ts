import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { AgendaProducaoRegras as A, ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { cancelarData, criarAgenda, editarAgenda, encerrarAgenda, gerarAgora, obterAgendas } from "./agendas.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(80) });

// MER - Agenda de Produção (P-97, entrega 6, parte 3): a tela React /novo/producao/agenda.
export async function registrarRotasAgendasProducao(app: FastifyInstance) {
  app.get("/api/producao/agendas", async (request) => ok(await obterAgendas(perfilDaRequisicao(request))));
  app.post("/api/producao/agendas", async (request, reply) =>
    reply.status(201).send(ok(await criarAgenda(perfilDaRequisicao(request), A.agendaEntradaSchema.parse(request.body)))));
  app.put("/api/producao/agendas/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await editarAgenda(perfilDaRequisicao(request), id, A.agendaEdicaoSchema.parse(request.body)));
  });
  app.post("/api/producao/agendas/:id/encerrar", async (request) => {
    const { id } = idParams.parse(request.params);
    await encerrarAgenda(perfilDaRequisicao(request), id, A.agendaVersaoSchema.parse(request.body).versao);
    return ok({ encerrada: true });
  });
  app.post("/api/producao/agendas/:id/cancelar-data", async (request) => {
    const { id } = idParams.parse(request.params);
    const c = A.cancelarDataSchema.parse(request.body);
    await cancelarData(perfilDaRequisicao(request), id, c.previsto, c.versao);
    return ok({ cancelada: true });
  });
  app.post("/api/producao/agendas/:id/gerar", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await gerarAgora(perfilDaRequisicao(request), id, A.gerarAgoraSchema.parse(request.body).previsto));
  });
}