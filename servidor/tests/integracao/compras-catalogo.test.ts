import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// MER - Catálogo e Preço-Base (migração para React, entrega 12; sem migration: o servidor grava no documento do Compras). Dados 100% fictícios.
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
const chamar = (
  cookie: string,
  method: Metodo,
  url: string,
  payload?: unknown,
) =>
  app.inject({
    method,
    url: "/api" + url,
    headers: comSessao(cookie),
    ...(payload === undefined ? {} : { payload: payload as object }),
  });
const HOJE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
}).format(new Date());
const diasAtras = (n: number) =>
  new Date(Date.parse(HOJE + "T12:00:00Z") - n * 86400000)
    .toISOString()
    .slice(0, 10);

/** Documento do Compras de uma empresa que ainda não levou o catálogo ao servidor (os produtos completos no documento). */
const COMPRAS = () => ({
  versao: 1,
  fornecedores: [
    { id: "f-a", nome: "ATACADO TESTE", situacao: "ativo" },
    { id: "f-b", nome: "BEBIDAS TESTE", situacao: "ativo" },
    { id: "f-x", nome: "FORNECEDOR INATIVO", situacao: "inativo" },
  ],
  produtos: [
    {
      id: "p-1",
      descricao: "FARINHA TESTE 5 KG",
      codigoInterno: "101",
      status: "ativo",
      liberadoCompra: true,
      unidade: "UN",
    },
    {
      id: "p-2",
      descricao: "LEITE TESTE 1 LT",
      codigoInterno: "102",
      status: "ativo",
      liberadoCompra: true,
      unidade: "UN",
    },
    {
      id: "p-3",
      descricao: "PRODUTO VELHO",
      codigoInterno: "103",
      status: "inativo",
      liberadoCompra: true,
      unidade: "UN",
    },
    {
      id: "p-4",
      descricao: "NAO SE COMPRA",
      codigoInterno: "104",
      status: "ativo",
      liberadoCompra: false,
      unidade: "KG",
    },
  ],
  catalogo: [
    {
      id: "v-1",
      fornecedorId: "f-a",
      produtoId: "p-1",
      origem: "compras",
      status: "aprovado",
      precoOfertado: 10.5,
      criadoEm: "2026-11-01T10:00:00.000Z",
    },
    {
      id: "v-2",
      fornecedorId: "f-b",
      produtoId: "p-2",
      origem: "fornecedor",
      status: "pendente",
      precoOfertado: null,
      criadoEm: "2026-12-01T10:00:00.000Z",
    },
    {
      id: "v-3",
      fornecedorId: "f-a",
      produtoId: "p-3",
      origem: "compras",
      status: "rejeitado",
      precoOfertado: null,
      criadoEm: "2026-10-01T10:00:00.000Z",
    },
  ],
  precosBase: [
    {
      id: "pb-1",
      produtoId: "p-1",
      valor: 9.9,
      origem: "importacao",
      desde: "2026-10-01",
      ate: "2026-11-15",
    },
    {
      id: "pb-2",
      produtoId: "p-1",
      valor: 9.1234,
      origem: "rodada",
      desde: "2026-11-15",
      ate: null,
    },
  ],
  historico: [
    {
      produtoId: "p-1",
      fornecedorId: "f-a",
      data: diasAtras(10),
      custo: 9.5,
      quantidade: 10,
    },
    {
      produtoId: "p-1",
      fornecedorId: "f-a",
      data: diasAtras(40),
      custo: 8.75,
      quantidade: 5,
    },
    {
      produtoId: "p-1",
      fornecedorId: "f-a",
      data: diasAtras(200),
      custo: 7,
      quantidade: 1,
    },
  ],
  pedidos: [
    {
      id: "ped-1",
      fornecedorId: "f-b",
      status: "recebido",
      criadoEm: diasAtras(5) + "T09:00:00.000Z",
      itens: [{ produtoId: "p-2", custo: 4.2, pedida: 12 }],
    },
    {
      id: "ped-2",
      fornecedorId: "f-b",
      status: "cancelado",
      criadoEm: diasAtras(5) + "T09:00:00.000Z",
      itens: [{ produtoId: "p-2", custo: 1, pedida: 99 }],
    },
  ],
});
async function empresa(compras: Record<string, unknown> | null = COMPRAS()) {
  const conta = await criarConta("administrador");
  const { cookie } = await entrar(app, conta.email, conta.senha);
  if (compras) {
    const imp = await chamar(cookie, "POST", "/documentos/importacao", {
      itens: [{ chave: "cicluz-compras-v1", valor: JSON.stringify(compras) }],
    });
    expect(imp.statusCode, imp.body).toBeLessThan(300);
  }
  return { cookie, conta };
}
const docDe = async (cookie: string) =>
  JSON.parse(
    (await chamar(cookie, "GET", "/documentos?chaves=cicluz-compras-v1")).json()
      .data.documentos[0].valor,
  ) as {
    catalogo: unknown[];
    precosBase: unknown[];
    historico: unknown[];
    pedidos: unknown[];
    fornecedores: unknown[];
  };
