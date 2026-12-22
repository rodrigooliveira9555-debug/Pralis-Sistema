import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { FichaTecnica as FT, ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import {
  contasDaFichaTecnica,
  criarComponente,
  criarFichaTecnica,
  definirFichaPadrao,
  duplicarFichaTecnica,
  editarComponente,
  editarFichaTecnica,
  excluirFichaTecnica,
  obterFichaTecnica,
  obterFichasTecnicas,
  temposDoProduto
} from "./fichas-tecnicas.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(80) });

// Ficha Técnica (Bloco C, 0072). A tela nova e a Produção do site leem daqui (C2); as fichas antigas são copiadas na primeira leitura.
export async function registrarRotasFichasTecnicas(app: FastifyInstance) {
  app.get("/api/producao/fichas-tecnicas", async (request) => ok(await obterFichasTecnicas(perfilDaRequisicao(request))));
  app.get("/api/producao/fichas-tecnicas/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await obterFichaTecnica(perfilDaRequisicao(request), id));
  });
  app.post("/api/producao/fichas-tecnicas", async (request, reply) =>
    reply.status(201).send(ok(await criarFichaTecnica(perfilDaRequisicao(request), FT.fichaTecnicaEntradaSchema.parse(request.body)))));
  app.put("/api/producao/fichas-tecnicas/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await editarFichaTecnica(perfilDaRequisicao(request), id, FT.fichaTecnicaEdicaoSchema.parse(request.body)));
  });
  // As contas da ficha (custo, valor de venda, por quilo, tempos e nutrição) para a quantidade pedida (padrão: o que ela rende).
  app.get("/api/producao/fichas-tecnicas/:id/contas", async (request) => {
    const { id } = idParams.parse(request.params);
    const { quantidade } = z.object({ quantidade: z.coerce.number().positive().max(1_000_000).optional() }).parse(request.query);
    return ok(await contasDaFichaTecnica(perfilDaRequisicao(request), id, quantidade));
  });
  // RN10: o tempo de produção da ficha padrão do produto para cada quantidade (o Como se pede calcula o horário limite com ele).
  app.get("/api/producao/fichas-tecnicas/produto/:id/tempos", async (request) => {
    const { id } = idParams.parse(request.params);
    const { quantidades } = z
      .object({
        quantidades: z
          .string()
          .max(200)
          .transform((t) => [...new Set(t.split(",").map((x) => Number(x.trim())))])
          .pipe(z.array(z.number().positive().max(1_000_000)).min(1).max(10))
      })
      .parse(request.query);
    return ok(await temposDoProduto(perfilDaRequisicao(request), id, quantidades));
  });
  app.post("/api/producao/fichas-tecnicas/:id/duplicar", async (request, reply) => {
    const { id } = idParams.parse(request.params);
    return reply.status(201).send(ok(await duplicarFichaTecnica(perfilDaRequisicao(request), id)));
  });
  app.post("/api/producao/fichas-tecnicas/:id/padrao", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await definirFichaPadrao(perfilDaRequisicao(request), id));
  });
  app.delete("/api/producao/fichas-tecnicas/:id", async (request, reply) => {
    const { id } = idParams.parse(request.params);
    await excluirFichaTecnica(perfilDaRequisicao(request), id);
    return reply.status(204).send();
  });
  // Componentes da estrutura (lista por empresa; não se apagam, inativam-se).
  app.post("/api/producao/componentes", async (request, reply) =>
    reply.status(201).send(ok(await criarComponente(perfilDaRequisicao(request), FT.componenteEntradaSchema.parse(request.body)))));
  app.put("/api/producao/componentes/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ok(await editarComponente(perfilDaRequisicao(request), id, FT.componenteEntradaSchema.parse(request.body)));
  });
}
