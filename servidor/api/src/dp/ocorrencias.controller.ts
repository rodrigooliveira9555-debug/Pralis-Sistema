import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as catalogo from "./ocorrencias-catalogo.service.ts";
import * as importacao from "./ocorrencias-importacao.service.ts";
import * as ocorrencias from "./ocorrencias.service.ts";
import * as ocorrenciasWhatsapp from "./ocorrencias-whatsapp.service.ts";

const params = z.object({ id: z.string().trim().min(1).max(64) });
const nivelParams = z.object({ nivel: z.string().trim().min(1).max(20) });

// DES - Ocorrências no servidor (DP bloco 08a, 0050). A ocorrência não se apaga: só cancelar (fica no histórico).
export async function registrarRotasDpOcorrencias(app: FastifyInstance) {
  app.get("/api/dp/ocorrencias", async (request) => ok(await ocorrencias.listar(perfilDaRequisicao(request))));
  app.post("/api/dp/ocorrencias", async (request, reply) =>
    reply.status(201).send(ok(await ocorrencias.gravar(perfilDaRequisicao(request), null, request.body)))
  );
  app.put("/api/dp/ocorrencias/:id", async (request) =>
    ok(await ocorrencias.gravar(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  app.post("/api/dp/ocorrencias/:id/cancelar", async (request) =>
    ok(await ocorrencias.cancelar(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  // Confirmar o aviso / lembrar o atestado pelo WhatsApp (Evolution, TESTE): sai pelo servidor ou volta o link wa.me de reserva.
  app.post("/api/dp/ocorrencias/:id/whatsapp", async (request) =>
    ok(await ocorrenciasWhatsapp.enviar(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  app.post("/api/dp/ocorrencias/importacao", async (request) => ok(await importacao.importar(perfilDaRequisicao(request), request.body)));

  // Catálogo DES - Tipos de Ocorrência e escada por reincidência (DP bloco 08c, 0053). Sem apagar: a linha se desativa.
  app.get("/api/dp/ocorrencias-catalogo", async (request) => ok(await catalogo.ler(perfilDaRequisicao(request))));
  app.post("/api/dp/ocorrencias-catalogo", async (request, reply) =>
    reply.status(201).send(ok(await catalogo.gravarLinha(perfilDaRequisicao(request), null, request.body)))
  );
  app.put("/api/dp/ocorrencias-catalogo/:id", async (request) =>
    ok(await catalogo.gravarLinha(perfilDaRequisicao(request), params.parse(request.params).id, request.body))
  );
  app.put("/api/dp/ocorrencias-catalogo/escala/:nivel", async (request) =>
    ok(await catalogo.gravarEscala(perfilDaRequisicao(request), nivelParams.parse(request.params).nivel, request.body))
  );
  app.post("/api/dp/ocorrencias-catalogo/importacao", async (request) => ok(await catalogo.importar(perfilDaRequisicao(request), request.body)));
}
