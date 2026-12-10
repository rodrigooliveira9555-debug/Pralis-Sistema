import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { bemBaixaSchema, bemCriacaoSchema, bemEdicaoSchema, equipamentosDoUtensilioSchema, bemExclusaoSchema, LIMITE_CORPO_LOTE, ok, tipoProcessoSchema, transferenciaPatrimonioSchema } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { limitePorUsuario } from "../auth/limites.ts";
import { baixar, criar, criarTipoProcesso, editar, equipamentosDoUtensilio, editarTipoProcesso, excluir, obter, resumo, tiposDeProcesso, transferir, utensiliosDoEquipamento } from "./patrimonio.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(80) });
const limiteTransferencia = limitePorUsuario(60);

// Patrimônio no servidor (passo 2 da Ficha do Produto). Toda rota exige sessão (perfilDaRequisicao) e lê só a
// empresa da sessão.
export async function registrarRotasPatrimonio(app: FastifyInstance) {
  app.get("/api/patrimonio/resumo", async (request) => ok(await resumo(perfilDaRequisicao(request))));

  app.get("/api/patrimonio/bens/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await obter(perfilDaRequisicao(request), id));
  });

  // A3: os utensílios do equipamento, com a capacidade dele em cada um (leitura para a etapa da Ficha Técnica nova).
  app.get("/api/patrimonio/bens/:id/utensilios", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await utensiliosDoEquipamento(perfilDaRequisicao(request), id));
  });

  app.post("/api/patrimonio/bens", async (request, reply) =>
    reply.status(201).send(ok(await criar(perfilDaRequisicao(request), bemCriacaoSchema.parse(request.body)))));

  app.put("/api/patrimonio/bens/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await editar(perfilDaRequisicao(request), id, bemEdicaoSchema.parse(request.body)));
  });

  // Baixa patrimonial: marca Baixado (não apaga nada). Antes só o site fazia (servico.js › baixarBem).
  app.post("/api/patrimonio/bens/:id/baixa", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await baixar(perfilDaRequisicao(request), id, bemBaixaSchema.parse(request.body)));
  });

  // UT.03: em quais equipamentos o utensílio entra (um pedido só, numa transação).
  app.put("/api/patrimonio/bens/:id/equipamentos", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await equipamentosDoUtensilio(perfilDaRequisicao(request), id, equipamentosDoUtensilioSchema.parse(request.body).equipamentoIds));
  });

  app.delete("/api/patrimonio/bens/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const { versao } = bemExclusaoSchema.parse(request.query);
    return ok(await excluir(perfilDaRequisicao(request), id, versao));
  });

  app.post("/api/patrimonio/transferencia", { bodyLimit: LIMITE_CORPO_LOTE, config: limiteTransferencia }, async (request) =>
    ok(await transferir(perfilDaRequisicao(request), transferenciaPatrimonioSchema.parse(request.body))));

  app.get("/api/patrimonio/tipos-processo", async (request) => ok(await tiposDeProcesso(perfilDaRequisicao(request))));

  app.post("/api/patrimonio/tipos-processo", async (request, reply) =>
    reply.status(201).send(ok(await criarTipoProcesso(perfilDaRequisicao(request), tipoProcessoSchema.parse(request.body)))));

  app.put("/api/patrimonio/tipos-processo/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await editarTipoProcesso(perfilDaRequisicao(request), id, tipoProcessoSchema.parse(request.body)));
  });
}
