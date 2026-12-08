import type { Uniformes as U } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// EPI com CA (DP bloco 07d, migration 0048; Marco, 08/12/2026): o nº e a validade do CA ficam na peça, os dois juntos ou os dois vazios.
// A tela antiga (em cache, sem os campos) não apaga o CA gravado. CA vencido só avisa na tela: o servidor não bloqueia. Dados fictícios.

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: string;

const pedir = async (method: "GET" | "PUT", url: string, payload?: unknown) => {
  const r = await app.inject({ method, url, headers: comSessao(admin), ...(payload ? { payload } : {}) });
  return { status: r.statusCode, corpo: r.json<{ data: U.GravacaoResposta; code?: string }>() };
};
const URL_PECA = "/api/dp/uniformes/pecas/uni-07";
const peca = async () => (await pedir("GET", "/api/dp/uniformes")).corpo.data.pecas.find((p) => p.pecaId === "uni-07")!;
const base = { estoqueInicial: 2, custoCentavos: null, vendaCentavos: 1500 };

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  admin = (await entrar(app, a.email, a.senha)).cookie;
  const importacao = await app.inject({
    method: "POST",
    url: "/api/documentos/importacao",
    headers: comSessao(admin),
    payload: {
      itens: [
        { chave: "cicluz-uniformes-tipos-v1", valor: JSON.stringify({ version: 1, tipos: [{ id: "uni-07", name: "LUVA TÉRMICA FICTÍCIA", category: "EPI" }] }) }
      ]
    }
  });
  expect(importacao.statusCode).toBe(201);
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

describe("EPI com CA (07d)", () => {
  it("grava o nº e a validade do CA e devolve na lista", async () => {
    const r = await pedir("PUT", URL_PECA, { ...base, caNumero: "41987", caValidade: "2026-01-10", versao: null });
    expect(r.status).toBe(200);
    expect(await peca()).toMatchObject({ caNumero: "41987", caValidade: "2026-01-10", versao: 1 });
  });

  it("a tela antiga, sem os campos do CA, não apaga o CA gravado", async () => {
    expect((await pedir("PUT", URL_PECA, { ...base, estoqueInicial: 3, versao: 1 })).status).toBe(200);
    expect(await peca()).toMatchObject({ estoqueInicial: 3, caNumero: "41987", caValidade: "2026-01-10", versao: 2 });
  });

  it("recusa nº sem validade, validade sem nº e nº com letra", async () => {
    expect((await pedir("PUT", URL_PECA, { ...base, caNumero: "41987", caValidade: null, versao: 2 })).status).toBe(400);
    expect((await pedir("PUT", URL_PECA, { ...base, caNumero: null, caValidade: "2026-01-10", versao: 2 })).status).toBe(400);
    expect((await pedir("PUT", URL_PECA, { ...base, caNumero: "41987", versao: 2 })).status).toBe(400);
    expect((await pedir("PUT", URL_PECA, { ...base, caNumero: "CA41987", caValidade: "2026-01-10", versao: 2 })).status).toBe(400);
    expect((await pedir("PUT", URL_PECA, { ...base, caNumero: "1234567", caValidade: "2026-01-10", versao: 2 })).status).toBe(400);
    expect((await peca()).versao).toBe(2);
  });

  it("null nos dois apaga o CA", async () => {
    expect((await pedir("PUT", URL_PECA, { ...base, caNumero: null, caValidade: null, versao: 2 })).status).toBe(200);
    expect(await peca()).toMatchObject({ caNumero: null, caValidade: null, versao: 3 });
  });

  it("o banco recusa nº sem validade, validade sem nº e nº com letra (CHECK da 0048)", async () => {
    await expect(pool.query(`UPDATE uniforme_pecas SET ca_numero = '123' WHERE peca_id = 'uni-07'`)).rejects.toThrow(/uniforme_pecas_ca_check/);
    // NULL no regex daria NULL, e CHECK com NULL passa: por isso o "ca_numero IS NOT NULL" explícito (revisão 07d, Marco aprovou em 08/12).
    await expect(pool.query(`UPDATE uniforme_pecas SET ca_validade = '2026-01-10' WHERE peca_id = 'uni-07'`)).rejects.toThrow(/uniforme_pecas_ca_check/);
    await expect(
      pool.query(`UPDATE uniforme_pecas SET ca_numero = 'ABC', ca_validade = '2026-01-10' WHERE peca_id = 'uni-07'`)
    ).rejects.toThrow(/uniforme_pecas_ca_check/);
  });
});
