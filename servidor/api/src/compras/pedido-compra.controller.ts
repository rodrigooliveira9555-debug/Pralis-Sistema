import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok, PedidoCompra as PC } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { enviarPedido, obterPedidos } from "./pedido-compra.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(120) });

// MER - Pedido de Compra (entrega 15, parte 1; sem migration: grava no documento do Compras). Login e empresa: o gancho geral das rotas
// /api; a permissão, no serviço.
export async function registrarRotasPedidoCompra(app: FastifyInstance) {
  app.get("/api/compras/pedidos-compra", async (request) => ok(await obterPedidos(perfilDaRequisicao(request))));
  app.post("/api/compras/pedidos-compra/:id/enviar", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await enviarPedido(perfilDaRequisicao(request), id, PC.envioSchema.parse(request.body).itens));
  });
}