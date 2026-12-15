import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// MER - Ingredientes Ficha Técnica / Tabela TACO (migração para React, entrega 5; tabelas da 0065). Dados 100% fictícios.
let app: FastifyInstance;
let pool: typeof Conexao.pool;
beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

type Metodo = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
const chamar = (cookie: string, method: Metodo, url: string, payload?: unknown) =>
  app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
async function empresa(documentos: Record<string, unknown> = {}) {
  const conta = await criarConta("administrador");
  const { cookie } = await entrar(app, conta.email, conta.senha);
  const itens = Object.entries(documentos).map(([chave, v]) => ({ chave, valor: JSON.stringify(v) }));
  if (itens.length) await chamar(cookie, "POST", "/documentos/importacao", { itens });
  const produto = (id: string, nome: string, status = "ativo") =>
    pool.query(
      `INSERT INTO produtos (empresa_id, id, codigo_interno, nome, descricao, tipo, status, origem) VALUES ($1,$2,$2,$3,$3,'revenda',$4,'comprado')`,
      [conta.empresaId, id, nome, status]
    );
  await produto("p-farinha-a", "Farinha marca A");
  await produto("p-farinha-b", "Farinha marca B");
  await produto("p-acucar", "Açúcar refinado");
  await produto("p-velho", "Produto inativo", "inativo");
  return { cookie, conta };
}
const ing = (extra: Record<string, unknown> = {}) => ({ nome: "Farinha de trigo", tacoCodigo: 35, ativo: true, produtoIds: [], produtoPrincipalId: null, ...extra });

describe("ingredientes: a cópia única dos documentos antigos", () => {
  it("traz os ingredientes válidos (mesmo id), os produtos que existem e a tabela importada; uma vez só", async () => {
    const producao = {
      versao: 1,
      ingredientes: [
        { id: "ing-farinha", nome: "Farinha de trigo", tacoCodigo: 35, ativo: true, produtoIds: ["p-farinha-a", "p-sumiu", "p-farinha-b"], produtoPrincipalId: "p-farinha-b" },
        { id: "ing-repetido", nome: "farinha de TRIGO", tacoCodigo: null, produtoIds: ["p-acucar"] },
        { id: "ing-acucar", nome: "Açúcar", tacoCodigo: "", ativo: false, produtoIds: ["p-farinha-a", "p-acucar"] }
      ]
    };
    const taco = { nome: "minha-taco.csv", colunas: [["kcal", "kcal"], ["proteina", "g"]], linhas: [[1, "Arroz teste", "Cereais", 120, 2.5], [2, "Feijão teste", "Leguminosas", "Tr", null]], importadaEm: "2026-11-20T10:00:00.000Z" };
    const { cookie } = await empresa({ "cicluz-producao-v1": producao, "cicluz-taco-v1": taco });
    const r = (await chamar(cookie, "GET", "/producao/ingredientes")).json().data;
    // O repetido (mesmo nome) não entra; o produto que não existe não liga; o produto já ligado a outro ingrediente fica com o primeiro.
    expect(r.ingredientes.map((i: { id: string; produtoIds: string[] }) => [i.id, i.produtoIds])).toEqual([
      ["ing-acucar", ["p-acucar"]],
      ["ing-farinha", ["p-farinha-a", "p-farinha-b"]]
    ]);
    expect(r.ingredientes[1]).toMatchObject({ nome: "Farinha de trigo", tacoCodigo: 35, ativo: true, produtoPrincipalId: "p-farinha-b", versao: 1 });
    expect(r.ingredientes[0]).toMatchObject({ tacoCodigo: null, ativo: false, produtoPrincipalId: "p-acucar" });
    expect(r.tacoImportada).toMatchObject({ nome: "minha-taco.csv", importadaEm: "2026-11-20T10:00:00.000Z" });
    expect(r.tacoImportada.linhas).toHaveLength(2);
    expect(r.podeEditar).toBe(true);
    // Excluiu: não volta do documento na leitura seguinte.
    expect((await chamar(cookie, "DELETE", "/producao/ingredientes/ing-acucar")).statusCode).toBe(204);
    expect((await chamar(cookie, "GET", "/producao/ingredientes")).json().data.ingredientes.map((i: { id: string }) => i.id)).toEqual(["ing-farinha"]);
  });
});

