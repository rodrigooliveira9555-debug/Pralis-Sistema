import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Configurações › Empresa › Horários Empresa (migração para React, entrega 20; sem migration: o servidor grava no documento do Compras,
// onde o Caixa e o PDV leem). Dados 100% fictícios.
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
const DIAS = ["1", "2", "3", "4", "5", "6", "0", "feriado"];
const faixa = (abre = "", fecha = "") => ({ abre, fecha });
const semana = (mudar: Record<string, Record<string, { abre: string; fecha: string }>> = {}) => ({
  dias: Object.fromEntries(DIAS.map((k) => [k, { m: faixa(), t: faixa(), f: faixa(), ...(mudar[k] ?? {}) }]))
});
const docDe = async (cookie: string) => {
  const d = (await chamar(cookie, "GET", "/documentos?chaves=cicluz-compras-v1")).json().data.documentos[0];
  return { versao: d.versao as number, doc: JSON.parse(d.valor) as Record<string, unknown> };
};

describe("horários empresa: o servidor grava no documento do Compras", () => {
  it("lê o quadro de antes; recusa hora incompleta sem gravar; grava a semana e mantém o resto do documento", async () => {
    const conta = await criarConta("administrador");
    const { cookie } = await entrar(app, conta.email, conta.senha);
    const antes = { versao: 1, produtos: [{ id: "p-t", descricao: "PRODUTO TESTE" }], horariosEmpresa: { version: 1, dias: { "1": { m: faixa("06:00", "14:00") } } } };
    const imp = await chamar(cookie, "POST", "/documentos/importacao", { itens: [{ chave: "cicluz-compras-v1", valor: JSON.stringify(antes) }] });
    expect(imp.statusCode, imp.body).toBeLessThan(300);

    const lido = (await chamar(cookie, "GET", "/horarios-empresa")).json().data;
    expect(lido.podeEditar).toBe(true);
    expect(lido.quadro.dias["1"].m).toEqual(faixa("06:00", "14:00"));
    expect(lido.quadro.dias["feriado"].f).toEqual(faixa());

    const v0 = (await docDe(cookie)).versao;
    const ruim = await chamar(cookie, "PUT", "/horarios-empresa", semana({ "2": { t: faixa("14:00", "") } }));
    expect(ruim.statusCode).toBe(400);
    expect(ruim.json().title).toBe("Terça-feira, Tarde: informe a hora de abrir e a de fechar (ou deixe as duas vazias).");
    const igual = await chamar(cookie, "PUT", "/horarios-empresa", semana({ "0": { f: faixa("08:00", "08:00") } }));
    expect(igual.json().title).toBe("Domingo, Funcionamento: a hora de abrir e a de fechar não podem ser iguais.");
    expect((await docDe(cookie)).versao).toBe(v0);

    const salvo = await chamar(cookie, "PUT", "/horarios-empresa", semana({ "1": { m: faixa("06:00", "14:00") }, feriado: { f: faixa("22:00", "02:00") } }));
    expect(salvo.statusCode, salvo.body).toBe(200);
    expect(salvo.json().data.quadro.dias.feriado.f).toEqual(faixa("22:00", "02:00"));
    const { versao, doc } = await docDe(cookie);
    expect(versao).toBe(v0 + 1);
    const h = doc["horariosEmpresa"] as { version: number; dias: Record<string, { f: unknown }>; atualizadoEm: string };
    expect([h.version, h.dias["feriado"]!.f, typeof h.atualizadoEm]).toEqual([1, faixa("22:00", "02:00"), "string"]);
    expect((doc["produtos"] as unknown[]).length).toBe(1);
  });

  it("sem o documento do Compras não grava (409); quem só vê compras lê sem editar; sem compras, 403", async () => {
    const a = await criarConta("administrador");
    const { cookie } = await entrar(app, a.email, a.senha);
    const sem = await chamar(cookie, "PUT", "/horarios-empresa", semana());
    expect(sem.statusCode).toBe(409);
    expect(sem.json().title).toBe("Os cadastros da empresa ainda não existem no servidor: abra o site uma vez antes.");
    expect((await chamar(cookie, "GET", "/horarios-empresa")).json().data.quadro.dias["1"].m).toEqual(faixa());

    const cargo = (await chamar(cookie, "POST", "/cargos-acesso", { nome: "Só ver compras", permissoes: ["compras_visualizar"] })).json().data;
    const consulta = await criarConta("usuario", a.empresaNome);
    await chamar(cookie, "PATCH", `/usuarios/${consulta.usuarioId}`, { cargos: [cargo.id] });
    const { cookie: c } = await entrar(app, consulta.email, consulta.senha);
    expect((await chamar(c, "GET", "/horarios-empresa")).json().data.podeEditar).toBe(false);
    expect((await chamar(c, "PUT", "/horarios-empresa", semana())).statusCode).toBe(403);

    const outro = (await chamar(cookie, "POST", "/cargos-acesso", { nome: "Só lançamentos", permissoes: ["lancamentos_visualizar"] })).json().data;
    const semNada = await criarConta("usuario", a.empresaNome);
    await chamar(cookie, "PATCH", `/usuarios/${semNada.usuarioId}`, { cargos: [outro.id] });
    const { cookie: s } = await entrar(app, semNada.email, semNada.senha);
    expect((await chamar(s, "GET", "/horarios-empresa")).statusCode).toBe(403);
  });
});