import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ContagemEstoque as CE, ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { aprovar, encerrarAgenda, extrato, gerarAgora, obterConferencias, obterEstoque, recusar, salvarAgenda, salvarContagem } from "./estoque.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(120) });

// MER - Contagem de Estoque e o estoque por produto (entrega 13; sem migration: grava no documento do Compras). Login e empresa: o gancho
// geral das rotas /api; a permissão, no serviço.
export async function registrarRotasEstoqueCompras(app: FastifyInstance) {
  app.get("/api/compras/estoque", async (request) => ok(await obterEstoque(perfilDaRequisicao(request))));
  app.get("/api/compras/estoque/extrato", async (request) => ok(await extrato(perfilDaRequisicao(request), CE.extratoFiltroSchema.parse(request.query))));

  app.get("/api/compras/conferencias", async (request) => ok(await obterConferencias(perfilDaRequisicao(request))));
  app.post("/api/compras/conferencias/agendas", async (request, reply) =>
    reply.status(201).send(ok(await salvarAgenda(perfilDaRequisicao(request), CE.agendaConferenciaEntradaSchema.parse(request.body), null)))
  );
  app.put("/api/compras/conferencias/agendas/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await salvarAgenda(perfilDaRequisicao(request), CE.agendaConferenciaEntradaSchema.parse(request.body), id));
  });
  app.post("/api/compras/conferencias/agendas/:id/encerrar", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await encerrarAgenda(perfilDaRequisicao(request), id));
  });
  app.post("/api/compras/conferencias/agendas/:id/gerar", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await gerarAgora(perfilDaRequisicao(request), id, CE.gerarConferenciaSchema.parse(request.body).previsto));
  });
  app.put("/api/compras/conferencias/:id/contagem", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await salvarContagem(perfilDaRequisicao(request), id, CE.contagemEntradaSchema.parse(request.body)));
  });
  app.post("/api/compras/conferencias/:id/aprovar", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await aprovar(perfilDaRequisicao(request), id, CE.aprovarConferenciaSchema.parse(request.body).aprovadorId));
  });
  app.post("/api/compras/conferencias/:id/recusar", async (request) => {
    const { id } = idParams.parse(request.params);
    const e = CE.recusarConferenciaSchema.parse(request.body);
    return ok(await recusar(perfilDaRequisicao(request), id, e.aprovadorId, e.motivo));
  });
}
