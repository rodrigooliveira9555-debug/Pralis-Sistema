import { randomBytes } from "node:crypto";
import { diaNegocio, type Checklist as C } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Devolução no desligamento (0076, P-91): crachá, chave e EPI fora do Uniformes. Lançar só com desligamento iniciado; registrar a
// devolução com a versão; o banco recusa devolvido sem data e não devolvido sem motivo; retirar só o que está a devolver (fica na
// auditoria e some da lista); permissão e empresa. Dados fictícios.
process.env["DADOS_PESSOAIS_CHAVE"] = randomBytes(32).toString("base64");

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: string;
let leitor: string;
let outraEmpresa: string;
let empresaId = "";
let pessoa = "";
const hoje = diaNegocio(new Date());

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
    payload: { nome: "Pessoa Fictícia Devolução", cpf: cpfDe("135792468"), whatsapp: "(32) 99999-0003", email: "", nascimento: "1992-03-15", turno: "Manhã", postoId: null }
  });
  expect(r.statusCode).toBe(201);
  pessoa = r.json<{ data: { id: string } }>().data.id;
  await pool.query(`UPDATE colaboradores SET situacao = 'ativo', ativado_em = now() WHERE id = $1`, [pessoa]);
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

type Corpo = { data: C.ChecklistResposta; code?: string };
const pedir = async (cookie: string, method: "GET" | "POST" | "PUT", url: string, payload?: unknown) => {
  const r = await app.inject({ method, url, headers: comSessao(cookie), ...(payload ? { payload } : {}) });
  return { status: r.statusCode, corpo: r.json<Corpo>() };
};
const url = (resto = "") => `/api/dp/colaboradores/${pessoa}/devolucoes${resto}`;
const cracha = { tipo: "cracha", descricao: "Crachá de acesso", identificacao: "0042" };

describe("devolução no desligamento", () => {
  let itemId = "";
  let chaveId = "";

  it("só depois de iniciar o desligamento", async () => {
    const r = await pedir(admin, "POST", url(), cracha);
    expect([r.status, r.corpo.code]).toEqual([400, "DEVOLUCAO_SEM_DESLIGAMENTO"]);
    expect((await pedir(admin, "POST", `/api/dp/colaboradores/${pessoa}/desligamento`, {})).status).toBe(200);
  });

  it("lança crachá e chave; o checklist da demissão traz a lista", async () => {
    expect((await pedir(admin, "POST", url(), cracha)).status).toBe(200);
    const r = await pedir(admin, "POST", url(), { tipo: "chave", descricao: "Chave do depósito", identificacao: "" });
    expect(r.status).toBe(200);
    const lista = r.corpo.data.devolucoes!.filter((d) => d.colaboradorId === pessoa);
    expect(lista.map((d) => [d.tipo, d.situacao, d.versao])).toEqual([
      ["cracha", "pendente", 1],
      ["chave", "pendente", 1]
    ]);
    itemId = lista[0]!.id;
    chaveId = lista[1]!.id;
    expect((await pedir(admin, "GET", "/api/dp/checklist?processo=admissao")).corpo.data.devolucoes).toBeUndefined();
    expect((await pedir(admin, "POST", url(), { tipo: "cofre", descricao: "x", identificacao: "" })).status).toBe(400);
  });

  it("registra a devolução com a versão; não devolvido pede o motivo", async () => {
    const base = { ...cracha, observacao: "", versao: 1 };
    expect((await pedir(admin, "PUT", url("/" + itemId), { ...base, situacao: "devolvido", devolvidoEm: null })).status).toBe(400);
    const ok = await pedir(admin, "PUT", url("/" + itemId), { ...base, situacao: "devolvido", devolvidoEm: hoje });
    expect(ok.status).toBe(200);
    expect(ok.corpo.data.devolucoes!.find((d) => d.id === itemId)).toMatchObject({ situacao: "devolvido", devolvidoEm: hoje, versao: 2 });
    expect((await pedir(admin, "PUT", url("/" + itemId), { ...base, situacao: "devolvido", devolvidoEm: hoje })).corpo.code).toBe("DEVOLUCAO_VERSAO");
    const semMotivo = { tipo: "chave", descricao: "Chave do depósito", identificacao: "", situacao: "nao_devolvido", devolvidoEm: null, observacao: "", versao: 1 };
    expect((await pedir(admin, "PUT", url("/" + chaveId), semMotivo)).status).toBe(400);
    await expect(
      pool.query(`UPDATE colaborador_devolucoes SET situacao = 'devolvido' WHERE id = $1`, [chaveId])
    ).rejects.toThrow();
  });

  it("retira só o que está a devolver; o retirado some da lista e fica na auditoria", async () => {
    expect((await pedir(admin, "POST", url("/" + itemId + "/retirar"), { versao: 2 })).corpo.code).toBe("DEVOLUCAO_REGISTRADA");
    const r = await pedir(admin, "POST", url("/" + chaveId + "/retirar"), { versao: 1 });
    expect(r.status).toBe(200);
    expect(r.corpo.data.devolucoes!.some((d) => d.id === chaveId)).toBe(false);
    expect((await pedir(admin, "POST", url("/" + chaveId + "/retirar"), { versao: 2 })).status).toBe(404);
    const { rows } = await pool.query(
      `SELECT acao FROM auditoria WHERE entidade = 'colaborador_devolucoes' AND empresa_id = $1 ORDER BY id`,
      [empresaId]
    );
    expect(rows.map((x) => x.acao)).toEqual(["criou", "criou", "alterou", "desativou"]);
  });

  it("quem só vê não grava; outra empresa não acha a pessoa", async () => {
    expect((await pedir(leitor, "POST", url(), cracha)).status).toBe(403);
    expect((await pedir(outraEmpresa, "POST", url(), cracha)).status).toBe(404);
    expect((await pedir(outraEmpresa, "GET", "/api/dp/checklist?processo=demissao")).corpo.data.devolucoes).toEqual([]);
  });
});
