import { randomBytes } from "node:crypto";
import { type Admissao as A, type ColaboradoresResposta } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Dado de saúde só para o perfil DP (DP bloco 02, plano GP §0.6): exames e ASO exigem editar pessoas E a permissão
// dp_saude_visualizar (o administrador sempre); conta antiga sem cargo não herda saúde; cada leitura fica na auditoria ("visualizou").
// Dados fictícios.
process.env["DADOS_PESSOAIS_CHAVE"] = randomBytes(32).toString("base64");

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let empresaId = "";
let admin: string;
let dpSemSaude: string;
let dpComSaude: string;
let dpComSaudeId = "";
let legado: string;
let leitor: string;

async function comCargo(empresaNome: string, permissoes: string[]) {
  const c = await criarConta("usuario", empresaNome);
  await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [c.usuarioId]);
  const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, $2) RETURNING id`, [
    empresaId,
    "Cargo " + permissoes.join(" ")
  ]);
  for (const p of permissoes) await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, $2)`, [rows[0]!.id, p]);
  await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [c.usuarioId, rows[0]!.id]);
  return { cookie: (await entrar(app, c.email, c.senha)).cookie, id: c.usuarioId };
}

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  empresaId = a.empresaId;
  admin = (await entrar(app, a.email, a.senha)).cookie;
  dpSemSaude = (await comCargo(a.empresaNome, ["pessoas_visualizar", "pessoas_editar"])).cookie;
  const comSaude = await comCargo(a.empresaNome, ["pessoas_visualizar", "pessoas_editar", "dp_saude_visualizar"]);
  dpComSaude = comSaude.cookie;
  dpComSaudeId = comSaude.id;
  leitor = (await comCargo(a.empresaNome, ["pessoas_visualizar", "dp_saude_visualizar"])).cookie;
  // Conta de antes dos cargos de acesso, ainda não configurada: tem o acesso de antes, menos o que é só do administrador.
  const l = await criarConta("usuario", a.empresaNome);
  legado = (await entrar(app, l.email, l.senha)).cookie;
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

type Resposta = ColaboradoresResposta & A.ExamesResposta;
const pedir = async (cookie: string, url: string) => {
  const r = await app.inject({ method: "GET", url, headers: comSessao(cookie) });
  return { status: r.statusCode, corpo: r.json<{ data: Resposta; code?: string }>() };
};
const lidas = async (atorId?: string) =>
  (
    await pool.query<{ ator_id: string; depois: { exames: number } | null }>(
      `SELECT ator_id, depois FROM auditoria WHERE empresa_id = $1 AND entidade = 'colaborador_exames' AND acao = 'visualizou'
       ${atorId ? "AND ator_id = $2" : ""} ORDER BY id`,
      atorId ? [empresaId, atorId] : [empresaId]
    )
  ).rows;

describe("dado de saúde só para o perfil DP", () => {
  it("editar pessoas sem a permissão de saúde: a lista diz e os exames são recusados", async () => {
    const lista = await pedir(dpSemSaude, "/api/dp/colaboradores");
    expect(lista.corpo.data).toMatchObject({ podeEditar: true, podeVerSaude: false });
    const exames = await pedir(dpSemSaude, "/api/dp/exames");
    expect([exames.status, exames.corpo.code]).toEqual([403, "DP_SEM_ACESSO_SAUDE"]);
    const gravar = await app.inject({ method: "POST", url: "/api/dp/exames", headers: comSessao(dpSemSaude), payload: {} });
    expect(gravar.statusCode).toBe(403);
  });

  it("conta antiga sem cargo não herda a saúde; só ver pessoas também não lê exames", async () => {
    expect((await pedir(legado, "/api/dp/colaboradores")).corpo.data).toMatchObject({ podeEditar: true, podeVerSaude: false });
    expect((await pedir(legado, "/api/dp/exames")).corpo.code).toBe("DP_SEM_ACESSO_SAUDE");
    expect((await pedir(leitor, "/api/dp/colaboradores")).corpo.data).toMatchObject({ podeEditar: false, podeVerSaude: false });
    expect((await pedir(leitor, "/api/dp/exames")).status).toBe(403);
  });

  it("com a permissão de saúde lê, e cada leitura fica na auditoria", async () => {
    expect(await lidas()).toEqual([]);
    expect((await pedir(dpComSaude, "/api/dp/colaboradores")).corpo.data).toMatchObject({ podeEditar: true, podeVerSaude: true });
    expect((await pedir(dpComSaude, "/api/dp/exames")).status).toBe(200);
    expect((await pedir(dpComSaude, "/api/dp/exames")).status).toBe(200);
    const doDp = await lidas(dpComSaudeId);
    expect(doDp).toHaveLength(2);
    expect(doDp[0]!.depois).toEqual({ exames: 0, colaboradores: 0 });
  });

  it("o administrador sempre lê, também com log; recusado não gera log", async () => {
    expect((await pedir(admin, "/api/dp/colaboradores")).corpo.data.podeVerSaude).toBe(true);
    expect((await pedir(admin, "/api/dp/exames")).status).toBe(200);
    expect(await lidas()).toHaveLength(3);
  });
});
