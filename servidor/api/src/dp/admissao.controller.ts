import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as exames from "./exames.service.ts";
import * as examesCargo from "./exames-cargo.service.ts";
import * as examesVaga from "./exames-vaga.service.ts";
import * as periodo from "./periodo-teste.service.ts";
import * as experiencia from "./experiencia.service.ts";
import * as checklist from "./checklist.service.ts";
import * as devolucao from "./devolucoes.service.ts";
import * as desligamento from "./desligamento.service.ts";

const params = z.object({ id: z.string().trim().min(1).max(120) });
const itemParams = z.object({ id: z.string().trim().min(1).max(120), processo: z.string().max(20), item: z.string().max(40) });
const exclusao = z.object({ versao: z.coerce.number().int().min(1) });
const chaveCargo = z.object({ chave: z.string().trim().min(1).max(120) });
const postoParams = z.object({ postoId: z.string().trim().min(1).max(80) });

// Admissão no servidor (DP bloco 05a): exames ocupacionais (DES - Exames Ocupacionais) e Período de Teste (DES - Período de Teste).
// Checklist de admissão (bloco 05b): GET /api/dp/checklist?processo=admissao e PUT do item de uma pessoa.
// A ativação continua em POST /api/dp/colaboradores/:id/situacao, que agora confere as etapas.
export async function registrarRotasDpAdmissao(app: FastifyInstance) {
  app.get("/api/dp/exames", async (request) => ok(await exames.listar(perfilDaRequisicao(request))));
  // Bloco 06: exames por cargo (periodicidade e sugestão de complementares), na seção de DES - Exames Ocupacionais.
  app.get("/api/dp/exames-cargo", async (request) => ok(await examesCargo.listar(perfilDaRequisicao(request))));
  // DES - Vinculação Rápida: os exames de vários cargos de uma vez, tudo ou nada.
  app.put("/api/dp/exames-cargo", async (request) => ok(await examesCargo.gravarLote(perfilDaRequisicao(request), request.body)));
  app.put("/api/dp/exames-cargo/:chave", async (request) =>
    ok(await examesCargo.gravar(perfilDaRequisicao(request), chaveCargo.parse(request.params).chave, request.body))
  );
  // Ficha da vaga (0071, P-81): exames próprios de um posto, que substituem os do cargo para quem está nele.
  app.get("/api/dp/exames-vaga/:postoId", async (request) =>
    ok(await examesVaga.ler(perfilDaRequisicao(request), postoParams.parse(request.params).postoId))
  );
  app.put("/api/dp/exames-vaga/:postoId", async (request) =>
    ok(await examesVaga.gravar(perfilDaRequisicao(request), postoParams.parse(request.params).postoId, request.body))
  );
  app.delete("/api/dp/exames-vaga/:postoId", async (request) =>
    ok(await examesVaga.apagar(perfilDaRequisicao(request), postoParams.parse(request.params).postoId, request.query))
  );
  app.post("/api/dp/exames", async (request, reply) =>
    reply.status(201).send(ok(await exames.gravar(perfilDaRequisicao(request), null, request.body)))
  );
  app.put("/api/dp/exames/:id", async (request) =>
    ok(await exames.gravar(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  app.delete("/api/dp/exames/:id", async (request) =>
    ok(await exames.excluir(perfilDaRequisicao(request), params.parse(request.params).id, exclusao.parse(request.query).versao))
  );
  app.put("/api/dp/colaboradores/:id/periodo-teste", async (request) =>
    ok(await periodo.gravar(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  app.post("/api/dp/colaboradores/:id/periodo-teste/decisao", async (request) =>
    ok(await periodo.decidir(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  // Contrato de experiência (0074, P-89): registrado em DES - Contrato de Trabalho, acompanhado em DES - Período de Teste.
  app.put("/api/dp/colaboradores/:id/experiencia", async (request) =>
    ok(await experiencia.gravar(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  app.get("/api/dp/checklist", async (request) =>
    ok(await checklist.listar(perfilDaRequisicao(request), (request.query as { processo?: string }).processo))
  );
  // Devolução no desligamento (0076, P-91): crachá, chave e EPI fora do Uniformes, em DES - Demissão / Desligamento.
  const paramsItem = z.object({ id: z.string().trim().min(1).max(120), item: z.string().trim().min(1).max(60) });
  app.post("/api/dp/colaboradores/:id/devolucoes", async (request) =>
    ok(await devolucao.lancar(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  app.put("/api/dp/colaboradores/:id/devolucoes/:item", async (request) => {
    const x = paramsItem.parse(request.params);
    return ok(await devolucao.gravar(perfilDaRequisicao(request), x.id, x.item, request.body));
  });
  app.post("/api/dp/colaboradores/:id/devolucoes/:item/retirar", async (request) => {
    const x = paramsItem.parse(request.params);
    return ok(await devolucao.retirar(perfilDaRequisicao(request), x.id, x.item, request.body));
  });
  app.put("/api/dp/colaboradores/:id/checklist/:processo/:item", async (request) => {
    const x = itemParams.parse(request.params);
    return ok(await checklist.gravar(perfilDaRequisicao(request), x.id, x.processo, x.item, request.body));
  });
  // Desligamento (bloco 05c): iniciar, concluir (inativa) e cancelar; só no cartão DES - Demissão / Desligamento.
  app.post("/api/dp/colaboradores/:id/desligamento", async (request) =>
    ok(await desligamento.iniciar(perfilDaRequisicao(request), params.parse(request.params).id))
  );
  app.post("/api/dp/colaboradores/:id/desligamento/concluir", async (request) =>
    ok(await desligamento.concluir(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  app.post("/api/dp/colaboradores/:id/desligamento/cancelar", async (request) =>
    ok(await desligamento.cancelar(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
}
