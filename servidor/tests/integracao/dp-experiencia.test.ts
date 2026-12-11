import { randomBytes } from "node:crypto";
import { diaNegocio, type ColaboradoresResposta } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Contrato de experiência no servidor (0074, P-89): PUT /api/dp/colaboradores/:id/experiencia, devolvido na lista de colaboradores com o
// aviso (parâmetro aviso_experiencia_dias). Limite legal no banco, versão, empresa, permissão e auditoria. Dados fictícios.
process.env["DADOS_PESSOAIS_CHAVE"] = randomBytes(32).toString("base64");

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: string;
let leitor: string;
let outraEmpresa: string;
let empresaId = "";
let pessoa = "";
const hoje = diaNegocio(new Date());

// CPF fictício com dígitos verificadores válidos (mesma conta de dp-admissao.test.ts).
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

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  empresaId = a.empresaId;
  admin = (await entrar(app, a.email, a.senha)).cookie;
  const l = await criarConta("usuario", a.empresaNome);
  await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [l.usuarioId]);
  const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, 'Leitor DP') RETURNING id`, [a.empresaId]);
  await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, 'pessoas_visualizar')`, [rows[0]!.id]);
  await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [l.usuarioId, rows[0]!.id]);
  leitor = (await entrar(app, l.email, l.senha)).cookie;
  const o = await criarConta("administrador");
  outraEmpresa = (await entrar(app, o.email, o.senha)).cookie;
  const r = await app.inject({
    method: "POST",
    url: "/api/dp/colaboradores",
    headers: comSessao(admin),
    payload: { nome: "Pessoa Fictícia Experiência", cpf: cpfDe("246813579"), whatsapp: "(32) 99999-0002", email: "", nascimento: "1996-05-12", turno: "Manhã", postoId: null }
  });
  expect(r.statusCode).toBe(201);
  pessoa = r.json<{ data: { id: string } }>().data.id;
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

type Corpo = { data: ColaboradoresResposta; code?: string };
const pedir = async (cookie: string, method: "GET" | "PUT" | "POST", url: string, payload?: unknown) => {
  const r = await app.inject({ method, url, headers: comSessao(cookie), ...(payload ? { payload } : {}) });
  return { status: r.statusCode, corpo: r.json<Corpo>() };
};
const gravar = (cookie: string, corpo: Record<string, unknown>, id = pessoa) =>
  pedir(cookie, "PUT", `/api/dp/colaboradores/${id}/experiencia`, {
    inicio: hoje,
    primeiraEtapaDias: 45,
    prorrogacaoDias: 45,
    observacoes: "",
    versao: null,
    ...corpo
  });
const daPessoa = (r: { corpo: Corpo }) => r.corpo.data.colaboradores.find((c) => c.id === pessoa)!;

describe("contrato de experiência no servidor", () => {
  it("sem contrato: a lista traz experiencia null e o aviso padrão de 10 dias", async () => {
    const r = await pedir(admin, "GET", "/api/dp/colaboradores");
    expect(r.corpo.data.avisoExperienciaDias).toBe(10);
    expect(daPessoa(r).admissao?.experiencia).toBeNull();
  });

  it("grava 45 + 45, depois prorrogação menor, com a versão", async () => {
    const criar = await gravar(admin, { observacoes: "Contrato padrão" });
    expect(criar.status).toBe(200);
    expect(daPessoa(criar).admissao?.experiencia).toMatchObject({ inicio: hoje, primeiraEtapaDias: 45, prorrogacaoDias: 45, observacoes: "Contrato padrão", versao: 1 });
    expect((await gravar(admin, { versao: null })).corpo.code).toBe("EXPERIENCIA_VERSAO");
    expect((await gravar(admin, { versao: 7 })).corpo.code).toBe("EXPERIENCIA_VERSAO");
    const mudar = await gravar(admin, { prorrogacaoDias: 30, versao: 1 });
    expect(mudar.status).toBe(200);
    expect(daPessoa(mudar).admissao?.experiencia).toMatchObject({ prorrogacaoDias: 30, observacoes: "", versao: 2 });
  });

  it("passa de 90 dias: a API recusa e o banco também", async () => {
    expect((await gravar(admin, { primeiraEtapaDias: 60, prorrogacaoDias: 31, versao: 2 })).status).toBe(400);
    await expect(
      pool.query(`UPDATE colaborador_contrato_experiencia SET prorrogacao_dias = 60 WHERE empresa_id = $1`, [empresaId])
    ).rejects.toThrow();
  });

  it("o aviso segue o parâmetro do DP aviso_experiencia_dias", async () => {
    const p = await app.inject({
      method: "POST",
      url: "/api/dp/parametros",
      headers: comSessao(admin),
      payload: { chave: "aviso_experiencia_dias", valor: 15, vigenteDesde: hoje, motivo: "Teste" }
    });
    expect(p.statusCode).toBe(201);
    expect((await pedir(admin, "GET", "/api/dp/colaboradores")).corpo.data.avisoExperienciaDias).toBe(15);
  });

  it("quem só vê enxerga, mas não grava; outra empresa não acha a pessoa", async () => {
    expect(daPessoa(await pedir(leitor, "GET", "/api/dp/colaboradores")).admissao?.experiencia?.prorrogacaoDias).toBe(30);
    expect((await gravar(leitor, { versao: 2 })).status).toBe(403);
    expect((await gravar(outraEmpresa, { versao: 2 })).status).toBe(404);
  });

  it("auditoria registra criou e alterou, só com datas e dias (o alterou, só o que mudou)", async () => {
    const { rows } = await pool.query(
      `SELECT acao, depois FROM auditoria WHERE entidade = 'colaborador_contrato_experiencia' AND empresa_id = $1 ORDER BY id`,
      [empresaId]
    );
    expect(rows.map((r) => r.acao)).toEqual(["criou", "alterou"]);
    // "alterou" guarda só o que mudou (auditoria.repository.ts).
    expect(rows[1].depois).toEqual({ prorrogacaoDias: 30 });
  });
});
