import { readFileSync } from "node:fs";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Taco, TACO_OFICIAL } from "@cicluz/shared";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// P-97, entrega 1 (Zé, 15/12/2026; 0083): a ficha usa o nome comum (o ingrediente da TACO) e o custo vem da compra recente mais barata.
// Dados 100% fictícios.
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

type Metodo = "GET" | "POST" | "PUT" | "DELETE";
const chamar = (cookie: string, method: Metodo, url: string, payload?: unknown) =>
  app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
const diasAtras = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
const FARINHA = Taco.itensDe(TACO_OFICIAL).find((i) => i.descricao === "Farinha, de trigo")!.codigo;

async function empresa() {
  const conta = await criarConta("administrador");
  const { cookie } = await entrar(app, conta.email, conta.senha);
  // Compras recebidas: A a R$ 4,50/kg há 10 dias, B (saco de 25 kg) a R$ 110 = R$ 4,40/kg há 20 dias, C a R$ 3,20/kg há 150 dias.
  const compras = {
    versao: 1,
    pedidos: [
      { id: "ped-1", status: "recebido", itens: [{ produtoId: "far-a", custo: 4.5, recebida: 50 }], eventos: [] },
      { id: "ped-2", status: "recebido", itens: [{ produtoId: "far-b", custo: 110, recebida: 2 }], eventos: [] },
      { id: "ped-3", status: "recebido", itens: [{ produtoId: "far-c", custo: 3.2, recebida: 30 }], eventos: [] }
    ],
    movimentos: [
      { id: "m1", tipo: "recebimento_compra", pedidoId: "ped-1", produtoId: "far-a", entrada: 50, em: diasAtras(10) },
      { id: "m2", tipo: "recebimento_compra", pedidoId: "ped-2", produtoId: "far-b", entrada: 2, em: diasAtras(20) },
      { id: "m3", tipo: "recebimento_compra", pedidoId: "ped-3", produtoId: "far-c", entrada: 30, em: diasAtras(150) }
    ]
  };
  await chamar(cookie, "POST", "/documentos/importacao", { itens: [{ chave: "cicluz-compras-v1", valor: JSON.stringify(compras) }] });
  const produto = (id: string, nome: string, papel: "base" | null, dados: Record<string, unknown> = {}, custo: number | null = null) =>
    pool.query(
      `INSERT INTO produtos (empresa_id, id, codigo_interno, nome, descricao, tipo, status, origem, papel_producao, situacao_ficha, dados, custo)
       VALUES ($1,$2,$2,$3,$3,$4,'ativo',$5,$6,$7,$8,$9)`,
      [conta.empresaId, id, nome, papel ? "transformacao" : "revenda", papel ? "fabricado" : "comprado", papel, papel ? "pendente" : null, JSON.stringify(dados), custo]
    );
  await produto("p-pizza", "Massa de pizza", "base");
  await produto("far-a", "Farinha marca A 1 kg", null, { unidade: "KG" }, 6);
  await produto("far-b", "Farinha marca B 25 kg", null, { unidade: "SC", quantidadeIndividual: 25, unidadeIndividual: "KG" }, 100);
  await produto("far-c", "Farinha marca C 1 kg", null, { unidade: "KG" }, 3);
  return { cookie, conta };
}
const etapa = { id: "e1", automatica: null, processoId: "proc-misturar", processoAntigo: null, alvoComponenteId: null, localId: null, instrucao: "", faixaDe: null, faixaAte: null, gargalo: false, capacidadeMin: null, capacidadeMax: null, capacidadeUnidade: null, tempoMin: 0, acompanhamento: "com", minutosPresos: null, nivelMinimo: null, cargoKey: null, cargoNome: null, cargosAlternativos: [], itens: [], bens: [], apoio: [] };
const ficha = (estrutura: unknown[]) => ({ produtoId: "p-pizza", nome: "Do zero", padrao: true, ativa: true, rende: 10, producaoDe: null, producaoAte: null, pesoFinalKg: null, pesoUnitarioG: null, porcaoG: null, estrutura, etapas: [etapa] });

