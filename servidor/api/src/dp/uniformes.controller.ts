import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as importacao from "./uniformes-importacao.service.ts";
import * as uniformes from "./uniformes.service.ts";
import * as vaga from "./uniformes-vaga.service.ts";

const params = z.object({ id: z.string().trim().min(1).max(64) });
const peca = z.object({ peca: z.string().trim().min(1).max(20) });
const posto = z.object({ postoId: z.string().trim().min(1).max(80) });

// Uniformes no servidor (DP bloco 07a, 0041): DES - Uniformes Entrega (-) Recebimento (+), DES - Uniformes Compras, o controle de
// estoque (Estoque › DES - Uniformes) e o vínculo cargo × peça (DES - Tipos de Uniforme). Lançamento e compra não se apagam: só cancelar.
export async function registrarRotasDpUniformes(app: FastifyInstance) {
  app.get("/api/dp/uniformes", async (request) => ok(await uniformes.listar(perfilDaRequisicao(request))));
  app.post("/api/dp/uniformes/movimentos", async (request, reply) =>
    reply.status(201).send(ok(await uniformes.gravarMovimento(perfilDaRequisicao(request), null, request.body)))
  );
  app.put("/api/dp/uniformes/movimentos/:id", async (request) =>
    ok(await uniformes.gravarMovimento(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  app.post("/api/dp/uniformes/movimentos/:id/cancelar", async (request) =>
    ok(await uniformes.cancelarMovimento(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  // Bloco 07b: data do termo de responsabilidade assinado (só entrega).
  app.post("/api/dp/uniformes/movimentos/:id/termo", async (request) =>
    ok(await uniformes.marcarTermo(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  app.post("/api/dp/uniformes/compras", async (request, reply) =>
    reply.status(201).send(ok(await uniformes.gravarCompra(perfilDaRequisicao(request), null, request.body)))
  );
  app.put("/api/dp/uniformes/compras/:id", async (request) =>
    ok(await uniformes.gravarCompra(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  app.post("/api/dp/uniformes/compras/:id/cancelar", async (request) =>
    ok(await uniformes.cancelarCompra(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  app.put("/api/dp/uniformes/pecas/:peca", async (request) =>
    ok(await uniformes.gravarPeca(perfilDaRequisicao(request), peca.parse(request.params).peca, request.body))
  );
  app.put("/api/dp/uniformes/cargos", async (request) => ok(await uniformes.gravarCargos(perfilDaRequisicao(request), request.body)));
  // Ficha da vaga (0071, P-81): o kit próprio de um posto substitui o do cargo para quem está nele; apagar volta ao do cargo.
  app.put("/api/dp/uniformes/vagas/:postoId", async (request) =>
    ok(await vaga.gravar(perfilDaRequisicao(request), posto.parse(request.params).postoId, request.body))
  );
  app.delete("/api/dp/uniformes/vagas/:postoId", async (request) =>
    ok(await vaga.apagar(perfilDaRequisicao(request), posto.parse(request.params).postoId, request.query))
  );
  app.post("/api/dp/uniformes/importacao", async (request) => ok(await importacao.importar(perfilDaRequisicao(request), request.body)));
}
