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
      { bemId: "assadeira", papel: "utensilio", principal: false, tempoMin: 5, tempoModo: "independente", acompanhamento: "com", minutosPresos: null, juntoAnterior: true }
    ]);
    // 25 unidades = 3 ciclos: max(54, 5) = 54 de produção; pessoa 54 × 4/18 + 5 = 17.
    const c = (await chamar(cookie, "GET", `/producao/fichas-tecnicas/${r.json().data.id}/contas?quantidade=25`)).json().data;
    expect([c.tempos.producaoMin, c.tempos.pessoaMin]).toEqual([54, 17]);
    const ruim = await chamar(cookie, "POST", "/producao/fichas-tecnicas", { ...ficha([{ bemId: "forno", papel: "equipamento", principal: true, tempoMin: 10, tempoModo: "por_ciclo", acompanhamento: "parcial", minutosPresos: 30 }]), padrao: false, nome: "Outra" });
    expect(ruim.statusCode).toBe(400);
    expect(ruim.json().title).toMatch(/o tempo preso não pode passar do tempo do equipamento/);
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