describe("P-97 entrega 1: nome comum e a compra recente mais barata", () => {
  it("o nome vem da TACO, um item da TACO é um nome comum, o custo é a compra recente mais barata e o nome em uso não se exclui", async () => {
    const { cookie } = await empresa();
    const criado = await chamar(cookie, "POST", "/producao/ingredientes", { nome: "farinha qualquer", tacoCodigo: FARINHA, ativo: true, produtoIds: ["far-a", "far-b", "far-c"], produtoPrincipalId: "far-a" });
    expect(criado.statusCode, criado.body).toBe(201);
    const ing = criado.json().data;
    expect(ing.nome).toBe("Farinha, de trigo");
    const repetido = await chamar(cookie, "POST", "/producao/ingredientes", { nome: "outra", tacoCodigo: FARINHA, ativo: true, produtoIds: [], produtoPrincipalId: null });
    expect([repetido.statusCode, repetido.json().title]).toEqual([400, 'Este item da TACO já é o nome comum "Farinha, de trigo": ligue as marcas a ele.']);

    const f = await chamar(cookie, "POST", "/producao/fichas-tecnicas", ficha([{ id: "x1", componenteId: "comp-ingrediente", produtoId: "far-a", ingredienteId: ing.id, quantidade: 2, unidade: "KG" }]));
    expect(f.statusCode, f.body).toBe(201);
    expect(f.json().data.estrutura[0]).toMatchObject({ ingredienteId: ing.id, produtoId: "far-a" });

    // A C (R$ 3,20) é de 150 dias atrás: fica de fora. Entre A (4,50) e B (4,40), vale a B.
    const lista = (await chamar(cookie, "GET", "/producao/fichas-tecnicas")).json().data;
    expect(lista.marcas[ing.id]).toMatchObject({ produtoId: "far-b", custoUnitario: 110, precoBase: 4.4, unidadeBase: "KG", origem: "compra_recente", janelaDias: 90 });
    expect(lista.ingredientes.find((i: { id: string }) => i.id === ing.id)).toMatchObject({ nome: "Farinha, de trigo", produtoIds: ["far-a", "far-b", "far-c"] });
    const contas = (await chamar(cookie, "GET", `/producao/fichas-tecnicas/${f.json().data.id}/contas`)).json().data;
    expect(contas.custo.ingredientes).toBe(8.8); // 2 kg × R$ 4,40
    expect(contas.marcas).toEqual([{ itemId: "x1", produtoId: "far-b", origem: "compra_recente", precoBase: 4.4, unidadeBase: "KG", compraEm: expect.any(String) }]);

    // Janela de 180 dias nos Parâmetros de Custo: a C volta a contar.
    const p = (await chamar(cookie, "GET", "/producao/parametros-custo")).json().data;
    const salvo = await chamar(cookie, "PUT", "/producao/parametros-custo", { horasMes: p.horasMes, encargosPct: p.encargosPct, precoKwh: p.precoKwh, precoGasKg: p.precoGasKg, janelaCompraDias: 180, versao: p.versao });
    expect(salvo.statusCode, salvo.body).toBe(200);
    const contas180 = (await chamar(cookie, "GET", `/producao/fichas-tecnicas/${f.json().data.id}/contas`)).json().data;
    expect([contas180.custo.ingredientes, contas180.marcas[0].produtoId]).toEqual([6.4, "far-c"]);

    const excluir = await chamar(cookie, "DELETE", `/producao/ingredientes/${ing.id}`);
    expect([excluir.statusCode, excluir.json().title]).toEqual([409, "Este nome comum está em 1 linha de ficha técnica: inative-o em vez de excluir."]);
  });

  it("ligar a marca ao nome comum leva junto as linhas de ficha que estavam só com ela", async () => {
    const { cookie } = await empresa();
    const f = await chamar(cookie, "POST", "/producao/fichas-tecnicas", ficha([{ id: "y1", componenteId: "comp-ingrediente", produtoId: "far-a", quantidade: 1, unidade: "KG" }]));
    expect(f.statusCode, f.body).toBe(201);
    expect(f.json().data.estrutura[0].ingredienteId).toBeNull();
    const ing = (await chamar(cookie, "POST", "/producao/ingredientes", { nome: "x", tacoCodigo: FARINHA, ativo: true, produtoIds: ["far-a"], produtoPrincipalId: "far-a" })).json().data;
    const depois = (await chamar(cookie, "GET", `/producao/fichas-tecnicas/${f.json().data.id}`)).json().data;
    expect(depois.estrutura[0]).toMatchObject({ produtoId: "far-a", ingredienteId: ing.id });
  });
});

