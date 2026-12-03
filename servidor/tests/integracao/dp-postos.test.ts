import type { PostosDpResposta } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// DES - Quadro de Lotação (DP bloco 03b, migration 0033): os postos do documento cicluz-location-tree-v1 viram a tabela postos e
// GET /api/dp/postos devolve lugares e postos com as vagas previstas e os nomes de cargo e horário. Dados fictícios.

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: { cookie: string; empresaId: string };
let semAcesso: string;

const arvore = (vagas: number) => ({
  tree: [
    {
      id: "a1",
      name: "Operação",
      color: "#2563eb",
      children: [
        {
          id: "s1",
          name: "Caixa",
          postos: [
            { id: "pt-1", cargoId: "ref:0", horarioId: "hr-a", contratacao: "clt", pagamento: "mensalista", vagas },
            { id: "pt-2", cargoId: "cg-proprio", horarioId: "hr-sumiu", contratacao: "prestador", pagamento: "dia", vagas: 0 }
          ],
          children: []
        }
      ]
    }
  ],
  history: []
});
const horarios = { version: 1, jornadas: [{ id: "hr-a", name: "Manhã", active: true, modelo: { nome: "5x2 · 06:00 às 14:00", dias: ["1"], entrada: "06:00", saida: "14:00" } }], shifts: [], scales: [] };

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  admin = { cookie: (await entrar(app, a.email, a.senha)).cookie, empresaId: a.empresaId };
  const importacao = await app.inject({
    method: "POST",
    url: "/api/documentos/importacao",
    headers: comSessao(admin.cookie),
    payload: {
      itens: [
        { chave: "cicluz-location-tree-v1", valor: JSON.stringify(arvore(4)) },
        { chave: "cicluz-cargos-v1", valor: JSON.stringify([{ id: "cg-proprio", nome: "Repositor Noturno", cbo: "5211-25" }]) },
        { chave: "cicluz-horarios-v1", valor: JSON.stringify(horarios) }
      ]
    }
  });
  expect(importacao.statusCode).toBe(201);
  const s = await criarConta("usuario", a.empresaNome);
  await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [s.usuarioId]);
  semAcesso = (await entrar(app, s.email, s.senha)).cookie;
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

const listar = async (cookie: string) => {
  const r = await app.inject({ method: "GET", url: "/api/dp/postos", headers: comSessao(cookie) });
  return { status: r.statusCode, dados: r.json<{ data: PostosDpResposta }>().data };
};

describe("postos do DP", () => {
  it("devolve lugares e postos com vagas, nome do cargo (referência e cadastrado) e do horário", async () => {
    const { status, dados } = await listar(admin.cookie);
    expect(status).toBe(200);
    expect(dados.situacao).toMatchObject({ assunto: "locais", situacao: "ok" });
    expect(dados.lugares.map((l) => [l.id, l.nivel])).toEqual([
      ["a1", 1],
      ["s1", 2]
    ]);
    const [p1, p2] = dados.postos;
    expect(p1).toMatchObject({ id: "pt-1", localId: "s1", cargoId: "ref:0", horarioNome: "5x2 · 06:00 às 14:00", vagasPrevistas: 4 });
    expect(p1!.cargoNome).toEqual(expect.any(String));
    expect(p2).toMatchObject({ id: "pt-2", cargoNome: "Repositor Noturno", horarioId: "hr-sumiu", horarioNome: null, vagasPrevistas: 0 });
  });

  it("sem a permissão, 403", async () => {
    expect((await listar(semAcesso)).status).toBe(403);
  });

  it("mudar as vagas no documento refaz a tabela; vaga inválida no banco é recusada", async () => {
    const r = await app.inject({
      method: "PUT",
      url: "/api/documentos",
      headers: comSessao(admin.cookie),
      payload: { itens: [{ chave: "cicluz-location-tree-v1", valor: JSON.stringify(arvore(7)), versaoBase: 1 }] }
    });
    expect(r.statusCode).toBe(200);
    expect((await listar(admin.cookie)).dados.postos[0]!.vagasPrevistas).toBe(7);
    await expect(pool.query(`UPDATE postos SET vagas_previstas = 100 WHERE empresa_id = $1`, [admin.empresaId])).rejects.toThrow(/postos_vagas_previstas_check/);
  });
});
