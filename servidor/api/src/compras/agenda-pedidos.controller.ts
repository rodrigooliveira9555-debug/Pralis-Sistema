import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { AgendaPedidos as AP, ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { cancelarData, encerrarAgenda, gerarAgora, moverData, obterAgendas, processarAgendas, salvarAgenda } from "./agenda-pedidos.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(120) });

// MER - Agenda de Pedidos (entrega 14; sem migration: grava no documento do Compras). Login e empresa: o gancho geral das rotas /api; a
// permissão, no serviço.
export async function registrarRotasAgendaPedidos(app: FastifyInstance) {
  app.get("/api/compras/agendas-pedidos", async (request) => ok(await obterAgendas(perfilDaRequisicao(request))));
  app.post("/api/compras/agendas-pedidos/processar", async (request) => ok(await processarAgendas(perfilDaRequisicao(request))));
  app.post("/api/compras/agendas-pedidos", async (request, reply) =>
    reply.status(201).send(ok(await salvarAgenda(perfilDaRequisicao(request), AP.agendaPedidoEntradaSchema.parse(request.body), null)))
  );
  app.put("/api/compras/agendas-pedidos/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await salvarAgenda(perfilDaRequisicao(request), AP.agendaPedidoEdicaoSchema.parse(request.body), id));
  });
  app.post("/api/compras/agendas-pedidos/:id/encerrar", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await encerrarAgenda(perfilDaRequisicao(request), id));
  });
  app.post("/api/compras/agendas-pedidos/:id/cancelar-data", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await cancelarData(perfilDaRequisicao(request), id, AP.dataDaAgendaSchema.parse(request.body).previsto));
  });
  app.post("/api/compras/agendas-pedidos/:id/mover-data", async (request) => {
    const { id } = idParams.parse(request.params);
    const e = AP.moverDataSchema.parse(request.body);
    return ok(await moverData(perfilDaRequisicao(request), id, e.previsto, e.data, e.hora));
  });
  app.post("/api/compras/agendas-pedidos/:id/gerar", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await gerarAgora(perfilDaRequisicao(request), id, AP.dataDaAgendaSchema.parse(request.body).previsto));
  });
}
