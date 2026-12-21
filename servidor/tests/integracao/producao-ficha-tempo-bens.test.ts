import { readFileSync } from "node:fs";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// P-97, entrega 4 (0086): o tempo e o acompanhamento de cada equipamento, gravado e lido; a migration passa o tempo da etapa para o
// equipamento principal sem mudar as contas. Dados 100% fictícios.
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

type Metodo = "GET" | "POST" | "PUT";
const chamar = (cookie: string, method: Metodo, url: string, payload?: unknown) =>
  app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });

async function empresa() {
  const conta = await criarConta("administrador");
  const { cookie } = await entrar(app, conta.email, conta.senha);
  for (const [id, nome, papel] of [["p-pao", "Pão", "final"], ["far", "Farinha", null]] as const)
    await pool.query(
      `INSERT INTO produtos (empresa_id, id, codigo_interno, nome, descricao, tipo, status, origem, papel_producao, situacao_ficha, dados)
       VALUES ($1,$2,$2,$3,$3,$4,'ativo',$5,$6,$7,'{"unidade":"KG"}')`,
      [conta.empresaId, id, nome, papel ? "transformacao" : "revenda", papel ? "fabricado" : "comprado", papel, papel ? "pendente" : null]
    );
  for (const [id, cat] of [["forno", "equipamento"], ["assadeira", "utensilio"]] as const) {
    await pool.query(`INSERT INTO patrimonio_bens (empresa_id, id, nome, categoria) VALUES ($1,$2,$2,$3)`, [conta.empresaId, id, cat]);
    if (cat === "equipamento") await pool.query(`INSERT INTO patrimonio_bem_processos (empresa_id, bem_id, tipo_processo_id) VALUES ($1,$2,'proc-assar')`, [conta.empresaId, id]);
  }
  return { cookie, conta };
}
const ficha = (bens: unknown[], etapa: Record<string, unknown> = {}) => ({
  produtoId: "p-pao", nome: "Do zero", padrao: true, ativa: true, rende: 10, producaoDe: null, producaoAte: null, pesoFinalKg: null, pesoUnitarioG: null, porcaoG: null,
  estrutura: [{ id: "x1", componenteId: "comp-ingrediente", produtoId: "far", quantidade: 1, unidade: "KG" }],
  etapas: [{
    id: "e1", automatica: null, processoId: "proc-assar", processoAntigo: null, alvoComponenteId: null, localId: null, instrucao: "", faixaDe: null, faixaAte: null,
    gargalo: false, capacidadeMin: null, capacidadeMax: 10, capacidadeUnidade: "UN", tempoMin: 0, acompanhamento: "com", minutosPresos: null, nivelMinimo: null,
    cargoKey: null, cargoNome: null, cargosAlternativos: [], itens: [], apoio: [], bens, ...etapa
  }]
});

describe("P-97 entrega 4: tempo por equipamento", () => {
  it("grava e lê o tempo, o modo, o acompanhamento e o junto; as contas usam cada um", async () => {
    const { cookie } = await empresa();
    const r = await chamar(cookie, "POST", "/producao/fichas-tecnicas", ficha([
      { bemId: "forno", papel: "equipamento", principal: true, tempoMin: 18, tempoModo: "por_ciclo", acompanhamento: "parcial", minutosPresos: 4 },
      { bemId: "assadeira", papel: "utensilio", principal: false, tempoMin: 5, tempoModo: "independente", acompanhamento: "com", juntoAnterior: true }
    ]));
    expect(r.statusCode, r.body).toBe(201);
    const e = r.json().data.etapas.find((x: { processoId: string }) => x.processoId === "proc-assar");
    expect(e.bens).toEqual([
      { bemId: "forno", papel: "equipamento", principal: true, tempoMin: 18, tempoModo: "por_ciclo", acompanhamento: "parcial", minutosPresos: 4, juntoAnterior: false },
      // Demanda de 21/12, entrega 3: o "independente" que chega de uma tela aberta antes da troca é gravado como fixo (a mesma conta).
      { bemId: "assadeira", papel: "utensilio", principal: false, tempoMin: 5, tempoModo: "fixo", acompanhamento: "com", minutosPresos: null, juntoAnterior: true }
    ]);
    // 25 unidades = 3 ciclos: max(54, 5) = 54 de produção; pessoa 54 × 4/18 + 5 = 17.
    const c = (await chamar(cookie, "GET", `/producao/fichas-tecnicas/${r.json().data.id}/contas?quantidade=25`)).json().data;
    expect([c.tempos.producaoMin, c.tempos.pessoaMin]).toEqual([54, 17]);
    const ruim = await chamar(cookie, "POST", "/producao/fichas-tecnicas", { ...ficha([{ bemId: "forno", papel: "equipamento", principal: true, tempoMin: 10, tempoModo: "por_ciclo", acompanhamento: "parcial", minutosPresos: 30 }]), padrao: false, nome: "Outra" });
    expect(ruim.statusCode).toBe(400);
    expect(ruim.json().title).toMatch(/o tempo preso não pode passar do tempo do equipamento/);
  });
});

