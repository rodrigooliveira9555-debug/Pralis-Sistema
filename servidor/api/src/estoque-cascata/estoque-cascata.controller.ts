import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { contagemNivelSchema, entradaNivelSchema, ok, transferenciaNivelSchema } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { contar, entrar, listar, niveisParaCadastro, transferir } from "./estoque-cascata.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(80) });

// Estoque em cascata (Bloco D, 0073). Toda rota exige sessão e lê só a empresa da sessão. Os níveis são gravados com o produto
// (POST/PUT /api/produtos, campo estoqueNiveis); aqui ficam a leitura e a operação do dia a dia.
export async function registrarRotasEstoqueCascata(app: FastifyInstance) {
  app.get("/api/estoque-cascata", async (request) => ok(await listar(perfilDaRequisicao(request))));
  app.get("/api/estoque-cascata/produto/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await niveisParaCadastro(perfilDaRequisicao(request), id));
  });
  app.post("/api/estoque-cascata/transferencias", async (request) => ok(await transferir(perfilDaRequisicao(request), transferenciaNivelSchema.parse(request.body))));
  app.post("/api/estoque-cascata/contagens", async (request) => ok(await contar(perfilDaRequisicao(request), contagemNivelSchema.parse(request.body))));
  app.post("/api/estoque-cascata/entradas", async (request) => ok(await entrar(perfilDaRequisicao(request), entradaNivelSchema.parse(request.body))));
}
