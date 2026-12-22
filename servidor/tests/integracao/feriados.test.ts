import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Configurações › Empresa › Feriados (migração para React, entrega 21; sem migration: o servidor grava no documento do Compras, onde a
// Abertura de Caixa lê). Dados 100% fictícios.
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
type Feriado = { id: string; date: string; name: string; createdAt?: string; updatedAt?: string; cancelledAt?: string; origem?: string };
const docDe = async (cookie: string) => {
  const d = (await chamar(cookie, "GET", "/documentos?chaves=cicluz-compras-v1")).json().data.documentos[0];
  return { versao: d.versao as number, doc: JSON.parse(d.valor) as { feriadosEmpresa: Feriado[]; produtos: unknown[] } };
};

describe("feriados: o servidor grava no documento do Compras", () => {
  it("lista os de antes; cria; recusa data repetida sem gravar; edita; cancela sem apagar", async () => {
    const conta = await criarConta("administrador");
    const { cookie } = await entrar(app, conta.email, conta.senha);
    const antes = {
      versao: 1,
      produtos: [{ id: "p-t" }],
      feriadosEmpresa: [
        { id: "fe-1", date: "2026-12-25", name: "Natal Teste", createdAt: "2026-12-01", origem: "carga-2026-2030" },
        { id: "fe-2", date: "2026-11-02", name: "Cancelado Teste", createdAt: "2026-12-01", cancelledAt: "2026-12-02" }
      ]
    };
    expect((await chamar(cookie, "POST", "/documentos/importacao", { itens: [{ chave: "cicluz-compras-v1", valor: JSON.stringify(antes) }] })).statusCode).toBeLessThan(300);
    const lido = (await chamar(cookie, "GET", "/feriados")).json().data;
    expect(lido).toEqual({ feriados: [{ id: "fe-1", date: "2026-12-25", name: "Natal Teste" }], podeEditar: true });

    const criado = await chamar(cookie, "POST", "/feriados", { date: "2027-01-01", name: " Confraternização Teste " });
    expect(criado.statusCode, criado.body).toBe(200);
    const novo = criado.json().data.feriados.find((h: Feriado) => h.date === "2027-01-01");
    expect(novo.name).toBe("Confraternização Teste");
    const v1 = (await docDe(cookie)).versao;
    const repetido = await chamar(cookie, "POST", "/feriados", { date: "2026-12-25", name: "Outro Teste" });
    expect([repetido.statusCode, repetido.json().title]).toEqual([400, "Já existe um feriado nesta data: Natal Teste."]);
    expect((await chamar(cookie, "POST", "/feriados", { date: "2026-02-30", name: "Data Ruim Teste" })).json().title).toBe("Informe a data do feriado (DD/MM/AA).");
    expect((await docDe(cookie)).versao).toBe(v1);

    expect((await chamar(cookie, "PUT", "/feriados/fe-1", { date: "2026-12-24", name: "Véspera Teste" })).statusCode).toBe(200);
    expect((await chamar(cookie, "PUT", "/feriados/fe-2", { date: "2026-11-03", name: "Volta Teste" })).statusCode).toBe(404);
    expect((await chamar(cookie, "POST", "/feriados/" + novo.id + "/cancelar")).statusCode).toBe(200);
    const { doc } = await docDe(cookie);
    const porId = new Map(doc.feriadosEmpresa.map((h) => [h.id, h]));
    expect(doc.feriadosEmpresa.length).toBe(3);
    expect([porId.get("fe-1")!.date, porId.get("fe-1")!.name, porId.get("fe-1")!.origem, typeof porId.get("fe-1")!.updatedAt]).toEqual(["2026-12-24", "Véspera Teste", "carga-2026-2030", "string"]);
    expect(typeof porId.get(novo.id)!.cancelledAt).toBe("string");
    expect(doc.produtos.length).toBe(1);
    expect((await chamar(cookie, "GET", "/feriados")).json().data.feriados.map((h: Feriado) => h.id)).toEqual(["fe-1"]);
  });

  it("sem o documento do Compras não grava (409); quem só vê compras lê sem editar; sem compras, 403", async () => {
    const a = await criarConta("administrador");
    const { cookie } = await entrar(app, a.email, a.senha);
    const sem = await chamar(cookie, "POST", "/feriados", { date: "2026-12-25", name: "Natal Teste" });
    expect([sem.statusCode, sem.json().title]).toEqual([409, "Os cadastros da empresa ainda não existem no servidor: abra o site uma vez antes."]);
    const cargo = (await chamar(cookie, "POST", "/cargos-acesso", { nome: "Só ver compras", permissoes: ["compras_visualizar"] })).json().data;
    const consulta = await criarConta("usuario", a.empresaNome);
    await chamar(cookie, "PATCH", `/usuarios/${consulta.usuarioId}`, { cargos: [cargo.id] });
    const { cookie: c } = await entrar(app, consulta.email, consulta.senha);
    expect((await chamar(c, "GET", "/feriados")).json().data).toEqual({ feriados: [], podeEditar: false });
    expect((await chamar(c, "POST", "/feriados", { date: "2026-12-25", name: "Natal Teste" })).statusCode).toBe(403);
    const outro = (await chamar(cookie, "POST", "/cargos-acesso", { nome: "Só lançamentos", permissoes: ["lancamentos_visualizar"] })).json().data;
    const semNada = await criarConta("usuario", a.empresaNome);
    await chamar(cookie, "PATCH", `/usuarios/${semNada.usuarioId}`, { cargos: [outro.id] });
    const { cookie: s } = await entrar(app, semNada.email, semNada.senha);
    expect((await chamar(s, "GET", "/feriados")).statusCode).toBe(403);
  });
});