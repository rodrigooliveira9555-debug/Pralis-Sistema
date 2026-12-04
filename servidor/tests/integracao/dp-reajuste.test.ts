import { formatarNomeSistema } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// DES - Atualização Salários Dissídio Coletivo (DP bloco 03c): a tela grava o documento cicluz-salarios-vigencias-v1 com o
// nome do cargo formatado, como o site sempre gravou ("FAXINEIRO" → "Faxineiro"). GET /api/salarios/vigentes passa a achar
// esse salário (antes comparava com o nome cru e não achava nada). Dados fictícios.

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: string;

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  admin = (await entrar(app, a.email, a.senha)).cookie;
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

const get = async (url: string) => {
  const r = await app.inject({ method: "GET", url, headers: comSessao(admin) });
  expect(r.statusCode).toBe(200);
  return r.json<{ data: Record<string, unknown> }>().data;
};

describe("salário vigente com o nome do cargo como o site grava", () => {
  it("cargo de referência em maiúsculas acha o salário gravado com o nome formatado; nome errado não acha", async () => {
    // Empresa nova: a importação inicial libera a gravação de documentos e monta a tabela de cargos (não depende de outro teste).
    const importacao = await app.inject({
      method: "POST",
      url: "/api/documentos/importacao",
      headers: comSessao(admin),
      payload: { itens: [{ chave: "cicluz-cargos-referencia-v1", valor: "{}" }] }
    });
    expect(importacao.statusCode).toBe(201);
    const { cargos } =(await get("/api/cargos")) as { cargos: Array<{ chave: string; nome: string }> };
    const maiusculo = cargos.find((c) => c.chave.startsWith("ref:") && c.nome === c.nome.toLocaleUpperCase("pt-BR"));
    expect(maiusculo).toBeDefined();
    const nomeTela = formatarNomeSistema(maiusculo!.nome);
    expect(nomeTela).not.toBe(maiusculo!.nome);

    const historico = [
      { start: "2026-01-01", note: "", values: [{ key: maiusculo!.chave, nome: nomeTela, valor: 1668 }] },
      { start: "2027-01-01", note: "Convenção 2027", values: [{ key: maiusculo!.chave, nome: nomeTela, valor: 1759.74 }] },
      { start: "2027-01-01", note: "", values: [{ key: maiusculo!.chave, nome: "Outro Nome", valor: 9999 }] }
    ];
    const gravar = await app.inject({
      method: "PUT",
      url: "/api/documentos",
      headers: comSessao(admin),
      payload: { itens: [{ chave: "cicluz-salarios-vigencias-v1", valor: JSON.stringify(historico), versaoBase: 0 }] }
    });
    expect(gravar.statusCode).toBe(200);

    const antes = (await get("/api/salarios/vigentes?data=2026-12-03")) as { salarios: unknown[] };
    expect(antes.salarios).toEqual([expect.objectContaining({ cargoChave: maiusculo!.chave, valorReais: "1668.0000", inicio: "2026-01-01" })]);
    // Em 2027 o lançamento com outro nome (de um cargo que ocupava a mesma chave) não vale; vale o de nome certo.
    const depois = (await get("/api/salarios/vigentes?data=2027-02-01")) as { salarios: unknown[] };
    expect(depois.salarios).toEqual([expect.objectContaining({ cargoChave: maiusculo!.chave, valorReais: "1759.7400", inicio: "2027-01-01" })]);
  });
});
