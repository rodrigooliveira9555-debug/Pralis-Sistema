import { randomBytes } from "node:crypto";
import type { Checklist as C } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Checklist de admissão no servidor (DP bloco 05b, migration 0038): só a parte manual (responsável, prazo, observação e a situação da
// capacitação / o "não aplicável" do uniforme). Só quem edita pessoas; sempre na empresa da sessão; versão; auditoria. Dados fictícios.
process.env["DADOS_PESSOAIS_CHAVE"] = randomBytes(32).toString("base64");

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: string;
let adminId = "";
let leitor: string;
let outraEmpresa: string;
let outroId = "";
let pessoa = "";

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  adminId = a.usuarioId;
  admin = (await entrar(app, a.email, a.senha)).cookie;
  const l = await criarConta("usuario", a.empresaNome);
  await pool.query(
    `UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`,
    [l.usuarioId],
  );
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, 'Leitor DP') RETURNING id`,
    [a.empresaId],
  );
  await pool.query(
    `INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, 'pessoas_visualizar')`,
    [rows[0]!.id],
  );
  await pool.query(
    `INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`,
    [l.usuarioId, rows[0]!.id],
  );
  leitor = (await entrar(app, l.email, l.senha)).cookie;
  const o = await criarConta("administrador");
  outroId = o.usuarioId;
  outraEmpresa = (await entrar(app, o.email, o.senha)).cookie;
  const r = await app.inject({
    method: "POST",
    url: "/api/dp/colaboradores",
    headers: comSessao(admin),
    payload: {
      nome: "Candidata Fictícia",
      cpf: "52998224725",
      whatsapp: "(32) 99999-0001",
      email: "",
      nascimento: "1995-04-10",
      turno: "Manhã",
      postoId: null,
    },
  });
  expect(r.statusCode).toBe(201);
  pessoa = r.json<{ data: { id: string } }>().data.id;
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

const vazio = {
  situacao: null,
  concluidoEm: null,
  responsavelId: null,
  prazo: null,
  observacao: "",
  versao: null,
};
const pedir = async (
  cookie: string,
  method: "GET" | "PUT",
  url: string,
  payload?: unknown,
) => {
  const r = await app.inject({
    method,
    url,
    headers: comSessao(cookie),
    ...(payload ? { payload } : {}),
  });
  return {
    status: r.statusCode,
    corpo: r.json<{ data: C.ChecklistResposta; code?: string }>(),
  };
};
const item = (id: string, nome: string, corpo: unknown, cookie = admin) =>
  pedir(
    cookie,
    "PUT",
    `/api/dp/colaboradores/${id}/checklist/admissao/${nome}`,
    corpo,
  );
const doItem = (r: { corpo: { data: C.ChecklistResposta } }, nome: string) =>
  r.corpo.data.itens.find((i) => i.item === nome);

describe("checklist de admissão no servidor", () => {
  it("lista vazia e responsáveis da empresa; leitor sem edição não vê", async () => {
    const r = await pedir(admin, "GET", "/api/dp/checklist?processo=admissao");
    expect(r.status).toBe(200);
    expect(r.corpo.data.itens).toEqual([]);
    expect(r.corpo.data.responsaveis.some((x) => x.id === adminId)).toBe(true);
    expect(r.corpo.data.responsaveis.some((x) => x.id === outroId)).toBe(false);
    expect(
      (await pedir(leitor, "GET", "/api/dp/checklist?processo=admissao"))
        .status,
    ).toBe(403);
    expect(
      (await pedir(admin, "GET", "/api/dp/checklist?processo=outro")).status,
    ).toBe(400);
  });

  it("capacitação feita grava com data e responsável; versão errada é recusada", async () => {
    expect(
      (await item(pessoa, "capacitacao", { ...vazio, situacao: "entregue" }))
        .status,
    ).toBe(400);
    const r = await item(pessoa, "capacitacao", {
      ...vazio,
      situacao: "entregue",
      concluidoEm: "2026-12-06",
      responsavelId: adminId,
    });
    expect(r.status).toBe(200);
    expect(doItem(r, "capacitacao")).toMatchObject({
      situacao: "entregue",
      concluidoEm: "2026-12-06",
      responsavelId: adminId,
      versao: 1,
    });
    const repetido = await item(pessoa, "capacitacao", {
      ...vazio,
      responsavelId: adminId,
    });
    expect([repetido.status, repetido.corpo.code]).toEqual([
      409,
      "CHECKLIST_VERSAO",
    ]);
    const segunda = await item(pessoa, "capacitacao", {
      ...vazio,
      prazo: "2026-12-20",
      versao: 1,
    });
    expect(doItem(segunda, "capacitacao")).toMatchObject({
      situacao: null,
      concluidoEm: null,
      prazo: "2026-12-20",
      versao: 2,
    });
  });

  it("item com fonte própria não recebe situação; uniforme só não aplicável com motivo", async () => {
    const exame = await item(pessoa, "exame", {
      ...vazio,
      situacao: "entregue",
      concluidoEm: "2026-12-06",
    });
    expect([exame.status, exame.corpo.code]).toEqual([
      400,
      "CHECKLIST_SITUACAO",
    ]);
    expect(
      (
        await item(pessoa, "exame", {
          ...vazio,
          responsavelId: adminId,
          observacao: "Agendar na clínica",
        })
      ).status,
    ).toBe(200);
    expect(
      (await item(pessoa, "uniforme", { ...vazio, situacao: "nao_aplicavel" }))
        .status,
    ).toBe(400);
    const uni = await item(pessoa, "uniforme", {
      ...vazio,
      situacao: "nao_aplicavel",
      observacao: "Prestador sem uniforme",
    });
    expect(doItem(uni, "uniforme")).toMatchObject({
      situacao: "nao_aplicavel",
      observacao: "Prestador sem uniforme",
    });
    const errado = await item(pessoa, "xyz", vazio);
    expect([errado.status, errado.corpo.code]).toEqual([
      400,
      "CHECKLIST_ITEM_INVALIDO",
    ]);
    expect(
      (
        await pedir(
          admin,
          "PUT",
          `/api/dp/colaboradores/${pessoa}/checklist/demissao/capacitacao`,
          vazio,
        )
      ).status,
    ).toBe(400);
  });

  it("responsável de outra empresa, pessoa de outra empresa e leitor são recusados", async () => {
    const resp = await item(pessoa, "contrato", {
      ...vazio,
      responsavelId: outroId,
    });
    expect([resp.status, resp.corpo.code]).toEqual([
      400,
      "CHECKLIST_RESPONSAVEL_INVALIDO",
    ]);
    expect((await item(pessoa, "contrato", vazio, outraEmpresa)).status).toBe(
      404,
    );
    expect((await item(pessoa, "contrato", vazio, leitor)).status).toBe(403);
    expect((await item("nao-existe", "contrato", vazio)).status).toBe(404);
  });

  it("cada gravação fica na auditoria, sem CPF", async () => {
    const { rows } = await pool.query<{ depois: unknown }>(
      `SELECT depois FROM auditoria WHERE entidade = 'colaborador_checklist' AND entidade_id = $1`,
      [`${pessoa}:admissao:capacitacao`],
    );
    expect(rows.length).toBe(2);
    expect(JSON.stringify(rows)).not.toContain("52998224725");
  });
});
