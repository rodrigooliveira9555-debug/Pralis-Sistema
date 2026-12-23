import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { fornecedorEnvioSchema, funcaoEnvioSchema, modeloEnvioSchema, ok } from "@cicluz/shared";
import { perfilDaRequisicao } from "../auth/guards.ts";
import * as servico from "./fornecedores.service.ts";

const idParams = z.object({ id: z.string().trim().min(1).max(120) });
const situacaoSchema = z.strictObject({ situacao: z.enum(["ativo", "inativo"]) });
// Um cadastro com o contrato inteiro (até 40 cláusulas de 4.000 letras) passa do limite comum do corpo.
const corpo = { bodyLimit: 1024 * 1024 };

// MER e DES - Fornecedores (migração para React, 22/12/2026; migration 0102). Login e empresa: o gancho geral das rotas /api; quem lê, quem
// grava e quem vê os dados pessoais, no serviço.
export async function registrarRotasFornecedores(app: FastifyInstance) {
  // Tem CPF, WhatsApp e RG: nenhuma cópia fica no navegador nem no caminho.
  app.addHook("onSend", async (r, reply) => {
    if (r.url.startsWith("/api/fornecedores")) reply.header("cache-control", "no-store");
  });
  app.get("/api/fornecedores", async (r) => ok(await servico.listarFornecedores(perfilDaRequisicao(r))));
  app.get("/api/fornecedores/apoio", async (r) => ok(await servico.apoioDoCadastro(perfilDaRequisicao(r))));
  app.get("/api/fornecedores/:id", async (r) => ok(await servico.obterFornecedor(perfilDaRequisicao(r), idParams.parse(r.params).id)));
  app.post("/api/fornecedores", corpo, async (r) => ok(await servico.salvarFornecedor(perfilDaRequisicao(r), null, fornecedorEnvioSchema.parse(r.body))));
  app.put("/api/fornecedores/:id", corpo, async (r) => ok(await servico.salvarFornecedor(perfilDaRequisicao(r), idParams.parse(r.params).id, fornecedorEnvioSchema.parse(r.body))));
  app.post("/api/fornecedores/:id/situacao", async (r) => ok(await servico.mudarSituacao(perfilDaRequisicao(r), idParams.parse(r.params).id, situacaoSchema.parse(r.body).situacao)));
  app.delete("/api/fornecedores/:id", async (r) => ok(await servico.excluirFornecedor(perfilDaRequisicao(r), idParams.parse(r.params).id)));

  app.post("/api/funcoes-prestador", async (r) => ok(await servico.criarFuncao(perfilDaRequisicao(r), funcaoEnvioSchema.parse(r.body))));
  app.put("/api/funcoes-prestador/:id", async (r) => ok(await servico.editarFuncao(perfilDaRequisicao(r), idParams.parse(r.params).id, funcaoEnvioSchema.parse(r.body))));
  app.delete("/api/funcoes-prestador/:id", async (r) => ok(await servico.excluirFuncao(perfilDaRequisicao(r), idParams.parse(r.params).id)));

  app.post("/api/modelos-contrato", corpo, async (r) => ok(await servico.salvarModelo(perfilDaRequisicao(r), null, modeloEnvioSchema.parse(r.body))));
  app.put("/api/modelos-contrato/:id", corpo, async (r) => ok(await servico.salvarModelo(perfilDaRequisicao(r), idParams.parse(r.params).id, modeloEnvioSchema.parse(r.body))));
}
