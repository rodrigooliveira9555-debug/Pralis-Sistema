import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  decisaoVinculoSchema,
  ok,
  PERIODOS_HISTORICO,
  precoBaseEntradaSchema,
  vinculoEntradaSchema,
} from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import {
  decidirVinculo,
  definirPrecoBase,
  historicoDeCompras,
  obterCatalogo,
  versoesDoProduto,
  vincular,
} from "./catalogo.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(120) });
const historicoQuery = z.object({
  meses: z.coerce
    .number()
    .int()
    .refine(
      (n) => (PERIODOS_HISTORICO as readonly number[]).includes(n),
      "Período: 1, 3, 6 ou 12 meses.",
    )
    .default(3),
});

// MER - Catálogo e Preço-Base (entrega 12; sem migration: grava no documento do Compras). Login e empresa: o gancho geral das rotas /api;
// a permissão, no serviço.
export async function registrarRotasCatalogoCompras(app: FastifyInstance) {
  app.get("/api/compras/catalogo", async (request) =>
    ok(await obterCatalogo(perfilDaRequisicao(request))),
  );
  app.post("/api/compras/catalogo/vinculos", async (request, reply) =>
    reply
      .status(201)
      .send(
        ok(
          await vincular(
            perfilDaRequisicao(request),
            vinculoEntradaSchema.parse(request.body),
          ),
        ),
      ),
  );
  app.post("/api/compras/catalogo/vinculos/:id/decisao", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(
      await decidirVinculo(
        perfilDaRequisicao(request),
        id,
        decisaoVinculoSchema.parse(request.body),
      ),
    );
  });
  app.get("/api/compras/precos-base/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await versoesDoProduto(perfilDaRequisicao(request), id));
  });
  app.put("/api/compras/precos-base/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(
      await definirPrecoBase(
        perfilDaRequisicao(request),
        id,
        precoBaseEntradaSchema.parse(request.body),
      ),
    );
  });
  app.get("/api/compras/historico-compras", async (request) =>
    ok(
      await historicoDeCompras(
        perfilDaRequisicao(request),
        historicoQuery.parse(request.query).meses,
      ),
    ),
  );
}
