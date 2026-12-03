import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { Conplus, ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as servico from "./conplus.service.ts";

// Área ConPlus (Saídas › API › ConPlus, tela /novo/conplus): códigos, contratos e eventos do mês no servidor.
const filtroEventos = z.object({
  cnpj: z.string().regex(/^\d{14}$/, "CNPJ com 14 números"),
  periodo: z.coerce.number().int().positive()
});
const tabelaParams = z.object({ tabela: z.string().trim().min(1).max(40) });
const idParams = z.object({ id: z.string().uuid() });

// Municípios (~5.600 linhas) passa do limite padrão de 1 MB.
const CORPO_GRANDE = { bodyLimit: 8 * 1024 * 1024 };

export async function registrarRotasConplus(app: FastifyInstance) {
  app.get("/api/conplus/codigos", async (request) => ok(await servico.resumoCodigos(perfilDaRequisicao(request))));
  app.get("/api/conplus/codigos/:tabela", async (request) =>
    ok(await servico.itensDaTabela(perfilDaRequisicao(request), tabelaParams.parse(request.params).tabela))
  );
  app.post("/api/conplus/codigos", CORPO_GRANDE, async (request) =>
    ok(await servico.importarCodigos(perfilDaRequisicao(request), Conplus.importacaoCodigosSchema.parse(request.body)))
  );

  app.get("/api/conplus/contratos", async (request) => ok(await servico.listarContratos(perfilDaRequisicao(request))));
  app.post("/api/conplus/contratos/importar", CORPO_GRANDE, async (request) =>
    ok(await servico.importarContratos(perfilDaRequisicao(request), Conplus.importacaoContratosSchema.parse(request.body)))
  );
  app.post("/api/conplus/contratos", async (request) =>
    ok(await servico.vincularContrato(perfilDaRequisicao(request), Conplus.vinculoManualSchema.parse(request.body)))
  );

  app.get("/api/conplus/eventos", async (request) => {
    const { cnpj, periodo } = filtroEventos.parse(request.query);
    return ok(await servico.listarEventos(perfilDaRequisicao(request), cnpj, periodo));
  });
  app.post("/api/conplus/eventos", async (request, reply) =>
    reply.status(201).send(ok(await servico.lancarEvento(perfilDaRequisicao(request), Conplus.lancamentoNovoSchema.parse(request.body))))
  );
  app.delete("/api/conplus/eventos/:id", async (request) =>
    ok(await servico.apagarEvento(perfilDaRequisicao(request), idParams.parse(request.params).id))
  );
}
