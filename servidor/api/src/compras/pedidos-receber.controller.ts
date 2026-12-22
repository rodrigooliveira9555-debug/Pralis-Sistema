import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok, PedidosReceber as PR } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { cancelar, obterPedidos, receber } from "./pedidos-receber.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(120) });

// MER - Pedidos a Receber (entrega 16; sem migration: grava no documento do Compras). Login e empresa: o gancho geral das rotas /api; a
// permissão, no serviço.
export async function registrarRotasPedidosReceber(app: FastifyInstance) {
  app.get("/api/compras/pedidos-receber", async (request) => ok(await obterPedidos(perfilDaRequisicao(request))));
  app.post("/api/compras/pedidos-receber/:id/receber", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await receber(perfilDaRequisicao(request), id, PR.recebimentoSchema.parse(request.body)));
  });
  app.post("/api/compras/pedidos-receber/:id/cancelar", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await cancelar(perfilDaRequisicao(request), id));
  });
}