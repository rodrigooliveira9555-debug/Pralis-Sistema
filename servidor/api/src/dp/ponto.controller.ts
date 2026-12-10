import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok, Ponto as P } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as importacao from "./ponto-importacao.service.ts";
import * as relogios from "./ponto-relogios.service.ts";
import * as servico from "./ponto.service.ts";

const params = z.object({ id: z.string().trim().min(1).max(120) });
const paramsUuid = z.object({ id: z.string().uuid() });
// O AFD vai como texto no JSON (até 5 MB de arquivo; a folga cobre as aspas e o resto do corpo).
const CORPO_ARQUIVO = { bodyLimit: P.ARQUIVO_MAX_BYTES * 2 };

// Ponto (DP bloco 10): DES - Ponto Eletrônico Importação.
export async function registrarRotasDpPonto(app: FastifyInstance) {
  app.get("/api/dp/ponto/dia", async (request) =>
    ok(await servico.dia(perfilDaRequisicao(request), P.diaConsultaSchema.parse(request.query).data))
  );
  app.get("/api/dp/ponto/colaboradores/:id/mes", async (request) =>
    ok(
      await servico.mes(
        perfilDaRequisicao(request),
        params.parse(request.params).id,
        P.mesConsultaSchema.parse(request.query).mes
      )
    )
  );
  app.get("/api/dp/ponto/importacoes", async (request) => ok(await importacao.listar(perfilDaRequisicao(request))));
  app.post("/api/dp/ponto/importacoes", CORPO_ARQUIVO, async (request, reply) =>
    reply.status(201).send(ok(await importacao.importarArquivo(perfilDaRequisicao(request), request.body)))
  );
  app.post("/api/dp/ponto/exemplo", async (request, reply) =>
    reply.status(201).send(ok(await importacao.gerarExemplo(perfilDaRequisicao(request), request.body)))
  );
  app.delete("/api/dp/ponto/exemplo", async (request) => ok(await importacao.apagarExemplo(perfilDaRequisicao(request))));
  // Relógios (0065): cadastrar e desativar (não há apagar).
  app.post("/api/dp/ponto/relogios", async (request, reply) =>
    reply.status(201).send(ok(await relogios.cadastrar(perfilDaRequisicao(request), request.body)))
  );
  app.post("/api/dp/ponto/relogios/:id/desativar", async (request) =>
    ok(await relogios.desativar(perfilDaRequisicao(request), paramsUuid.parse(request.params).id))
  );
  app.post("/api/dp/ponto/ajustes", async (request, reply) =>
    reply.status(201).send(ok(await servico.ajustar(perfilDaRequisicao(request), request.body)))
  );
}
