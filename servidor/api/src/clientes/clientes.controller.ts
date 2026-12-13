import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { Clientes, LIMITE_CORPO_LOTE, ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import { limitePorUsuario } from "../auth/limites.ts";
import {
  criar,
  editar,
  lerTransferencia,
  listar,
  obter,
  transferir,
} from "./clientes.service.ts";

// VND - Clientes (P-71). Toda rota confere login, permissão e empresa no serviço; dados pessoais só com clientes_dados_pessoais.
const idParams = z.object({ id: z.string().trim().min(1).max(80) });
const limiteCopia = limitePorUsuario(60);

export async function registrarRotasClientes(app: FastifyInstance) {
  app.get("/api/clientes", async (request) =>
    ok(await listar(perfilDaRequisicao(request))),
  );

  app.get("/api/clientes/item/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await obter(perfilDaRequisicao(request), id));
  });

  app.post("/api/clientes", async (request, reply) =>
    reply
      .status(201)
      .send(
        ok(
          await criar(
            perfilDaRequisicao(request),
            Clientes.clienteRegistroSchema.parse(request.body),
          ),
        ),
      ),
  );

  app.put("/api/clientes/item/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(
      await editar(
        perfilDaRequisicao(request),
        id,
        Clientes.clienteEdicaoSchema.parse(request.body),
      ),
    );
  });

  app.get("/api/clientes/transferencia", async (request) =>
    ok(await lerTransferencia(perfilDaRequisicao(request))),
  );

  app.post(
    "/api/clientes/transferencia",
    { bodyLimit: LIMITE_CORPO_LOTE, config: limiteCopia },
    async (request) =>
      ok(
        await transferir(
          perfilDaRequisicao(request),
          Clientes.transferenciaClientesSchema.parse(request.body),
        ),
      ),
  );
}
