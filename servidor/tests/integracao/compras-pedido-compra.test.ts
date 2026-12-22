import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// MER - Pedido de Compra (migração para React, entrega 15, parte 1; sem migration: o servidor grava no documento do Compras). Dados 100%
// fictícios.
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

/** Documento do Compras de uma empresa que ainda não levou o catálogo ao servidor (os produtos completos no documento). */
const COMPRAS = () => ({
  versao: 1,
  produtos: [
    {
      id: "p-refri-t",
      descricao: "REFRIGERANTE TESTE",
      status: "ativo",
      liberadoCompra: true,
      unidade: "UN",
      embalagem: "FD",
      qtdEmbalagem: 6,
      medidaCompra: "UN",
      grupoId: "g3",
      subgrupoId: "g3s0",
      estoqueMin: 20,
      estoqueMax: 40,
      saldo: 18,
      vendas3m: 100,
    },
    {
      id: "p-agua-t",
      descricao: "AGUA TESTE",
      status: "ativo",
      liberadoCompra: true,
      unidade: "UN",
      grupoId: "g3",
      subgrupoId: "g3s0",
      saldo: 5,
    },
    {
      id: "p-bloq-t",
      descricao: "BLOQUEADO TESTE",
      status: "ativo",
      liberadoCompra: true,
      unidade: "UN",
      grupoId: "g3",
      subgrupoId: "g3s0",
      saldo: 1,
    },
  ],
  fornecedores: [
    {
      id: "f-a",
      nome: "FORNECEDOR A TESTE",
      situacao: "ativo",
      whatsapp: "(11) 90000-0001",
    },
    {
      id: "f-b",
      nome: "FORNECEDOR B TESTE",
      situacao: "ativo",
      whatsapp: "(11) 90000-0002",
    },
  ],
  agendas: [],
  ocorrencias: [],
  solicitacoes: [],
  rodadas: [],
  convites: [],
  pedidos: [],
  precosBase: [{ id: "pb-1", produtoId: "p-refri-t", valor: 7.5, ate: null }],
  catalogo: [
    {
      id: "v-1",
      fornecedorId: "f-a",
      produtoId: "p-refri-t",
      origem: "compras",
      status: "aprovado",
    },
  ],
});
const HIERARQUIA = {
  mercadorias: [
    {
      id: "g3",
      name: "BEBIDAS TESTE",
      children: [{ id: "g3s0", name: "REFRIGERANTES" }],
    },
  ],
};
async function empresa(compras: Record<string, unknown> | null = COMPRAS()) {
  const conta = await criarConta("administrador");
  const { cookie } = await entrar(app, conta.email, conta.senha);
  // A Agenda da empresa já está no servidor (como a transferência deixa): a tarefa do pedido entra nela.
  const { pool } = await import("../../api/src/banco/conexao.ts");
  await pool.query(`INSERT INTO agenda_estado (empresa_id) VALUES ($1)`, [
    conta.empresaId,
  ]);
  if (compras) {
    const itens = [
      { chave: "cicluz-compras-v1", valor: JSON.stringify(compras) },
      {
        chave: "cicluz-financial-hierarchy-v1",
        valor: JSON.stringify(HIERARQUIA),
      },
    ];
    const imp = await chamar(cookie, "POST", "/documentos/importacao", {
      itens,
    });
    expect(imp.statusCode, imp.body).toBeLessThan(300);
  }
  return { cookie, conta };
}
type Doc = {
  ocorrencias: { id: string; situacao: string; solicitacaoId: string }[];
  solicitacoes: { id: string; status: string; itens: unknown[] }[];
  rodadas: {
    id: string;
    numero: number;
    itens: { produtoId: string; referencia: number | null }[];
  }[];
  convites: { fornecedorId: string; token: string; itens: string[] }[];
  catalogo: { fornecedorId: string; produtoId: string; status: string }[];
};
const docDe = async (cookie: string) => {
  const d = (
    await chamar(cookie, "GET", "/documentos?chaves=cicluz-compras-v1")
  ).json().data.documentos[0];
  return { versao: d.versao as number, doc: JSON.parse(d.valor) as Doc };
};
type Resposta = {
  paraEnviar: {
    ocorrenciaId: string;
    totalProdutos: number;
    produtos: {
      id: string;
      formas: { unidade: string; fator: number }[];
      formaPadrao: string;
      vaiPara: string[];
    }[];
  }[];
  agendados: { id: string; proxima: unknown }[];
  fornecedores: { id: string; motivo: string }[];
  podeEnviar: boolean;
};
const pedidos = async (cookie: string) =>
  (await chamar(cookie, "GET", "/compras/pedidos-compra")).json()
    .data as Resposta;