describe("RN10: o tempo da ficha padrão do produto, para o horário limite do Como se pede", () => {
  it("devolve o tempo de produção de cada quantidade; sem ficha, null; quantidade inválida, 400", async () => {
    const { cookie } = await empresa();
    const r = await chamar(cookie, "POST", "/producao/fichas-tecnicas", ficha([
      { bemId: "forno", papel: "equipamento", principal: true, tempoMin: 18, tempoModo: "por_ciclo", acompanhamento: "com", minutosPresos: null }
    ]));
    expect(r.statusCode, r.body).toBe(201);
    // 10 unidades = 1 ciclo de 18 min; 25 = 3 ciclos (54 min), a mesma conta das contas da ficha.
    const t = await chamar(cookie, "GET", "/producao/fichas-tecnicas/produto/p-pao/tempos?quantidades=25,10,25");
    expect(t.statusCode, t.body).toBe(200);
    expect(t.json().data).toEqual({
      fichaId: r.json().data.id,
      fichaNome: "Do zero",
      tempos: [{ quantidade: 25, producaoMin: 54 }, { quantidade: 10, producaoMin: 18 }]
    });
    const sem = (await chamar(cookie, "GET", "/producao/fichas-tecnicas/produto/far/tempos?quantidades=5")).json().data;
    expect(sem).toEqual({ fichaId: null, fichaNome: null, tempos: [{ quantidade: 5, producaoMin: null }] });
    expect((await chamar(cookie, "GET", "/producao/fichas-tecnicas/produto/p-pao/tempos?quantidades=0")).statusCode).toBe(400);
    expect((await chamar(cookie, "GET", "/producao/fichas-tecnicas/produto/p-pao/tempos?quantidades=abc")).statusCode).toBe(400);
  });
});

describe("0086: o tempo de hoje da etapa vai para o equipamento principal, sem mudar as contas", () => {
  const sql = readFileSync(new URL("../../db/migrations/0086_tempo_por_bem.sql", import.meta.url), "utf8")
    .split("--> statement-breakpoint")
    .map((s) => s.replace(/^\s*--.*$/gm, "").trim())
    .filter(Boolean);
  const passar = sql.find((s) => s.startsWith("WITH alvo"))!;
  const zerar = sql.find((s) => s.startsWith('UPDATE "producao_ficha_etapas"'))!;

  it("o principal ganha o tempo, o acompanhamento e os minutos presos; a etapa fica com 0; o tempo e o custo ficam iguais", async () => {
    const { cookie, conta } = await empresa();
    // Como era antes da 0086: o tempo na etapa, os bens sem tempo.
    const f = (await chamar(cookie, "POST", "/producao/fichas-tecnicas", ficha(
      [{ bemId: "forno", papel: "equipamento", principal: true }, { bemId: "assadeira", papel: "utensilio", principal: false }],
      { tempoMin: 18, acompanhamento: "parcial", minutosPresos: 4 }
    ))).json().data;
    const antes = (await chamar(cookie, "GET", `/producao/fichas-tecnicas/${f.id}/contas?quantidade=25`)).json().data.tempos;
    const daEmpresa = (s: string, alias: string) => s.replace(/WHERE /, `WHERE ${alias}.empresa_id = '${conta.empresaId}' AND `);
    await pool.query(daEmpresa(passar, "b"));
    await pool.query(daEmpresa(zerar, "e"));
    const depois = (await chamar(cookie, "GET", `/producao/fichas-tecnicas/${f.id}`)).json().data;
    const e = depois.etapas.find((x: { processoId: string }) => x.processoId === "proc-assar");
    expect([e.tempoMin, e.minutosPresos]).toEqual([0, null]);
    expect(e.bens.map((b: { bemId: string; tempoMin: number | null; acompanhamento: string | null; minutosPresos: number | null }) => [b.bemId, b.tempoMin, b.acompanhamento, b.minutosPresos])).toEqual([
      ["forno", 18, "parcial", 4],
      ["assadeira", null, null, null]
    ]);
    const tempos = (await chamar(cookie, "GET", `/producao/fichas-tecnicas/${f.id}/contas?quantidade=25`)).json().data.tempos;
    expect([tempos.producaoMin, tempos.pessoaMin]).toEqual([antes.producaoMin, antes.pessoaMin]);
  });
});

