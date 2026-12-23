import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  abastecerSchema,
  aprovarReposicaoSchema,
  conferirLojaSchema,
  enviarPedidoSchema,
  fecharPedidoSchema,
  lotePedidosProducaoSchema,
  marcarEtapaSchema,
  ok,
  pedidoExtraSchema,
  previaMotorSchema
} from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { abastecer, conferirNaLoja, fecharPedido, painelAbastecimento } from "./abastecimento.service.ts";
import { relatorioProducao } from "./relatorio.service.ts";
import { mapaDoDia, marcarEtapa } from "./execucao.service.ts";
import { aprovarReposicao, cancelarPedido, enviarPedido, painel, pedidoExtra, previaDoMotor } from "./pedidos-envio.service.ts";
import { gravarLotePedidos, obterPedidosProducao } from "./pedidos.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(80) });

// P-97, entrega 6, parte 1 (0087): agendamentos, pedidos e ordens da Produção. As telas React leem e gravam
// por aqui; o lote também recebe a fila de um aparelho que ficou sem internet (telas-site/src/base/producao/pedidos-agendados.ts).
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
  // P-97, entrega 6, parte 5: o Abastecimento (a saída para a loja, a conferência na loja e o fechamento), com o estoque do Compras junto.
  app.get("/api/producao/abastecimento", async (request) => ok(await painelAbastecimento(perfilDaRequisicao(request))));
  app.post("/api/producao/pedidos/:id/abastecer", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await abastecer(perfilDaRequisicao(request), id, abastecerSchema.parse(request.body)));
  });
  app.post("/api/producao/pedidos/:id/conferir-loja", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await conferirNaLoja(perfilDaRequisicao(request), id, conferirLojaSchema.parse(request.body)));
  });
  app.post("/api/producao/pedidos/:id/fechar", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await fecharPedido(perfilDaRequisicao(request), id, fecharPedidoSchema.parse(request.body)));
  });
  // P-97, entrega 7: os relatórios da produção (por produto, por dia, por profissional e as estimativas).
  app.get("/api/producao/relatorio", async (request) => {
    const q = z.object({ de: z.string().max(10).optional(), ate: z.string().max(10).optional() }).parse(request.query);
    return ok(await relatorioProducao(perfilDaRequisicao(request), q));
  });
  // P-97, entrega 8: a execução da ordem (o Mapa de Produção); a ordem pronta baixa o estoque do Compras na mesma transação.
  app.post("/api/producao/ordens/:id/etapas/:numero", async (request) => {
    const { id, numero } = z.object({ id: z.string().trim().min(1).max(80), numero: z.coerce.number().int().positive().max(999) }).parse(request.params);
    return ok(await marcarEtapa(perfilDaRequisicao(request), id, numero, marcarEtapaSchema.parse(request.body)));
  });
  app.get("/api/producao/mapa", async (request) => {
    const { dia } = z.object({ dia: z.string().max(10).optional() }).parse(request.query);
    return ok(await mapaDoDia(perfilDaRequisicao(request), dia));
  });
}
