import { randomBytes } from "node:crypto";
import { type Uniformes as U } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Devolução de uniforme com estado por peça (DP bloco 07c, migration 0047; Marco, 07/12/2026): o servidor grava estado, destino, motivo e
// contestação; calcula o % (parâmetro do DP na data) e o valor SUGERIDO (venda × quantidade × %); só o destino "estoque" volta ao saldo;
// corrigir sem mudar peça, estado e quantidade mantém o sugerido; o banco recusa destino sem estado. Dados fictícios.
process.env["DADOS_PESSOAIS_CHAVE"] = randomBytes(32).toString("base64");

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: string;
let ana = "";

function cpfDe(base: string) {
  const d = base.split("").map(Number);
  const dv = (n: number) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += d[i]! * (n + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  d.push(dv(9));
  d.push(dv(10));
  return d.join("");
}

const arvore = {
  tree: [
    {
      id: "a1",
      name: "Operação",
      children: [
        { id: "s1", name: "Loja", postos: [{ id: "pt-loja", cargoId: "ref:0", horarioId: "", contratacao: "clt", pagamento: "mensalista", vagas: 3 }], children: [] }
      ]
    }
  ],
  history: []
};

type Resposta = U.GravacaoResposta & { id?: string };
const pedir = async (cookie: string, method: "GET" | "POST" | "PUT", url: string, payload?: unknown) => {
  const r = await app.inject({ method, url, headers: comSessao(cookie), ...(payload ? { payload } : {}) });
  return { status: r.statusCode, corpo: r.json<{ data: Resposta; code?: string }>() };
};
const BASE = "/api/dp/uniformes";
type Item = { estado?: string | null; destino?: string | null; motivo?: string | null; contestacao?: string | null; quantidade?: number };
const lancar = (tipo: string, itens: Item[], extra: Record<string, unknown> = {}) => ({
  tipo,
  data: "2026-12-07",
  colaboradorId: ana,
  devolucaoDe: null,
  itens: itens.map(({ quantidade = 1, ...i }) => ({ pecaId: "uni-05", quantidade, valorUnitarioCentavos: null, ...i })),
  excecaoMotivo: null,
  versao: null,
  ...extra
});

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  admin = (await entrar(app, a.email, a.senha)).cookie;
  const importacao = await app.inject({
    method: "POST",
    url: "/api/documentos/importacao",
    headers: comSessao(admin),
    payload: {
      itens: [
        { chave: "cicluz-location-tree-v1", valor: JSON.stringify(arvore) },
        { chave: "cicluz-cargos-referencia-v1", valor: "{}" },
        { chave: "cicluz-uniformes-tipos-v1", valor: JSON.stringify({ version: 1, tipos: [{ id: "uni-05", name: "CAMISA M FICTÍCIA" }] }) }
      ]
    }
  });
  expect(importacao.statusCode).toBe(201);
  const r = await pedir(admin, "POST", "/api/dp/colaboradores", {
    nome: "Ana Devolução Fictícia",
    cpf: cpfDe("852963741"),
    whatsapp: "(32) 99999-0002",
    email: "",
    nascimento: "1991-04-10",
    turno: "Manhã",
    postoId: "pt-loja"
  });
  expect(r.status).toBe(201);
  ana = r.corpo.data.id!;
  await pool.query(`UPDATE colaboradores SET situacao = 'ativo' WHERE id = $1`, [ana]);
  expect((await pedir(admin, "PUT", BASE + "/pecas/uni-05", { estoqueInicial: 4, custoCentavos: null, vendaCentavos: 3990, versao: null })).status).toBe(200);
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

describe("devolução de uniforme com estado (07c)", () => {
  let entregaId = "";
  let devolucaoId = "";
  const movimento = async (id: string) => (await pedir(admin, "GET", BASE)).corpo.data.movimentos.find((m) => m.id === id)!;

  it("a devolução sem estado, com destino no não devolvido ou motivo curto é recusada", async () => {
    const e = await pedir(admin, "POST", BASE + "/movimentos", lancar("entregue", [{ quantidade: 4 }]));
    expect(e.status).toBe(201);
    entregaId = e.corpo.data.id!;
    const devolver = (i: Item) => pedir(admin, "POST", BASE + "/movimentos", lancar("devolvido", [i], { devolucaoDe: entregaId }));
    expect((await devolver({})).status).toBe(400);
    expect((await devolver({ estado: "usado" })).status).toBe(400);
    expect((await devolver({ estado: "nao_devolvido", destino: "estoque", motivo: "Saiu sem devolver" })).status).toBe(400);
    expect((await devolver({ estado: "danificado", destino: "conserto", motivo: "curto" })).status).toBe(400);
    expect((await pedir(admin, "POST", BASE + "/movimentos", lancar("entregue", [{ estado: "usado", destino: "estoque" }]))).status).toBe(400);
  });

  it("danificado grava estado, destino, motivo, contestação e o sugerido do parâmetro (50%)", async () => {
    const r = await pedir(
      admin,
      "POST",
      BASE + "/movimentos",
      lancar("devolvido", [{ estado: "danificado", destino: "conserto", motivo: "Manga rasgada na costura", contestacao: "Rasgou na máquina" }], {
        devolucaoDe: entregaId
      })
    );
    expect(r.status).toBe(201);
    devolucaoId = r.corpo.data.id!;
    expect((await movimento(devolucaoId)).itens).toEqual([
      {
        pecaId: "uni-05",
        quantidade: 1,
        valorUnitarioCentavos: null,
        estado: "danificado",
        destino: "conserto",
        motivo: "Manga rasgada na costura",
        percentualSugerido: 50,
        valorSugeridoCentavos: 1995,
        contestacao: "Rasgou na máquina"
      }
    ]);
  });

  it("a peça em conserto não volta ao saldo", async () => {
    // Saldo: 4 − 4 = 0 (o conserto não soma). Se somasse, o estoque inicial 3 ainda daria 0; como não soma, daria −1.
    const r = await pedir(admin, "PUT", BASE + "/pecas/uni-05", { estoqueInicial: 3, custoCentavos: null, vendaCentavos: 3990, versao: 1 });
    expect([r.status, r.corpo.code]).toEqual([409, "UNIFORMES_SALDO"]);
  });

  it("corrigir sem mudar peça, estado e quantidade mantém o sugerido; mudar o estado calcula de novo", async () => {
    expect((await pedir(admin, "PUT", BASE + "/pecas/uni-05", { estoqueInicial: 4, custoCentavos: null, vendaCentavos: 5000, versao: 1 })).status).toBe(200);
    const corrigir = (i: Item, versao: number) => pedir(admin, "PUT", `${BASE}/movimentos/${devolucaoId}`, lancar("devolvido", [i], { devolucaoDe: entregaId, versao }));
    expect((await corrigir({ estado: "danificado", destino: "descarte", motivo: "Manga rasgada na costura, sem conserto" }, 1)).status).toBe(200);
    expect((await movimento(devolucaoId)).itens[0]).toMatchObject({ destino: "descarte", percentualSugerido: 50, valorSugeridoCentavos: 1995, contestacao: null });
    expect((await corrigir({ estado: "nao_devolvido", motivo: "A peça não voltou para a loja" }, 2)).status).toBe(200);
    expect((await movimento(devolucaoId)).itens[0]).toMatchObject({ estado: "nao_devolvido", destino: null, percentualSugerido: 100, valorSugeridoCentavos: 5000 });
  });

  it("usado com destino estoque volta ao saldo e não tem sugerido", async () => {
    const r = await pedir(admin, "POST", BASE + "/movimentos", lancar("devolvido", [{ estado: "usado", destino: "estoque" }], { devolucaoDe: entregaId }));
    expect(r.status).toBe(201);
    expect((await movimento(r.corpo.data.id!)).itens[0]).toMatchObject({ estado: "usado", destino: "estoque", motivo: null, percentualSugerido: null, valorSugeridoCentavos: null });
    // Saldo agora 4 − 4 + 1 = 1: o estoque inicial 3 daria 0, aceito.
    expect((await pedir(admin, "PUT", BASE + "/pecas/uni-05", { estoqueInicial: 3, custoCentavos: null, vendaCentavos: 5000, versao: 2 })).status).toBe(200);
  });

  it("o banco recusa destino sem estado e destino no não devolvido (CHECK da 0047)", async () => {
    const { rows } = await pool.query<{ empresa_id: string }>(`SELECT empresa_id FROM uniforme_movimentos WHERE id = $1`, [entregaId]);
    const empresa = rows[0]!.empresa_id;
    const inserir = (estado: string | null, destino: string | null) =>
      pool.query(`UPDATE uniforme_movimento_itens SET estado = $1, destino = $2 WHERE empresa_id = $3 AND movimento_id = $4`, [estado, destino, empresa, entregaId]);
    await expect(inserir(null, "estoque")).rejects.toThrow(/uniforme_movimento_itens_devolucao_check/);
    await expect(inserir("nao_devolvido", "estoque")).rejects.toThrow(/uniforme_movimento_itens_devolucao_check/);
    await expect(inserir("danificado", "conserto")).rejects.toThrow(/uniforme_movimento_itens_motivo_check/);
  });
});