describe("demanda de 21/12, entrega 3 (0089): tempo em 3 modos e com segundos", () => {
  it("grava o por unidade e os segundos (4 casas) e as contas usam cada modo", async () => {
    const { cookie } = await empresa();
    // Forno 18 min por ciclo (25 = 3 ciclos) + assadeira 0:00:10 por unidade (25 × 10 s = 4 min 10 s) + a etapa fica fixa.
    const r = await chamar(cookie, "POST", "/producao/fichas-tecnicas", ficha([
      { bemId: "forno", papel: "equipamento", principal: true, tempoMin: 18, tempoModo: "por_ciclo", acompanhamento: "sem" },
      { bemId: "assadeira", papel: "utensilio", principal: false, tempoMin: 10 / 60, tempoModo: "por_unidade", acompanhamento: "com" }
    ], { tempoModo: "fixo" }));
    expect(r.statusCode, r.body).toBe(201);
    const e = r.json().data.etapas.find((x: { processoId: string }) => x.processoId === "proc-assar");
    expect([e.tempoModo, e.bens.map((b: { tempoModo: string; tempoMin: number }) => [b.tempoModo, b.tempoMin])]).toEqual(["fixo", [["por_ciclo", 18], ["por_unidade", 0.1667]]]);
    const c = (await chamar(cookie, "GET", `/producao/fichas-tecnicas/${r.json().data.id}/contas?quantidade=25`)).json().data;
    // 54 + 25 × 0,1667 = 58,17 de produção; a pessoa só na assadeira: 4,17.
    expect([c.tempos.producaoMin, c.tempos.pessoaMin]).toEqual([58.17, 4.17]);
    const ruim = await chamar(cookie, "POST", "/producao/fichas-tecnicas", { ...ficha([], { tempoModo: "por_pedido" }), padrao: false, nome: "Outra" });
    expect(ruim.statusCode).toBe(400);
  });

  it("a 0089 troca o independente por fixo sem mudar o tempo nem o custo", async () => {
    const sql = readFileSync(new URL("../../db/migrations/0089_tempo_tres_modos.sql", import.meta.url), "utf8")
      .split("--> statement-breakpoint")
      .map((s) => s.replace(/^\s*--.*$/gm, "").trim())
      .filter(Boolean);
    const trocar = sql.find((s) => s.startsWith('UPDATE "producao_ficha_etapa_bens"'))!;
    const regra = sql.find((s) => s.includes('ADD CONSTRAINT "producao_ficha_etapa_bens_tempo_check"'))!;
    const { cookie, conta } = await empresa();
    const f = (await chamar(cookie, "POST", "/producao/fichas-tecnicas", ficha([
      { bemId: "forno", papel: "equipamento", principal: true, tempoMin: 18, tempoModo: "por_ciclo", acompanhamento: "parcial", minutosPresos: 4 },
      { bemId: "assadeira", papel: "utensilio", principal: false, tempoMin: 5, tempoModo: "fixo", acompanhamento: "com", juntoAnterior: true }
    ]))).json().data;
    const antes = (await chamar(cookie, "GET", `/producao/fichas-tecnicas/${f.id}/contas?quantidade=25`)).json().data;
    // Como estava antes da 0089 (na mesma transação, para não mexer nas outras empresas do teste): o fixo ainda era "independente".
    const cliente = await pool.connect();
    try {
      await cliente.query("BEGIN");
      await cliente.query('ALTER TABLE "producao_ficha_etapa_bens" DROP CONSTRAINT "producao_ficha_etapa_bens_tempo_check"');
      await cliente.query(`UPDATE "producao_ficha_etapa_bens" SET "tempo_modo" = 'independente' WHERE empresa_id = $1 AND "tempo_modo" = 'fixo'`, [conta.empresaId]);
      await cliente.query(trocar);
      await cliente.query(regra);
      await cliente.query("COMMIT");
    } catch (erro) {
      await cliente.query("ROLLBACK");
      throw erro;
    } finally {
      cliente.release();
    }
    const depois = (await chamar(cookie, "GET", `/producao/fichas-tecnicas/${f.id}`)).json().data;
    expect(depois.etapas.find((x: { processoId: string }) => x.processoId === "proc-assar").bens.map((b: { tempoModo: string }) => b.tempoModo)).toEqual(["por_ciclo", "fixo"]);
    const contas = (await chamar(cookie, "GET", `/producao/fichas-tecnicas/${f.id}/contas?quantidade=25`)).json().data;
    expect([contas.tempos.producaoMin, contas.tempos.pessoaMin, contas.custo.total]).toEqual([antes.tempos.producaoMin, antes.tempos.pessoaMin, antes.custo.total]);
  });
});
