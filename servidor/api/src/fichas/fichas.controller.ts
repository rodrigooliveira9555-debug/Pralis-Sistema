import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { estoqueHorarioEdicaoSchema, estoqueHorarioSchema, fichaEdicaoSchema, fichaEtapa1Schema, ok, producaoDoProdutoEdicaoSchema } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { criar, editar, exigirVer, listar, obter, opcoes, resumo } from "./fichas.service.ts";
import { criarEstoque, editarEstoque, listarEstoques, salvarProducao } from "./producao-produto.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(80) });

// Ficha do Produto de Produção — Etapa 1 (passo 4). Toda rota exige sessão e lê só a empresa da sessão.
export async function registrarRotasFichas(app: FastifyInstance) {
  app.get("/api/fichas", async (request) => ok(await listar(perfilDaRequisicao(request))));

  app.get("/api/fichas/opcoes", async (request) => ok(await opcoes(perfilDaRequisicao(request))));

  // A Produção lê daqui a regra de pedido de cada fabricado (guarda no aparelho para funcionar sem internet).
  app.get("/api/fichas/resumo", async (request) => ok(await resumo(perfilDaRequisicao(request))));

  app.get("/api/fichas/item/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await obter(perfilDaRequisicao(request), id));
  });

  app.post("/api/fichas", async (request, reply) =>
    reply.status(201).send(ok(await criar(perfilDaRequisicao(request), fichaEtapa1Schema.parse(request.body)))));

  app.put("/api/fichas/item/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await editar(perfilDaRequisicao(request), id, fichaEdicaoSchema.parse(request.body)));
  });

  // MER - Produção do Produto (0028): cozinha, local do estoque, conferência e por unidade, por produto com a Etapa 1.
  app.put("/api/fichas/item/:id/producao", async (request) => {
    const { id } = idParams.parse(request.params);
    const e = producaoDoProdutoEdicaoSchema.parse(request.body);
    return ok(await salvarProducao(perfilDaRequisicao(request), id, e.producao, e.versao));
  });

  // Estoques de horário (0029, documento da Ficha 8.3): o cadastro (Configuração de estoque).
  app.get("/api/estoques-horario", async (request) => {
    const perfil = perfilDaRequisicao(request);
    exigirVer(perfil);
    return ok(await listarEstoques(perfil));
  });
  app.post("/api/estoques-horario", async (request, reply) =>
    reply.status(201).send(ok(await criarEstoque(perfilDaRequisicao(request), estoqueHorarioSchema.parse(request.body)))));
  app.put("/api/estoques-horario/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const e = estoqueHorarioEdicaoSchema.parse(request.body);
    return ok(await editarEstoque(perfilDaRequisicao(request), id, e.estoque, e.versao));
  });
}