describe("cópia do documento antigo depois da 0083", () => {
  it("dois ingredientes ativos no mesmo item da TACO: o primeiro fica com as marcas, o outro entra inativo; a ficha copiada ganha o nome comum", async () => {
    const conta = await criarConta("administrador");
    const { cookie } = await entrar(app, conta.email, conta.senha);
    for (const [id, nome, papel] of [["p-pizza", "Massa de pizza", "base"], ["far-a", "Farinha A", null], ["far-b", "Farinha B", null]] as const)
      await pool.query(
        `INSERT INTO produtos (empresa_id, id, codigo_interno, nome, descricao, tipo, status, origem, papel_producao, situacao_ficha, dados)
         VALUES ($1,$2,$2,$3,$3,$4,'ativo',$5,$6,$7,'{"unidade":"KG"}')`,
        [conta.empresaId, id, nome, papel ? "transformacao" : "revenda", papel ? "fabricado" : "comprado", papel, papel ? "pendente" : null]
      );
    const producao = {
      versao: 1,
      ingredientes: [
        { id: "ing-1", nome: "Farinha boa", tacoCodigo: FARINHA, ativo: true, produtoIds: ["far-a"], produtoPrincipalId: "far-a" },
        { id: "ing-2", nome: "Farinha outra", tacoCodigo: FARINHA, ativo: true, produtoIds: ["far-b"], produtoPrincipalId: "far-b" }
      ],
      fichas: [{ id: "ft-doc", produtoId: "p-pizza", nome: "Do zero", padrao: true, quantidadeBase: 10, etapas: [{ id: "et-1", processo: "misturar", ingredientes: [{ produtoId: "far-b", quantidade: 1, unidade: "KG" }], recursos: [] }] }],
      ordens: []
    };
    await chamar(cookie, "POST", "/documentos/importacao", { itens: [{ chave: "cicluz-producao-v1", valor: JSON.stringify(producao) }] });
    // A ficha é lida primeiro (copia as fichas); depois os ingredientes (copia e liga as linhas).
    expect((await chamar(cookie, "GET", "/producao/fichas-tecnicas")).statusCode).toBe(200);
    const ings = (await chamar(cookie, "GET", "/producao/ingredientes")).json().data.ingredientes as { id: string; nome: string; ativo: boolean; produtoIds: string[] }[];
    const de = (id: string) => ings.find((i) => i.id === id)!;
    expect([de("ing-1").ativo, de("ing-1").produtoIds, de("ing-2").ativo, de("ing-2").produtoIds]).toEqual([true, ["far-a", "far-b"], false, []]);
    expect(ings.find((i) => i.id === "ing-1")!.nome).toBe("Farinha, de trigo");
    const ft = (await chamar(cookie, "GET", "/producao/fichas-tecnicas/ft-doc")).json().data;
    expect(ft.estrutura[0]).toMatchObject({ produtoId: "far-b", ingredienteId: "ing-1" });
  });

  it("gravar os parâmetros sem o campo novo (tela aberta antes da troca) mantém as compras recentes", async () => {
    const { cookie } = await empresa();
    const p0 = (await chamar(cookie, "GET", "/producao/parametros-custo")).json().data;
    const a = await chamar(cookie, "PUT", "/producao/parametros-custo", { horasMes: 220, encargosPct: 35, precoKwh: null, precoGasKg: null, janelaCompraDias: 120, versao: p0.versao });
    expect(a.json().data.janelaCompraDias).toBe(120);
    const b = await chamar(cookie, "PUT", "/producao/parametros-custo", { horasMes: 200, encargosPct: 35, precoKwh: null, precoGasKg: null, versao: a.json().data.versao });
    expect([b.statusCode, b.json().data.horasMes, b.json().data.janelaCompraDias]).toEqual([200, 200, 120]);
  });
});