type Resposta = {
  vinculos: {
    id: string;
    status: string;
    origem: string;
    precoOfertado: number | null;
  }[];
  fornecedores: { id: string; ativo: boolean }[];
  produtos: {
    id: string;
    ativo: boolean;
    liberadoCompra: boolean;
    precoBase: { valor: number; origem: string } | null;
  }[];
  podeEditar: boolean;
};
const ler = async (cookie: string) =>
  (await chamar(cookie, "GET", "/compras/catalogo")).json().data as Resposta;

describe("catálogo e preço-base: leitura do documento do Compras", () => {
  it("traz os vínculos, os fornecedores e os produtos ativos (e os inativos que estão num vínculo) com o preço-base vigente", async () => {
    const { cookie } = await empresa();
    const r = await ler(cookie);
    expect(
      r.vinculos.map((v) => [v.id, v.status, v.origem, v.precoOfertado]),
    ).toEqual([
      ["v-1", "aprovado", "compras", 10.5],
      ["v-2", "pendente", "fornecedor", null],
      ["v-3", "rejeitado", "compras", null],
    ]);
    expect(r.fornecedores.map((f) => [f.id, f.ativo])).toEqual([
      ["f-a", true],
      ["f-b", true],
      ["f-x", false],
    ]);
    expect(r.produtos.map((p) => p.id).sort()).toEqual([
      "p-1",
      "p-2",
      "p-3",
      "p-4",
    ]);
    expect(r.produtos.find((p) => p.id === "p-1")?.precoBase).toEqual({
      valor: 9.1234,
      origem: "rodada",
      desde: "2026-11-15",
    });
    expect(r.produtos.find((p) => p.id === "p-2")?.precoBase).toBeNull();
    expect(r.podeEditar).toBe(true);
    const versoes = (
      await chamar(cookie, "GET", "/compras/precos-base/p-1")
    ).json().data.versoes as { id: string }[];
    expect(versoes.map((v) => v.id)).toEqual(["pb-2", "pb-1"]);
  });

  it("o histórico junta o importado e os pedidos não cancelados, no período escolhido", async () => {
    const { cookie } = await empresa();
    const tres = (
      await chamar(cookie, "GET", "/compras/historico-compras?meses=3")
    ).json().data as { linhas: Record<string, unknown>[] };
    const farinha = tres.linhas.find((l) => l["produtoId"] === "p-1");
    expect(farinha).toMatchObject({
      fornecedorId: "f-a",
      ultima: diasAtras(10),
      ultimo: 9.5,
      menor: 8.75,
      maior: 9.5,
      compras: 2,
      quantidade: 15,
    });
    expect(tres.linhas.find((l) => l["produtoId"] === "p-2")).toMatchObject({
      fornecedorId: "f-b",
      compras: 1,
      quantidade: 12,
      ultimo: 4.2,
    });
    const doze = (
      await chamar(cookie, "GET", "/compras/historico-compras?meses=12")
    ).json().data as { linhas: Record<string, unknown>[] };
    expect(doze.linhas.find((l) => l["produtoId"] === "p-1")).toMatchObject({
      compras: 3,
      menor: 7,
    });
    expect(
      (await chamar(cookie, "GET", "/compras/historico-compras?meses=2"))
        .statusCode,
    ).toBe(400);
  });
});

