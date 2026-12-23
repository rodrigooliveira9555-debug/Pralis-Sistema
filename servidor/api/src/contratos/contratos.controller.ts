import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ContratoDocumento as CD, ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { documentoDoContrato, listarPasta } from "./contratos.service.ts";

const pasta = z.enum(CD.CHAVES_PASTAS);
const pastaParams = z.object({ pasta });
const contratoParams = z.object({ pasta, id: z.string().trim().min(1).max(200) });

// Pastas de contratos (migração para React, 22/12/2026): só leitura. Login e empresa: o gancho geral das rotas /api; quem vê, no serviço.
export async function registrarRotasContratos(app: FastifyInstance) {
  app.get("/api/contratos/:pasta", async (request) => ok(await listarPasta(perfilDaRequisicao(request), pastaParams.parse(request.params).pasta)));
  app.get("/api/contratos/:pasta/:id", async (request) => {
    const p = contratoParams.parse(request.params);
    return ok(await documentoDoContrato(perfilDaRequisicao(request), p.pasta, p.id));
  });
}
