import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parametroDoDocumento } from "@cicluz/shared";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// MER - Parâmetros de Custo (migração para React, entrega 1; tabela 0052). Dados 100% fictícios.
let app: FastifyInstance;
beforeAll(async () => {
  app = await criarApp();
});
afterAll(async () => {
  await app.close();
  const { pool } = await import("../../api/src/banco/conexao.ts");
  await pool.end();
});

type Metodo = "GET" | "POST" | "PUT" | "PATCH";
const chamar = (cookie: string, method: Metodo, url: string, payload?: unknown) =>
  app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
async function empresa() {
  const conta = await criarConta("administrador");
  const { cookie } = await entrar(app, conta.email, conta.senha);
  return { cookie, conta };
}
const URL = "/producao/parametros-custo";

describe("parâmetros de custo: a cópia do documento antigo", () => {
  it("só número válido entra; o resto fica vazio (nada é inventado) e o arredondamento vai às casas da coluna", () => {
    expect([parametroDoDocumento("horasMes", 220), parametroDoDocumento("horasMes", 0), parametroDoDocumento("horasMes", "220,5")]).toEqual([220, null, null]);
    expect([parametroDoDocumento("encargosPct", "80"), parametroDoDocumento("encargosPct", -1), parametroDoDocumento("encargosPct", true)]).toEqual([80, null, null]);
    expect([parametroDoDocumento("precoKwh", 0.95126), parametroDoDocumento("precoGasKg", ""), parametroDoDocumento("precoGasKg", 1e9)]).toEqual([0.9513, null, null]);
  });
});

describe("parâmetros de custo no servidor", () => {
  it("sem login: 401", async () => {
    expect((await app.inject({ method: "GET", url: "/api" + URL })).statusCode).toBe(401);
  });

  it("empresa sem nada: tudo vazio, versão 0", async () => {
    const { cookie } = await empresa();
    expect((await chamar(cookie, "GET", URL)).json().data).toEqual({ horasMes: null, encargosPct: null, precoKwh: null, precoGasKg: null, janelaCompraDias: null, versao: 0, atualizadoEm: null, atualizadoPor: null, podeEditar: true });
  });

  it("traz uma vez o que a tela antiga guardou no documento da Produção, sem mexer no documento", async () => {
    const { cookie, conta } = await empresa();
    const doc = { versao: 1, produtos: [], parametros: { horasMes: 220, encargosPct: "80", precoKwh: 0.95, precoGasKg: -3, equipe: { PADEIRO: 2 } } };
    expect((await chamar(cookie, "POST", "/documentos/importacao", { itens: [{ chave: "cicluz-producao-v1", valor: JSON.stringify(doc) }] })).statusCode).toBeLessThan(300);
    const p = (await chamar(cookie, "GET", URL)).json().data;
    expect([p.horasMes, p.encargosPct, p.precoKwh, p.precoGasKg, p.versao, p.atualizadoPor]).toEqual([220, 80, 0.95, null, 1, "copia-do-documento"]);
    // Ler de novo não copia outra vez (a versão não muda).
    expect((await chamar(cookie, "GET", URL)).json().data.versao).toBe(1);
    const { pool } = await import("../../api/src/banco/conexao.ts");
    const guardado = (await pool.query("select d.valor from documentos d join empresas e on e.id = d.empresa_id where d.chave = 'cicluz-producao-v1' and e.nome = $1", [conta.empresaNome])).rows[0];
    expect(JSON.parse(guardado.valor).parametros).toEqual(doc.parametros);
  });

  it("salva com a versão; versão velha dá conflito; regra conferida no servidor (Zod) e no banco", async () => {
    const { cookie } = await empresa();
    const primeira = await chamar(cookie, "PUT", URL, { horasMes: 200, encargosPct: 0, precoKwh: 1.1234, precoGasKg: null, versao: 0 });
    expect(primeira.statusCode).toBe(200);
    expect(primeira.json().data).toMatchObject({ horasMes: 200, encargosPct: 0, precoKwh: 1.1234, precoGasKg: null, versao: 1 });
    expect((await chamar(cookie, "PUT", URL, { horasMes: 210, encargosPct: 0, precoKwh: 1.1234, precoGasKg: 9.9, versao: 1 })).json().data.versao).toBe(2);
    const velha = await chamar(cookie, "PUT", URL, { horasMes: 999, encargosPct: 0, precoKwh: null, precoGasKg: null, versao: 1 });
    expect([velha.statusCode, velha.json().code]).toEqual([409, "VERSAO_DESATUALIZADA"]);
    const invalidos = [{ horasMes: 0 }, { encargosPct: -1 }, { precoKwh: 0.12345 }, { horasMes: 10000 }, { precoGasKg: "abc" }];
    for (const x of invalidos) {
      const r = await chamar(cookie, "PUT", URL, { horasMes: 210, encargosPct: 0, precoKwh: null, precoGasKg: null, versao: 2, ...x });
      expect(r.statusCode, JSON.stringify(x)).toBe(400);
    }
    const { pool } = await import("../../api/src/banco/conexao.ts");
    await expect(pool.query("update producao_parametros_custo set horas_mes = 0 where horas_mes = 210")).rejects.toThrow(/horas_check/);
  });

  it("cada empresa vê só os seus; quem só vê compras lê e não grava; sem acesso nenhum, 403", async () => {
    const a = await empresa();
    const b = await empresa();
    await chamar(a.cookie, "PUT", URL, { horasMes: 180, encargosPct: null, precoKwh: null, precoGasKg: null, versao: 0 });
    expect((await chamar(b.cookie, "GET", URL)).json().data.horasMes).toBeNull();

    const cargo = (await chamar(a.cookie, "POST", "/cargos-acesso", { nome: "Só ver compras", permissoes: ["compras_visualizar"] })).json().data;
    const consulta = await criarConta("usuario", a.conta.empresaNome);
    await chamar(a.cookie, "PATCH", `/usuarios/${consulta.usuarioId}`, { cargos: [cargo.id] });
    const c = (await entrar(app, consulta.email, consulta.senha)).cookie;
    const lido = (await chamar(c, "GET", URL)).json().data;
    expect([lido.horasMes, lido.podeEditar]).toEqual([180, false]);
    expect((await chamar(c, "PUT", URL, { horasMes: 1, encargosPct: null, precoKwh: null, precoGasKg: null, versao: 1 })).statusCode).toBe(403);

    // Conta com cargo que não tem nada de produtos nem de produção (a conta sem cargo nenhum recebe o acesso de antes).
    const outroCargo = (await chamar(a.cookie, "POST", "/cargos-acesso", { nome: "Só lançamentos", permissoes: ["lancamentos_visualizar"] })).json().data;
    const semNada = await criarConta("usuario", a.conta.empresaNome);
    await chamar(a.cookie, "PATCH", `/usuarios/${semNada.usuarioId}`, { cargos: [outroCargo.id] });
    const s = (await entrar(app, semNada.email, semNada.senha)).cookie;
    expect((await chamar(s, "GET", URL)).statusCode).toBe(403);
  });
});
