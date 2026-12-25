import type { FastifyInstance } from "fastify";
import { CamposObrigatorios as C, ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { gravar, obter } from "./campos-obrigatorios.service.ts";

// Campo obrigatório configurável (P-108, 0111). O login e a empresa vêm da checagem global de /api (perfilDaRequisicao); a regra de
// quem grava está no service.
export async function registrarRotasCamposObrigatorios(app: FastifyInstance) {
  app.get("/api/campos-obrigatorios/:formulario", async (request) =>
    ok(await obter(perfilDaRequisicao(request), C.formularioParamsSchema.parse(request.params).formulario))
  );
  app.put("/api/campos-obrigatorios/:formulario", async (request) =>
    ok(
      await gravar(
        perfilDaRequisicao(request),
        C.formularioParamsSchema.parse(request.params).formulario,
        C.gravarCamposObrigatoriosSchema.parse(request.body)
      )
    )
  );
}
