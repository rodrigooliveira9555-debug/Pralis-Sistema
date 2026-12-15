import { readFileSync } from "node:fs";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// P-97, entrega 3 (0085): o 5S da etapa gravado e lido (senso, onde, quais bens, tempo fixo ou por ciclo), o banco conferindo e a conversão
// das "tarefas de apoio" de antes. Dados 100% fictícios.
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
  for (const [id, cat, proc] of [["forno", "equipamento", "proc-assar"], ["assadeira", "utensilio", null]] as const) {
    await pool.query(`INSERT INTO patrimonio_bens (empresa_id, id, nome, categoria) VALUES ($1,$2,$2,$3)`, [conta.empresaId, id, cat]);
    if (proc) await pool.query(`INSERT INTO patrimonio_bem_processos (empresa_id, bem_id, tipo_processo_id) VALUES ($1,$2,$3)`, [conta.empresaId, id, proc]);
  }
  return { cookie, conta };
}
const cinco = (extra: Record<string, unknown> = {}) => ({ id: "s1", senso: "higiene", tipo: "lavar as assadeiras", escopo: "utensilio", tempoMin: 2, tempoModo: "por_ciclo", bemIds: ["assadeira"], ...extra });
const ficha = (apoio: unknown[]) => ({
  produtoId: "p-pao", nome: "Do zero", padrao: true, ativa: true, rende: 10, producaoDe: null, producaoAte: null, pesoFinalKg: null, pesoUnitarioG: null, porcaoG: null,
  estrutura: [{ id: "x1", componenteId: "comp-ingrediente", produtoId: "far", quantidade: 1, unidade: "KG" }],
  etapas: [{
    id: "e1", automatica: null, processoId: "proc-assar", processoAntigo: null, alvoComponenteId: null, localId: null, instrucao: "", faixaDe: null, faixaAte: null,
    gargalo: false, capacidadeMin: null, capacidadeMax: 10, capacidadeUnidade: "UN", tempoMin: 10, acompanhamento: "sem", minutosPresos: null, nivelMinimo: null,
    cargoKey: null, cargoNome: null, cargosAlternativos: [], itens: [], apoio,
    bens: [{ bemId: "forno", papel: "equipamento", principal: true }, { bemId: "assadeira", papel: "utensilio", principal: false }]
  }]
});

describe("P-97 entrega 3: o 5S da etapa", () => {
  it("grava e lê o senso, onde, quais bens e o tempo por ciclo; o tempo da pessoa conta os ciclos; as regras em português", async () => {
    const { cookie } = await empresa();
    const r = await chamar(cookie, "POST", "/producao/fichas-tecnicas", ficha([cinco(), cinco({ id: "s2", senso: "organizacao", tipo: null, escopo: "ambiente", tempoMin: 5, tempoModo: "fixo", bemIds: [] })]));
    expect(r.statusCode, r.body).toBe(201);
    const f = r.json().data;
    const e = f.etapas.find((x: { processoId: string }) => x.processoId === "proc-assar");
    expect(e.apoio).toEqual([
      { id: "s1", senso: "higiene", tipo: "lavar as assadeiras", escopo: "utensilio", tempoMin: 2, tempoModo: "por_ciclo", bemIds: ["assadeira"] },
      { id: "s2", senso: "organizacao", tipo: null, escopo: "ambiente", tempoMin: 5, tempoModo: "fixo", bemIds: [] }
    ]);
    // 25 unidades em ciclos de 10 = 3 ciclos: 5S = 2 × 3 + 5.
    const contas = (await chamar(cookie, "GET", `/producao/fichas-tecnicas/${f.id}/contas?quantidade=25`)).json().data;
    expect(contas.tempos.apoioMin).toBe(11);
    const casos: [unknown, RegExp][] = [
      [cinco({ escopo: "ambiente", bemIds: [] }), /no ambiente o tempo é fixo/],
      [cinco({ bemIds: ["forno"] }), /marque só utensílios/],
      [cinco({ senso: "limpeza" }), /./]
    ];
    for (const [a, msg] of casos) {
      const ruim = await chamar(cookie, "POST", "/producao/fichas-tecnicas", { ...ficha([a]), padrao: false, nome: "Outra" });
      expect(ruim.statusCode, JSON.stringify(a)).toBe(400);
      expect(ruim.json().title).toMatch(msg);
    }
  });
});

describe("0085: as tarefas de apoio de antes", () => {
  const sql = readFileSync(new URL("../../db/migrations/0085_ficha_5s.sql", import.meta.url), "utf8")
    .split("--> statement-breakpoint")
    .map((s) => s.replace(/^\s*--.*$/gm, "").trim())
    .filter(Boolean);
  const converter = sql.find((s) => s.startsWith('UPDATE "producao_ficha_etapa_apoio"'))!;

  it("o tipo de antes vira o senso; o que não é Organizar/Higienizar/Separar fica como descrição; o banco confere o 5S", async () => {
    const { cookie, conta } = await empresa();
    const f = (await chamar(cookie, "POST", "/producao/fichas-tecnicas", ficha([]))).json().data;
    const etapaId = f.etapas.find((x: { processoId: string }) => x.processoId === "proc-assar").id;
    const cliente = await pool.connect();
    try {
      await cliente.query("BEGIN");
      const linha = (id: string, tipo: string, ordem: number) =>
        cliente.query(`INSERT INTO producao_ficha_etapa_apoio (empresa_id, id, etapa_id, ordem, tipo, escopo, tempo_min) VALUES ($1,$2,$3,$4,$5,'utensilio',3)`, [conta.empresaId, id, etapaId, ordem, tipo]);
      await linha("v1", "Separar", 0);
      await linha("v2", "Higienizar", 1);
      await linha("v3", "Varrer o chão", 2);
      await cliente.query(converter);
      const rows = (await cliente.query(`SELECT id, senso, tipo FROM producao_ficha_etapa_apoio WHERE empresa_id = $1 ORDER BY id`, [conta.empresaId])).rows;
      expect(rows).toEqual([
        { id: "v1", senso: "utilizacao", tipo: null },
        { id: "v2", senso: "higiene", tipo: null },
        { id: "v3", senso: "organizacao", tipo: "Varrer o chão" }
      ]);
      await expect(cliente.query(`UPDATE producao_ficha_etapa_apoio SET escopo = 'ambiente', tempo_modo = 'por_ciclo' WHERE id = 'v1' AND empresa_id = $1`, [conta.empresaId])).rejects.toThrow(/producao_ficha_etapa_apoio_modo_check/);
    } finally {
      await cliente.query("ROLLBACK");
      cliente.release();
    }
  });
});
