import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";
import { criarFabricado } from "./fabricado.ts";

// MER - Locais de Produção (migração para React, entrega 2; tabelas da 0055). Dados 100% fictícios.
let app: FastifyInstance;
beforeAll(async () => {
  app = await criarApp();
});
afterAll(async () => {
  await app.close();
  const { pool } = await import("../../api/src/banco/conexao.ts");
  await pool.end();
});

type Metodo = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
const chamar = (cookie: string, method: Metodo, url: string, payload?: unknown) =>
  app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
const COMPRAS = { empresas: [{ id: "emp-m", nomeFantasia: "Matriz Teste", vinculo: "matriz" }, { id: "emp-f", nomeFantasia: "Filial Teste", vinculo: "filial" }] };
async function empresa(documentos: Record<string, unknown> = {}) {
  const conta = await criarConta("administrador");
  const { cookie } = await entrar(app, conta.email, conta.senha);
  const itens = Object.entries({ "cicluz-compras-v1": COMPRAS, ...documentos }).map(([chave, v]) => ({ chave, valor: JSON.stringify(v) }));
  await chamar(cookie, "POST", "/documentos/importacao", { itens });
  return { cookie, conta };
}
const local = (extra: Record<string, unknown> = {}) => ({ nome: "Cozinha Central", localId: "s-cozinha", unidadeId: "emp-m", modelo: "unificada", atende: ["emp-m", "emp-f"], ativo: true, ...extra });

describe("locais de produção: a cópia única do documento antigo", () => {
  it("traz as cozinhas válidas (mesmo id), a regra por vínculo e a equipe; uma vez só", async () => {
    const producao = {
      versao: 1,
      locaisProducao: [
        { id: "lp-central", nome: "Cozinha Central", localId: "s-cozinha", empresaId: "emp-m", modelo: "unificada", atende: ["emp-m", "emp-f"], ativo: true },
        { id: "lp-repetida", nome: "cozinha  CENTRAL", localId: "s-outro", empresaId: "emp-m", modelo: "individual", atende: [] },
        { id: "lp-sem-lugar", nome: "Sem lugar", empresaId: "emp-m", modelo: "individual" }
      ],
      parametros: { horasMes: 220, regrasVinculo: { grupo: "compra_venda", franquia: "", parceira: "xx" }, equipe: { padeiro: 2, ajudante: 0, Confeiteiro: "a" } }
    };
    const { cookie } = await empresa({ "cicluz-producao-v1": producao });
    const r = (await chamar(cookie, "GET", "/producao/locais")).json().data;
    // A repetida (mesmo nome) não entra; a sem lugar entra com o lugar vazio (cadastro antigo incompleto não se perde).
    expect(r.locais.map((l: { id: string; localId: string }) => [l.id, l.localId])).toEqual([["lp-central", "s-cozinha"], ["lp-sem-lugar", ""]]);
    expect(r.locais[0]).toMatchObject({ nome: "Cozinha Central", unidadeId: "emp-m", modelo: "unificada", atende: ["emp-m", "emp-f"], ativo: true, versao: 1, usos: 0 });
    expect(r.regras).toEqual({ matriz: "transferencia", filial: "transferencia", grupo: "compra_venda", franquia: "", parceira: "compra_venda", associado: "" });
    expect(r.equipe).toEqual({ PADEIRO: 2 });
    expect(r.podeEditar).toBe(true);
    // Apagou a cozinha: ela não volta do documento na leitura seguinte.
    expect((await chamar(cookie, "DELETE", "/producao/locais/lp-central")).statusCode).toBe(204);
    expect((await chamar(cookie, "GET", "/producao/locais")).json().data.locais.map((l: { id: string }) => l.id)).toEqual(["lp-sem-lugar"]);
  });
});

