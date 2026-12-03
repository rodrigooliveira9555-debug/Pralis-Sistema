import type { HorariosDpResposta } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// DES - Horários e Escalas de trabalho (DP bloco 03a, migration 0032): o documento cicluz-horarios-v1 vira a tabela horarios e
// GET /api/dp/horarios devolve os modelos para quem cuida de pessoas. Dados fictícios.

const CHAVE = "cicluz-horarios-v1";

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: { cookie: string; empresaId: string };
let leitor: string;
let semAcesso: string;
let outraEmpresa: string;

const jornada = (id: string, nome: string, extra: Record<string, unknown> = {}) => ({
  id,
  name: nome,
  type: "Dias fixos da semana",
  active: true,
  notes: "",
  unitIds: [],
  modelo: { nome, sigla: "T", escala: "5x2", dias: ["1", "2", "3", "4", "5"], entrada: "08:00", saida: "17:00", intervaloInicio: "12:00", intervaloMin: 60, porDia: {}, cargaSemanal: 40 },
  history: [],
  ...extra
});

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  admin = { cookie: (await entrar(app, a.email, a.senha)).cookie, empresaId: a.empresaId };
  const documento = { version: 1, jornadas: [jornada("hr-a", "Seg a Sex 08:00-17:00"), jornada("hr-b", "Plantão 12x36", { active: false })], shifts: [], scales: [] };
  const importacao = await app.inject({
    method: "POST",
    url: "/api/documentos/importacao",
    headers: comSessao(admin.cookie),
    payload: { itens: [{ chave: CHAVE, valor: JSON.stringify(documento) }] }
  });
  expect(importacao.statusCode).toBe(201);
  const l = await criarConta("usuario", a.empresaNome);
  await configurada(l.usuarioId);
  await darPermissao(a.empresaId, l.usuarioId, "pessoas_visualizar");
  leitor = (await entrar(app, l.email, l.senha)).cookie;
  const s = await criarConta("usuario", a.empresaNome);
  await configurada(s.usuarioId);
  semAcesso = (await entrar(app, s.email, s.senha)).cookie;
  const o = await criarConta("administrador");
  outraEmpresa = (await entrar(app, o.email, o.senha)).cookie;
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

// Conta criada direto pelo service nasce "de antes" (tudo liberado); marcada como configurada, segue só os cargos de acesso.
async function configurada(usuarioId: string) {
  await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [usuarioId]);
}

async function darPermissao(empresaId: string, usuarioId: string, chave: string) {
  const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, $2) RETURNING id`, [
    empresaId,
    `Teste ${usuarioId}`
  ]);
  await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, $2)`, [rows[0]!.id, chave]);
  await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [usuarioId, rows[0]!.id]);
}

const listar = async (cookie: string) => {
  const r = await app.inject({ method: "GET", url: "/api/dp/horarios", headers: comSessao(cookie) });
  return { status: r.statusCode, dados: r.json<{ data: HorariosDpResposta }>().data };
};

const gravar = (documento: unknown, versaoBase: number) =>
  app.inject({ method: "PUT", url: "/api/documentos", headers: comSessao(admin.cookie), payload: { itens: [{ chave: CHAVE, valor: JSON.stringify(documento), versaoBase }] } });

describe("horários do DP", () => {
  it("a importação monta a tabela e o GET devolve os modelos com as horas HH:MM", async () => {
    const { status, dados } = await listar(admin.cookie);
    expect(status).toBe(200);
    expect(dados.situacao).toMatchObject({ assunto: "horarios", situacao: "ok" });
    expect(dados.horarios.map((h) => [h.id, h.ativo])).toEqual([
      ["hr-b", false],
      ["hr-a", true]
    ]);
    expect(dados.horarios[1]).toMatchObject({ diasSemana: [1, 2, 3, 4, 5], entrada: "08:00", saida: "17:00", intervaloMin: 60, cargaSemanalMin: 2400 });
  });

  it("quem tem Ver colaboradores lê; sem a permissão, 403; outra empresa não vê nada", async () => {
    expect((await listar(leitor)).status).toBe(200);
    expect((await listar(semAcesso)).status).toBe(403);
    const outra = await listar(outraEmpresa);
    expect(outra.status).toBe(200);
    expect(outra.dados.horarios).toEqual([]);
  });

  it("nova gravação refaz a tabela; dado ruim vira falha e a tabela fica na última versão boa", async () => {
    const novo = { version: 1, jornadas: [jornada("hr-a", "Seg a Sex 08:00-17:00", { active: false }), jornada("hr-c", "Sáb 07:00-13:00")], shifts: [], scales: [] };
    expect((await gravar(novo, 1)).statusCode).toBe(200);
    let dados = (await listar(admin.cookie)).dados;
    expect(dados.horarios.map((h) => [h.id, h.ativo])).toEqual([
      ["hr-c", true],
      ["hr-a", false]
    ]);

    const ruim = { ...novo, jornadas: [jornada("hr-d", "Errado", { modelo: { nome: "Errado", dias: ["1"], entrada: "8h" } })] };
    expect((await gravar(ruim, 2)).statusCode).toBe(200);
    dados = (await listar(admin.cookie)).dados;
    expect(dados.situacao).toMatchObject({ situacao: "falha", mensagem: expect.stringContaining('hora "8h"') });
    expect(dados.horarios.map((h) => h.id)).toEqual(["hr-c", "hr-a"]);
  });
});
