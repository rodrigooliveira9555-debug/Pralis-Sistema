import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { caracteristicasPerfilSchema, ok, perfilPessoaSchema, questionarioPerfilSchema, sugestaoPerfilSchema } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as servico from "./perfis.service.ts";

// Perfis comportamentais (0019, P-67): tela de configuração (fora da Agenda) e a sugestão de quem combina com a atividade.

const pessoaParams = z.object({ usuarioId: z.string().trim().min(1).max(200) });

export async function registrarRotasPerfis(app: FastifyInstance) {
  app.get("/api/perfis", async (request) => ok(await servico.listar(perfilDaRequisicao(request))));
  app.put("/api/perfis/caracteristicas", async (request) =>
    ok(await servico.salvarCaracteristicas(perfilDaRequisicao(request), caracteristicasPerfilSchema.parse(request.body))));
  app.put("/api/perfis/pessoas/:usuarioId", async (request) => {
    const { usuarioId } = pessoaParams.parse(request.params);
    return ok(await servico.salvarPessoa(perfilDaRequisicao(request), usuarioId, perfilPessoaSchema.parse(request.body)));
  });
  app.put("/api/perfis/meu", async (request) => ok(await servico.responderQuestionario(perfilDaRequisicao(request), questionarioPerfilSchema.parse(request.body))));
  app.post("/api/perfis/sugestao", { config: { rateLimit: { max: 120, timeWindow: "1 minute" } } }, async (request) =>
    ok(await servico.sugestao(perfilDaRequisicao(request), sugestaoPerfilSchema.parse(request.body))));
}
