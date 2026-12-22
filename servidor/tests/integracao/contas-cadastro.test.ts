import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// CNT - Grupos de Contas (migração para TypeScript): o servidor grava nos dois documentos de sempre e a tabela `contas` acompanha.
let app: FastifyInstance;
beforeAll(async () => {
  app = await criarApp();
});
afterAll(async () => {
  await app.close();
  const { pool } = await import("../../api/src/banco/conexao.ts");
  await pool.end();
});

async function empresaPronta() {
  const admin = await criarConta("administrador");
  const { cookie } = await entrar(app, admin.email, admin.senha);
  await app.inject({
    method: "POST",
    url: "/api/documentos/importacao",
    headers: comSessao(cookie),
    payload: {
      itens: [
        { chave: "cicluz-ti-groups-v1", valor: JSON.stringify({ contas: ["CNT Banco", "CNT Cofre"], outra: ["fica"] }) },
        { chave: "cicluz-ti-account-details-v1", valor: JSON.stringify({ "CNT Banco": { document: "DOC/F", status: "ATIVA", icon: "bank-itau" } }) }
      ]
    }
  });
  return { ...admin, cookie };
}
const put = (cookie: string, caminho: string, payload: object) => app.inject({ method: "PUT", url: "/api/contas/cadastro" + caminho, headers: comSessao(cookie), payload });
const get = async (cookie: string, url: string) => (await app.inject({ method: "GET", url, headers: comSessao(cookie) })).json().data;
const conta = (p: object = {}) => ({ original: null, nome: "cnt caixa nova", documento: "DOC/NF", situacao: "ATIVA", icone: "text:CX", ...p });

describe("CNT - Grupos de Contas", () => {
  it("cria e edita: os documentos, a tabela e o que não é de conta", async () => {
    const { cookie } = await empresaPronta();
    expect((await put(cookie, "", conta())).statusCode).toBe(200);
    const r = await put(cookie, "", conta({ original: "CNT Banco", nome: "CNT Itaú", documento: null, situacao: "INATIVA", icone: "bank-itau" }));
    expect(r.json().data.contas.map((c: { nome: string }) => c.nome)).toEqual(["CNT Itaú", "CNT Cofre", "CNT Caixa Nova"]);
    // A tabela que a Transferência e os Lançamentos leem acompanhou.
    const tabela = (await get(cookie, "/api/contas")).contas;
    expect(tabela.map((c: { nome: string; situacao: string }) => [c.nome, c.situacao])).toEqual([["CNT Itaú", "INATIVA"], ["CNT Cofre", "ATIVA"], ["CNT Caixa Nova", "ATIVA"]]);
    const doc = (await get(cookie, "/api/documentos")).documentos.find((d: { chave: string }) => d.chave === "cicluz-ti-groups-v1");
    expect(JSON.parse(doc.valor).outra).toEqual(["fica"]);
  });

  it("recusa nome repetido e ordem com conta a menos; a ordem certa grava", async () => {
    const { cookie } = await empresaPronta();
    expect((await put(cookie, "", conta({ nome: "cnt COFRE" }))).statusCode).toBe(400);
    expect((await put(cookie, "/ordem", { nomes: ["CNT Cofre"] })).statusCode).toBe(400);
    const r = await put(cookie, "/ordem", { nomes: ["CNT Cofre", "CNT Banco"] });
    expect(r.json().data.contas.map((c: { nome: string }) => c.nome)).toEqual(["CNT Cofre", "CNT Banco"]);
  });

  it("cada empresa com as suas contas; sem sessão, 401", async () => {
    const a = await empresaPronta();
    const b = await empresaPronta();
    await put(a.cookie, "", conta());
    expect((await get(b.cookie, "/api/contas/cadastro")).contas).toHaveLength(2);
    expect((await app.inject({ method: "GET", url: "/api/contas/cadastro" })).statusCode).toBe(401);
  });
});