describe("catálogo e preço-base: o servidor grava no documento do Compras", () => {
  it("vincular: nasce aprovado; não repete o par; o rejeitado pode voltar; só fornecedor e produto ativos", async () => {
    const { cookie } = await empresa();
    const antes = await docDe(cookie);
    const criado = await chamar(cookie, "POST", "/compras/catalogo/vinculos", {
      fornecedorId: "f-b",
      produtoId: "p-1",
      precoOfertadoCentavos: 1199,
    });
    expect(criado.statusCode, criado.body).toBe(201);
    expect(criado.json().data).toMatchObject({
      fornecedorId: "f-b",
      produtoId: "p-1",
      origem: "compras",
      status: "aprovado",
      precoOfertado: 11.99,
    });
    const depois = await docDe(cookie);
    expect(depois.catalogo).toHaveLength(antes.catalogo!.length + 1);
    // O resto do documento não mudou.
    expect([
      depois.precosBase,
      depois.historico,
      depois.pedidos,
      depois.fornecedores,
    ]).toEqual([
      antes.precosBase,
      antes.historico,
      antes.pedidos,
      antes.fornecedores,
    ]);
    const casos: [Record<string, unknown>, number, string][] = [
      [
        { fornecedorId: "f-a", produtoId: "p-1", precoOfertadoCentavos: null },
        400,
        "Este vínculo já existe.",
      ],
      [
        { fornecedorId: "f-x", produtoId: "p-2", precoOfertadoCentavos: null },
        400,
        "Escolha um fornecedor ativo.",
      ],
      [
        { fornecedorId: "f-a", produtoId: "p-3", precoOfertadoCentavos: null },
        400,
        "Escolha um produto ativo.",
      ],
      [
        {
          fornecedorId: "f-a",
          produtoId: "nao-existe",
          precoOfertadoCentavos: null,
        },
        400,
        "Escolha um produto ativo.",
      ],
      [
        { fornecedorId: "", produtoId: "p-2", precoOfertadoCentavos: null },
        400,
        "",
      ],
      [
        { fornecedorId: "f-a", produtoId: "p-2", precoOfertadoCentavos: 10.5 },
        400,
        "",
      ],
      [
        { fornecedorId: "f-a", produtoId: "p-2", precoOfertadoCentavos: -1 },
        400,
        "",
      ],
    ];
    for (const [corpo, status, titulo] of casos) {
      const r = await chamar(
        cookie,
        "POST",
        "/compras/catalogo/vinculos",
        corpo,
      );
      expect(r.statusCode, JSON.stringify(corpo)).toBe(status);
      if (titulo) expect(r.json().title).toBe(titulo);
    }
    expect((await docDe(cookie)).catalogo).toHaveLength(
      antes.catalogo!.length + 1,
    );
  });

  it("decidir: só a sugestão pendente do fornecedor", async () => {
    const { cookie } = await empresa();
    const aprovado = await chamar(
      cookie,
      "POST",
      "/compras/catalogo/vinculos/v-2/decisao",
      { status: "aprovado" },
    );
    expect([aprovado.statusCode, aprovado.json().data.status]).toEqual([
      200,
      "aprovado",
    ]);
    expect(
      ((await docDe(cookie)).catalogo as { id: string; status: string }[]).find(
        (v) => v.id === "v-2",
      )?.status,
    ).toBe("aprovado");
    const deNovo = await chamar(
      cookie,
      "POST",
      "/compras/catalogo/vinculos/v-2/decisao",
      { status: "rejeitado" },
    );
    expect([deNovo.statusCode, deNovo.json().title]).toEqual([
      400,
      "Só a sugestão pendente do fornecedor pode ser decidida.",
    ]);
    expect(
      (
        await chamar(cookie, "POST", "/compras/catalogo/vinculos/v-1/decisao", {
          status: "rejeitado",
        })
      ).statusCode,
    ).toBe(400);
    expect(
      (
        await chamar(cookie, "POST", "/compras/catalogo/vinculos/v-2/decisao", {
          status: "pendente",
        })
      ).statusCode,
    ).toBe(400);
  });

  it("preço-base: a versão vigente fecha hoje e a nova vale de hoje; igual ao vigente, recusa; só 2 casas, maior que zero", async () => {
    const { cookie } = await empresa();
    const novo = await chamar(cookie, "PUT", "/compras/precos-base/p-1", {
      valorCentavos: 950,
    });
    expect(novo.statusCode, novo.body).toBe(200);
    expect(novo.json().data).toMatchObject({
      produtoId: "p-1",
      valor: 9.5,
      origem: "manual",
      desde: HOJE,
      ate: null,
    });
    const pb = (await docDe(cookie)).precosBase as {
      id: string;
      produtoId: string;
      ate: string | null;
      valor: number;
    }[];
    expect(pb.find((x) => x.id === "pb-2")?.ate).toBe(HOJE);
    expect(
      pb.filter((x) => x.produtoId === "p-1" && !x.ate).map((x) => x.valor),
    ).toEqual([9.5]);
    expect(
      (await ler(cookie)).produtos.find((p) => p.id === "p-1")?.precoBase,
    ).toMatchObject({ valor: 9.5, origem: "manual" });
    const igual = await chamar(cookie, "PUT", "/compras/precos-base/p-1", {
      valorCentavos: 950,
    });
    expect([igual.statusCode, igual.json().title]).toEqual([
      400,
      "O valor é igual ao preço-base atual.",
    ]);
    for (const corpo of [
      { valorCentavos: 0 },
      { valorCentavos: -5 },
      { valorCentavos: 9.5 },
      {},
    ])
      expect(
        (await chamar(cookie, "PUT", "/compras/precos-base/p-2", corpo))
          .statusCode,
        JSON.stringify(corpo),
      ).toBe(400);
    expect(
      (
        await chamar(cookie, "PUT", "/compras/precos-base/nao-existe", {
          valorCentavos: 100,
        })
      ).statusCode,
    ).toBe(404);
    // Produto sem preço-base ganha o primeiro.
    expect(
      (
        await chamar(cookie, "PUT", "/compras/precos-base/p-2", {
          valorCentavos: 420,
        })
      ).json().data,
    ).toMatchObject({ valor: 4.2, ate: null });
  });

  it("empresa com o catálogo no servidor: os produtos vêm da tabela", async () => {
    const { cookie, conta } = await empresa({
      ...COMPRAS(),
      produtos: [{ id: "p-tab", saldo: 3 }],
    });
    const { pool } = await import("../../api/src/banco/conexao.ts");
    const empresaId = (
      await pool.query(
        `SELECT empresa_id FROM perfis_usuarios WHERE usuario_id = $1`,
        [conta.usuarioId],
      )
    ).rows[0].empresa_id;
    await pool.query(
      `INSERT INTO produtos (empresa_id, id, codigo_interno, nome, descricao, tipo, status, dados) VALUES ($1, 'p-tab', '900', 'OVO TESTE', 'OVO TESTE', 'revenda', 'ativo', '{"unidade":"UN"}')`,
      [empresaId],
    );
    await pool.query(
      `INSERT INTO produtos_codigo (empresa_id, ultimo) VALUES ($1, 900) ON CONFLICT DO NOTHING`,
      [empresaId],
    );
    const r = await ler(cookie);
    expect(r.produtos.map((p) => p.id)).toEqual(["p-tab"]);
    expect(
      (
        await chamar(cookie, "PUT", "/compras/precos-base/p-tab", {
          valorCentavos: 75,
        })
      ).json().data,
    ).toMatchObject({ valor: 0.75 });
  });

  it("cada empresa vê só o seu; quem só vê compras lê e não grava; sem documento do Compras, recusa a gravação", async () => {
    const a = await empresa();
    const b = await empresa(null);
    expect((await ler(b.cookie)).vinculos).toEqual([]);
    expect(
      (
        await chamar(
          b.cookie,
          "POST",
          "/compras/catalogo/vinculos/v-2/decisao",
          { status: "aprovado" },
        )
      ).statusCode,
    ).toBe(409);
    const cargo = (
      await chamar(a.cookie, "POST", "/cargos-acesso", {
        nome: "Só ver compras",
        permissoes: ["compras_visualizar"],
      })
    ).json().data;
    const consulta = await criarConta("usuario", a.conta.empresaNome);
    await chamar(a.cookie, "PATCH", `/usuarios/${consulta.usuarioId}`, {
      cargos: [cargo.id],
    });
    const { cookie: c } = await entrar(app, consulta.email, consulta.senha);
    const vista = await ler(c);
    expect([vista.podeEditar, vista.vinculos.length]).toEqual([false, 3]);
    expect(
      (
        await chamar(c, "PUT", "/compras/precos-base/p-2", {
          valorCentavos: 100,
        })
      ).statusCode,
    ).toBe(403);
    const outroCargo = (
      await chamar(a.cookie, "POST", "/cargos-acesso", {
        nome: "Só lançamentos",
        permissoes: ["lancamentos_visualizar"],
      })
    ).json().data;
    const semNada = await criarConta("usuario", a.conta.empresaNome);
    await chamar(a.cookie, "PATCH", `/usuarios/${semNada.usuarioId}`, {
      cargos: [outroCargo.id],
    });
    const { cookie: s } = await entrar(app, semNada.email, semNada.senha);
    expect((await chamar(s, "GET", "/compras/catalogo")).statusCode).toBe(403);
    expect(
      (await app.inject({ method: "GET", url: "/api/compras/catalogo" }))
        .statusCode,
    ).toBe(401);
  });
});