describe("0083: os dados de antes", () => {
  const sql = readFileSync(new URL("../../db/migrations/0083_ficha_nome_comum.sql", import.meta.url), "utf8")
    .split("--> statement-breakpoint")
    .map((s) => s.replace(/^\s*--.*$/gm, "").trim())
    .filter(Boolean);
  const juntarRepetidos = sql.find((s) => s.startsWith("WITH grupos"))!;
  const ligarLinhas = sql.find((s) => s.startsWith("UPDATE producao_ficha_estrutura"))!;

  it("ingredientes ativos no mesmo item da TACO: o mais antigo fica com as marcas, o outro fica inativo; a linha da ficha ganha o nome comum", async () => {
    const { cookie, conta } = await empresa();
    const f = await chamar(cookie, "POST", "/producao/fichas-tecnicas", ficha([{ id: "z1", componenteId: "comp-ingrediente", produtoId: "far-b", quantidade: 1, unidade: "KG" }]));
    expect(f.statusCode, f.body).toBe(201);
    const cliente = await pool.connect();
    try {
      await cliente.query("BEGIN");
      // Como estava antes da 0083: sem o índice único, dois ingredientes ativos no mesmo item e a linha só com a marca.
      await cliente.query(`DROP INDEX producao_ingredientes_taco_uq`);
      const e = conta.empresaId;
      await cliente.query(`INSERT INTO producao_ingredientes (empresa_id, id, nome, nome_chave, taco_codigo, criado_em) VALUES ($1,'ing-velho','Farinha','farinha',$2, now() - interval '2 days'), ($1,'ing-novo','Farinha 2','farinha 2',$2, now())`, [e, FARINHA]);
      await cliente.query(`INSERT INTO producao_ingrediente_produtos (empresa_id, ingrediente_id, produto_id, ordem) VALUES ($1,'ing-velho','far-a',0), ($1,'ing-novo','far-b',0)`, [e]);
      await cliente.query(`UPDATE producao_ficha_estrutura SET ingrediente_id = NULL WHERE empresa_id = $1`, [e]);
      await cliente.query(juntarRepetidos);
      await cliente.query(ligarLinhas);
      const ings = (await cliente.query(`SELECT id, ativo, atualizado_por FROM producao_ingredientes WHERE empresa_id = $1 ORDER BY id`, [e])).rows;
      expect(ings).toEqual([{ id: "ing-novo", ativo: false, atualizado_por: "migracao-0083" }, { id: "ing-velho", ativo: true, atualizado_por: null }]);
      const marcas = (await cliente.query(`SELECT produto_id FROM producao_ingrediente_produtos WHERE empresa_id = $1 AND ingrediente_id = 'ing-velho' ORDER BY ordem`, [e])).rows;
      expect(marcas.map((x: { produto_id: string }) => x.produto_id)).toEqual(["far-a", "far-b"]);
      const linhas = (await cliente.query(`SELECT id, produto_id, ingrediente_id FROM producao_ficha_estrutura WHERE empresa_id = $1`, [e])).rows;
      expect(linhas).toEqual([{ id: "z1", produto_id: "far-b", ingrediente_id: "ing-velho" }]);
    } finally {
      await cliente.query("ROLLBACK");
      cliente.release();
    }
  });
});
