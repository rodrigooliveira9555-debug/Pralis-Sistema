import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { aprovarReposicaoSchema, enviarPedidoSchema, lotePedidosProducaoSchema, ok, pedidoExtraSchema, previaMotorSchema } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { aprovarReposicao, cancelarPedido, enviarPedido, painel, pedidoExtra, previaDoMotor } from "./pedidos-envio.service.ts";
import { gravarLotePedidos, obterPedidosProducao } from "./pedidos.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(80) });

// P-97, entrega 6, parte 1 (0087): agendamentos, pedidos e ordens da Produção. O site antigo lê tudo e grava por lote
// (dist/producao/pedidos-api.js); as telas React das partes 3 a 5 usam as mesmas rotas.
export async function registrarRotasPedidosProducao(app: FastifyInstance) {
  app.get("/api/producao/pedidos", async (request) => ok(await obterPedidosProducao(perfilDaRequisicao(request))));
  app.post("/api/producao/pedidos/lote", { bodyLimit: 4 * 1024 * 1024 }, async (request) =>
    ok(await gravarLotePedidos(perfilDaRequisicao(request), lotePedidosProducaoSchema.parse(request.body))));
  // P-97, entrega 6, parte 4: o envio, o pedido extra, o cancelamento, a prévia do motor e a reposição aprovada, calculados no servidor.
  app.get("/api/producao/pedidos/painel", async (request) => {
    // A leitura do painel também gera o que nasce sozinho (agendados, estoque de horário, reposição automática), como a leitura dos pedidos.
    await obterPedidosProducao(perfilDaRequisicao(request));
    return ok(await painel(perfilDaRequisicao(request)));
  });
  app.post("/api/producao/pedidos/previa", async (request) => ok(await previaDoMotor(perfilDaRequisicao(request), previaMotorSchema.parse(request.body))));
  app.post("/api/producao/pedidos/extra", async (request) => ok(await pedidoExtra(perfilDaRequisicao(request), pedidoExtraSchema.parse(request.body))));
  app.post("/api/producao/pedidos/:id/enviar", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await enviarPedido(perfilDaRequisicao(request), id, enviarPedidoSchema.parse(request.body)));
  });
  app.post("/api/producao/pedidos/:id/cancelar", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await cancelarPedido(perfilDaRequisicao(request), id));
  });
  app.post("/api/producao/reposicao/aprovar", async (request) => ok(await aprovarReposicao(perfilDaRequisicao(request), aprovarReposicaoSchema.parse(request.body))));
}