describe("ingredientes no servidor", () => {
  it("cria e edita com as regras de antes: nome único (sem acento e caixa), código da TACO em uso, um produto em um ingrediente só", async () => {
    const { cookie } = await empresa();
    const criado = await chamar(cookie, "POST", "/producao/ingredientes", ing({ produtoIds: ["p-farinha-a", "p-farinha-b"], produtoPrincipalId: "p-farinha-b" }));
    expect(criado.statusCode).toBe(201);
    const c = criado.json().data;
    expect([c.id.startsWith("ing-"), c.versao, c.produtoIds, c.produtoPrincipalId]).toEqual([true, 1, ["p-farinha-a", "p-farinha-b"], "p-farinha-b"]);
    const casos: [Record<string, unknown>, string, RegExp][] = [
      // P-97: com a TACO o nome é o dela ("Farinha, de trigo"); sem TACO, o digitado repetido (sem acento e caixa) é recusado.
      [{ nome: "FARINHA, DE TRIGÔ", tacoCodigo: null }, "nome", /Já existe um ingrediente com este nome/],
      [{ nome: "Outro", tacoCodigo: 99999 }, "tacoCodigo", /não existe na Tabela TACO em uso/],
      [{ nome: "Outro", tacoCodigo: null, produtoIds: ["p-farinha-a"] }, "produtoIds", /já está no ingrediente "Farinha, de trigo"/],
      [{ nome: "Outro", tacoCodigo: null, produtoIds: ["p-nao-existe"] }, "produtoIds", /não existe mais/],
      [{ nome: "Outro", tacoCodigo: null, produtoIds: ["p-velho"] }, "produtoIds", /Só produto ativo/],
      // P-97: o mesmo item da TACO já é o nome comum de outro ingrediente.
      [{ nome: "Outro" }, "tacoCodigo", /já é o nome comum "Farinha, de trigo"/]
    ];
    for (const [extra, campo, msg] of casos) {
      const r = await chamar(cookie, "POST", "/producao/ingredientes", ing(extra));
      expect([r.statusCode, r.json().details?.campo], JSON.stringify(extra)).toEqual([400, campo]);
      expect(r.json().title).toMatch(msg);
    }
    expect((await chamar(cookie, "POST", "/producao/ingredientes", ing({ nome: "" }))).statusCode).toBe(400);
    expect((await chamar(cookie, "POST", "/producao/ingredientes", ing({ nome: "x".repeat(81) }))).statusCode).toBe(400);
    // Marca principal fora da lista: vira o primeiro produto ligado; sem produto, fica vazia.
    const acucar = (await chamar(cookie, "POST", "/producao/ingredientes", ing({ nome: "Açúcar", tacoCodigo: null, produtoIds: ["p-acucar"], produtoPrincipalId: "p-farinha-a" }))).json().data;
    expect(acucar.produtoPrincipalId).toBe("p-acucar");
    // Editar: tira um produto e troca o nome; versão velha é recusada (outra pessoa salvou antes).
    const ed = await chamar(cookie, "PUT", `/producao/ingredientes/${c.id}`, { ...ing({ nome: "Farinha de trigo especial", produtoIds: ["p-farinha-b"], produtoPrincipalId: "p-farinha-b" }), versao: 1 });
    expect([ed.statusCode, ed.json().data.versao, ed.json().data.produtoIds]).toEqual([200, 2, ["p-farinha-b"]]);
    expect((await chamar(cookie, "PUT", `/producao/ingredientes/${c.id}`, { ...ing({ nome: "De novo" }), versao: 1 })).statusCode).toBe(409);
    // O produto que saiu pode ir para outro ingrediente.
    expect((await chamar(cookie, "POST", "/producao/ingredientes", ing({ nome: "Farinha comum", tacoCodigo: null, produtoIds: ["p-farinha-a"] }))).statusCode).toBe(201);
    expect((await chamar(cookie, "PUT", "/producao/ingredientes/ing-nao-existe", { ...ing(), versao: 1 })).statusCode).toBe(404);
  });

  it("o banco também barra: nome repetido e produto em dois ingredientes", async () => {
    const { cookie, conta } = await empresa();
    await chamar(cookie, "POST", "/producao/ingredientes", ing({ produtoIds: ["p-farinha-a"] }));
    await expect(
      pool.query(`INSERT INTO producao_ingredientes (empresa_id, id, nome, nome_chave) VALUES ($1,'x','Farinha, de trigo','farinha, de trigo')`, [conta.empresaId])
    ).rejects.toThrow(/producao_ingredientes_nome_uq/);
    // P-97 (0083): um item da TACO = um nome comum entre os ativos.
    await expect(
      pool.query(`INSERT INTO producao_ingredientes (empresa_id, id, nome, nome_chave, taco_codigo) VALUES ($1,'w','Outra farinha','outra farinha',35)`, [conta.empresaId])
    ).rejects.toThrow(/producao_ingredientes_taco_uq/);
    await pool.query(`INSERT INTO producao_ingredientes (empresa_id, id, nome, nome_chave, taco_codigo, ativo) VALUES ($1,'w','Outra farinha','outra farinha',35,false)`, [conta.empresaId]);
    await pool.query(`INSERT INTO producao_ingredientes (empresa_id, id, nome, nome_chave) VALUES ($1,'y','Outro','outro')`, [conta.empresaId]);
    await expect(
      pool.query(`INSERT INTO producao_ingrediente_produtos (empresa_id, ingrediente_id, produto_id, ordem) VALUES ($1,'y','p-farinha-a',0)`, [conta.empresaId])
    ).rejects.toThrow(/producao_ingrediente_produtos_produto_uq/);
    await expect(
      pool.query(`INSERT INTO producao_ingredientes (empresa_id, id, nome, nome_chave, taco_codigo) VALUES ($1,'z','Z','z',0)`, [conta.empresaId])
    ).rejects.toThrow(/producao_ingredientes_taco_check/);
  });

  it("Tabela TACO: importar troca a tabela em uso (o código passa a valer por ela) e voltar à oficial", async () => {
    const { cookie } = await empresa();
    const tabela = { nome: "nova.csv", colunas: [["kcal", "kcal"]], linhas: [[9001, "Alimento novo", "Grupo X", 50]] };
    const r = await chamar(cookie, "PUT", "/producao/taco", tabela);
    expect([r.statusCode, r.json().data.tacoImportada.nome]).toEqual([200, "nova.csv"]);
    expect((await chamar(cookie, "POST", "/producao/ingredientes", ing({ nome: "Novo", tacoCodigo: 9001 }))).statusCode).toBe(201);
    expect((await chamar(cookie, "POST", "/producao/ingredientes", ing({ nome: "Velho", tacoCodigo: 35 }))).statusCode).toBe(400);
    // Formato errado não entra: coluna desconhecida, código repetido, número de valores diferente.
    for (const ruim of [
      { ...tabela, colunas: [["inventada", "g"]] },
      { ...tabela, linhas: [[1, "A", "G", 1], [1, "B", "G", 2]] },
      { ...tabela, linhas: [[1, "A", "G"]] },
      { ...tabela, linhas: [] }
    ])
      expect((await chamar(cookie, "PUT", "/producao/taco", ruim)).statusCode, JSON.stringify(ruim)).toBe(400);
    const oficial = await chamar(cookie, "DELETE", "/producao/taco");
    expect([oficial.statusCode, oficial.json().data.tacoImportada]).toEqual([200, null]);
    expect((await chamar(cookie, "POST", "/producao/ingredientes", ing({ nome: "Velho", tacoCodigo: 35 }))).statusCode).toBe(201);
  });

  it("sem login não entra; outra empresa não vê nem mexe", async () => {
    const { cookie } = await empresa();
    const c = (await chamar(cookie, "POST", "/producao/ingredientes", ing())).json().data;
    expect((await app.inject({ method: "GET", url: "/api/producao/ingredientes" })).statusCode).toBe(401);
    const outra = await empresa();
    expect((await chamar(outra.cookie, "GET", "/producao/ingredientes")).json().data.ingredientes).toEqual([]);
    expect((await chamar(outra.cookie, "PUT", `/producao/ingredientes/${c.id}`, { ...ing(), versao: 1 })).statusCode).toBe(404);
    expect((await chamar(outra.cookie, "DELETE", `/producao/ingredientes/${c.id}`)).statusCode).toBe(404);
  });
});