// Hoje às 00:00: a hora já passou, então abrir o Pedido de Compra cria o pedido.
const agendar = (cookie: string, responsavelId: string) =>
  chamar(cookie, "POST", "/compras/agendas-pedidos", {
    grupoId: "g3",
    subgrupoId: "g3s0",
    produtoIds: ["p-refri-t", "p-agua-t", "p-bloq-t"],
    inicio: HOJE,
    hora: "00:00",
    regra: { tipo: "nunca" },
    termino: { tipo: "nunca" },
    responsavelId,
    prazoHoras: 24,
    recebimentoInicio: "07:00",
    recebimentoFim: "11:00",
    margemPct: 10,
  });
const tarefa = async (cookie: string, ocorrenciaId: string) =>
  (
    (await chamar(cookie, "GET", "/agenda")).json().data.compromissos as {
      vinculoRef?: string;
      concluida: boolean;
    }[]
  ).find((c) => c.vinculoRef === "compras:oc:" + ocorrenciaId);

describe("pedido de compra: o servidor grava no documento do Compras", () => {
  it("abrir roda o agendador; enviar abre a cotação, um convite por fornecedor, e conclui a tarefa", async () => {
    const { cookie, conta } = await empresa();
    const ag = await agendar(cookie, conta.usuarioId);
    expect(ag.statusCode, ag.body).toBe(201);
    // Depois de agendado, o produto deixa de ser liberado para compra (a Agenda de Pedidos recusa agendar um já bloqueado).
    const atual = (
      await chamar(cookie, "GET", "/documentos?chaves=cicluz-compras-v1")
    ).json().data.documentos[0];
    const comBloqueio = JSON.parse(atual.valor) as {
      produtos: { id: string; liberadoCompra: boolean }[];
    };
    comBloqueio.produtos.find((x) => x.id === "p-bloq-t")!.liberadoCompra =
      false;
    const put = await chamar(cookie, "PUT", "/documentos", {
      itens: [
        {
          chave: "cicluz-compras-v1",
          valor: JSON.stringify(comBloqueio),
          versaoBase: atual.versao,
        },
      ],
    });
    expect(put.statusCode, put.body).toBe(200);
    const r = await pedidos(cookie);
    expect(r.podeEnviar).toBe(true);
    expect(r.paraEnviar).toHaveLength(1);
    const p = r.paraEnviar[0]!;
    // O bloqueado não aparece para pedir; a contagem do agendamento continua com os três.
    expect([p.totalProdutos, p.produtos.map((x) => x.id)]).toEqual([
      3,
      ["p-refri-t", "p-agua-t"],
    ]);
    expect(p.produtos[0]).toMatchObject({
      formas: [
        { unidade: "FD", fator: 6 },
        { unidade: "UN", fator: 1 },
      ],
      formaPadrao: "UN",
      vaiPara: ["FORNECEDOR A TESTE"],
    });
    expect(p.produtos[1]!.vaiPara).toEqual([]);
    expect(r.fornecedores.map((f) => [f.id, f.motivo])).toEqual([
      ["f-a", ""],
      ["f-b", ""],
    ]);
    expect(await tarefa(cookie, p.ocorrenciaId)).toMatchObject({
      concluida: false,
    });
    // As recusas viram 400, e nada é gravado.
    const v = (await docDe(cookie)).versao;
    for (const [itens, titulo] of [
      [[], "Ponha a quantidade de ao menos um produto."],
      [
        [{ produtoId: "p-refri-t", quantidade: 30 }],
        "Quantidade pedida passa do estoque máximo configurado. REFRIGERANTE TESTE: pedido de 30 com saldo 18 passa do máximo 40.",
      ],
      [
        [{ produtoId: "p-agua-t", quantidade: 10 }],
        "Escolha o fornecedor de: AGUA TESTE",
      ],
    ] as const) {
      const x = await chamar(
        cookie,
        "POST",
        `/compras/pedidos-compra/${p.ocorrenciaId}/enviar`,
        { itens },
      );
      expect([x.statusCode, x.json().title]).toEqual([400, titulo]);
    }
    expect(
      (
        await chamar(
          cookie,
          "POST",
          `/compras/pedidos-compra/${p.ocorrenciaId}/enviar`,
          { itens: [{ produtoId: "p-refri-t", quantidade: -1 }] },
        )
      ).statusCode,
    ).toBe(400);
    expect((await docDe(cookie)).versao).toBe(v);
    const ok = await chamar(
      cookie,
      "POST",
      `/compras/pedidos-compra/${p.ocorrenciaId}/enviar`,
      {
        itens: [
          { produtoId: "p-refri-t", quantidade: 18, compraEm: "FD" },
          { produtoId: "p-agua-t", quantidade: 10, fornecedorId: "f-b" },
        ],
      },
    );
    expect(ok.statusCode, ok.body).toBe(200);
    const e = ok.json().data as {
      numero: number;
      expiraEm: string;
      convites: {
        nome: string;
        itens: number;
        situacao: string;
        token: string;
      }[];
    };
    expect([
      e.numero,
      e.convites.map((c) => [c.nome, c.itens, c.situacao]),
    ]).toEqual([
      1,
      [
        ["FORNECEDOR A TESTE", 1, "enviado"],
        ["FORNECEDOR B TESTE", 1, "enviado"],
      ],
    ]);
    const { doc } = await docDe(cookie);
    expect(doc.ocorrencias[0]!.situacao).toBe("enviada");
    expect(doc.solicitacoes[0]).toMatchObject({
      status: "em_cotacao",
      itens: [
        { produtoId: "p-refri-t", quantidade: 18, compraEm: "FD" },
        { produtoId: "p-agua-t", quantidade: 10 },
      ],
    });
    expect(doc.rodadas[0]!.itens.map((i) => i.referencia)).toEqual([7.5, null]);
    expect(doc.convites.every((c) => /^tk-[\w-]{20,}$/.test(c.token))).toBe(
      true,
    );
    expect(doc.catalogo).toContainEqual(
      expect.objectContaining({
        fornecedorId: "f-b",
        produtoId: "p-agua-t",
        status: "aprovado",
      }),
    );
    expect(await tarefa(cookie, p.ocorrenciaId)).toMatchObject({
      concluida: true,
    });
    // Enviado: sai de "Para enviar" e não é enviado de novo.
    expect((await pedidos(cookie)).paraEnviar).toEqual([]);
    const outra = await chamar(
      cookie,
      "POST",
      `/compras/pedidos-compra/${p.ocorrenciaId}/enviar`,
      { itens: [{ produtoId: "p-refri-t", quantidade: 6 }] },
    );
    expect([outra.statusCode, outra.json().title]).toEqual([
      400,
      "Este pedido não está mais esperando envio.",
    ]);
  });

  it("cada empresa vê só o seu; quem só vê compras lê e não envia; sem documento, 409; sem login, 401", async () => {
    const a = await empresa();
    const b = await empresa(null);
    expect(await pedidos(b.cookie)).toEqual({
      paraEnviar: [],
      agendados: [],
      fornecedores: [],
      podeEnviar: true,
    });
    await agendar(a.cookie, a.conta.usuarioId);
    const oc = (await pedidos(a.cookie)).paraEnviar[0]!.ocorrenciaId;
    // A outra empresa não vê nem envia o pedido desta (o documento dela não existe: 409).
    expect((await pedidos(b.cookie)).paraEnviar).toEqual([]);
    expect(
      (
        await chamar(b.cookie, "POST", `/compras/pedidos-compra/${oc}/enviar`, {
          itens: [{ produtoId: "p-refri-t", quantidade: 6 }],
        })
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
    const lida = await pedidos(c);
    expect([
      lida.podeEnviar,
      lida.paraEnviar.map((x) => x.ocorrenciaId),
    ]).toEqual([false, [oc]]);
    expect(
      (
        await chamar(c, "POST", `/compras/pedidos-compra/${oc}/enviar`, {
          itens: [{ produtoId: "p-refri-t", quantidade: 6 }],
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
    expect((await chamar(s, "GET", "/compras/pedidos-compra")).statusCode).toBe(
      403,
    );
    expect(
      (await app.inject({ method: "GET", url: "/api/compras/pedidos-compra" }))
        .statusCode,
    ).toBe(401);
  });
});