describe("locais de produção no servidor", () => {
  it("cria e edita com as regras de antes: nome único (sem acento e caixa), unidade existente, unificada com unidades marcadas", async () => {
    const { cookie } = await empresa();
    const criado = await chamar(cookie, "POST", "/producao/locais", local());
    expect(criado.statusCode).toBe(201);
    const c = criado.json().data;
    expect([c.id.startsWith("lp-"), c.versao, c.atende]).toEqual([true, 1, ["emp-m", "emp-f"]]);
    const casos: [Record<string, unknown>, string][] = [
      [{ nome: "cozinha cêntral" }, "nome"],
      [{ nome: "Outra", unidadeId: "emp-x" }, "unidadeId"],
      [{ nome: "Outra", atende: [] }, "atende"],
      [{ nome: "Outra", atende: ["emp-m", "emp-x"] }, "atende"],
      [{ nome: "Outra", unidadeId: null }, "unidadeId"]
    ];
    for (const [extra, campo] of casos) {
      const r = await chamar(cookie, "POST", "/producao/locais", local(extra));
      expect([r.statusCode, r.json().details?.campo], JSON.stringify(extra)).toEqual([400, campo]);
    }
    expect((await chamar(cookie, "POST", "/producao/locais", local({ nome: "X" }))).statusCode).toBe(400);
    expect((await chamar(cookie, "POST", "/producao/locais", local({ nome: "Outra", modelo: "mista" }))).statusCode).toBe(400);
    // Individual: a lista "atende" não vale (a própria unidade é a atendida).
    const ind = (await chamar(cookie, "POST", "/producao/locais", local({ nome: "Cozinha da Filial", unidadeId: "emp-f", modelo: "individual", atende: ["emp-m"] }))).json().data;
    expect(ind.atende).toEqual([]);
    const editado = await chamar(cookie, "PUT", `/producao/locais/${c.id}`, { ...local({ nome: "Cozinha Central 2", ativo: false }), versao: 1 });
    expect([editado.statusCode, editado.json().data.versao, editado.json().data.ativo]).toEqual([200, 2, false]);
    const velha = await chamar(cookie, "PUT", `/producao/locais/${c.id}`, { ...local(), versao: 1 });
    expect([velha.statusCode, velha.json().code]).toEqual([409, "VERSAO_DESATUALIZADA"]);
    const repetido = await chamar(cookie, "PUT", `/producao/locais/${c.id}`, { ...local({ nome: "COZINHA DA FILIAL" }), versao: 2 });
    expect([repetido.statusCode, repetido.json().details?.campo]).toEqual([400, "nome"]);
  });

  it("cozinha usada por um produto não se exclui (inativa); a Produção do Produto confere a cozinha pela tabela", async () => {
    const GRUPOS = {
      mercadorias: [{ id: "g10", name: "FAB. PRÓPRIA PROD FINAL", papelProducao: "final", active: true, icon: 0, children: [] }],
      despesas: [], vendas: [], retiradas: [], "tipos-venda": [], bandeiras: [], operadoras: [], _papelProducao: true
    };
    const { cookie } = await empresa({ "cicluz-financial-hierarchy-v1": GRUPOS });
    const c = (await chamar(cookie, "POST", "/producao/locais", local())).json().data;
    const pao = (await criarFabricado((m, u, p) => chamar(cookie, m, u, p), { nome: "Pão de sal", papel: "final", montagem: true, baseDoEstoque: true, modelo: "direto" })).r.json().data;
    const ligado = await chamar(cookie, "PUT", `/fichas/item/${pao.id}/producao`, { producao: { localProducaoId: c.id, localEstoqueId: null, conferencia: "nenhuma", porUnidade: {} }, versao: null });
    expect(ligado.statusCode).toBe(200);
    expect((await chamar(cookie, "GET", "/producao/locais")).json().data.locais[0].usos).toBe(1);
    const exclui = await chamar(cookie, "DELETE", `/producao/locais/${c.id}`);
    expect([exclui.statusCode, exclui.json().title]).toEqual([400, "Este local é usado por 1 produto (MER - Produção do Produto). Inative em vez de excluir."]);
    const outra = await chamar(cookie, "PUT", `/fichas/item/${pao.id}/producao`, { producao: { localProducaoId: "lp-nao-existe", localEstoqueId: null, conferencia: "nenhuma", porUnidade: {} }, versao: 1 });
    expect([outra.statusCode, outra.json().details?.campo]).toEqual([400, "localProducaoId"]);
  });

  it("regra por vínculo e equipe: grava, confere no Zod e no banco", async () => {
    const { cookie } = await empresa();
    const r = (await chamar(cookie, "PUT", "/producao/regras-vinculo", { regras: { matriz: "transferencia", filial: "", grupo: "compra_venda", franquia: "compra_venda", parceira: "compra_venda", associado: "" } })).json().data;
    expect(r.regras).toEqual({ matriz: "transferencia", filial: "", grupo: "compra_venda", franquia: "compra_venda", parceira: "compra_venda", associado: "" });
    expect((await chamar(cookie, "PUT", "/producao/regras-vinculo", { regras: { matriz: "doacao" } })).statusCode).toBe(400);
    expect((await chamar(cookie, "PUT", "/producao/regras-vinculo", { regras: { outro: "transferencia" } })).statusCode).toBe(400);
    const e = (await chamar(cookie, "PUT", "/producao/equipe", { equipe: { Padeiro: 2, AJUDANTE: 0, " confeiteiro ": 1 } })).json().data;
    expect(e.equipe).toEqual({ CONFEITEIRO: 1, PADEIRO: 2 });
    expect((await chamar(cookie, "PUT", "/producao/equipe", { equipe: { PADEIRO: 201 } })).statusCode).toBe(400);
    expect((await chamar(cookie, "PUT", "/producao/equipe", { equipe: { PADEIRO: 1.5 } })).statusCode).toBe(400);
    const { pool } = await import("../../api/src/banco/conexao.ts");
    await expect(pool.query("update producao_equipe set pessoas = 0 where cargo_nome = 'PADEIRO'")).rejects.toThrow(/pessoas_check/);
  });

  it("cada empresa vê só os seus; quem só vê compras lê e não grava", async () => {
    const a = await empresa();
    const b = await empresa();
    await chamar(a.cookie, "POST", "/producao/locais", local());
    expect((await chamar(b.cookie, "GET", "/producao/locais")).json().data.locais).toEqual([]);
    const cargo = (await chamar(a.cookie, "POST", "/cargos-acesso", { nome: "Só ver compras", permissoes: ["compras_visualizar"] })).json().data;
    const consulta = await criarConta("usuario", a.conta.empresaNome);
    await chamar(a.cookie, "PATCH", `/usuarios/${consulta.usuarioId}`, { cargos: [cargo.id] });
    const c = (await entrar(app, consulta.email, consulta.senha)).cookie;
    const lido = (await chamar(c, "GET", "/producao/locais")).json().data;
    expect([lido.locais.length, lido.podeEditar]).toEqual([1, false]);
    expect((await chamar(c, "POST", "/producao/locais", local({ nome: "Outra" }))).statusCode).toBe(403);
    expect((await chamar(c, "PUT", "/producao/equipe", { equipe: {} })).statusCode).toBe(403);
    expect((await app.inject({ method: "GET", url: "/api/producao/locais" })).statusCode).toBe(401);
  });
});
