import type { FastifyInstance } from "fastify";
import { lotePedidosProducaoSchema, ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { gravarLotePedidos, obterPedidosProducao } from "./pedidos.service.ts";

// P-97, entrega 6, parte 1 (0087): agendamentos, pedidos e ordens da Produção. O site antigo lê tudo e grava por lote
// (dist/producao/pedidos-api.js); as telas React das partes 3 a 5 usam as mesmas rotas.
export async function registrarRotasPedidosProducao(app: FastifyInstance) {
  app.get("/api/producao/pedidos", async (request) => ok(await obterPedidosProducao(perfilDaRequisicao(request))));
  app.post("/api/producao/pedidos/lote", { bodyLimit: 4 * 1024 * 1024 }, async (request) =>
    ok(await gravarLotePedidos(perfilDaRequisicao(request), lotePedidosProducaoSchema.parse(request.body))));
}
