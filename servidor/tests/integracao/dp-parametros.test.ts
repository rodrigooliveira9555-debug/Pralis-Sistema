import { diaNegocio, somarDias, type ParametrosDpResposta } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Parâmetros do DP com vigência (bloco 02, migration 0031). Dados fictícios.

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: { cookie: string; empresaId: string };
let leitor: string;
let semAcesso: string;
let outraEmpresa: string;

const hoje = diaNegocio(new Date());
const amanha = somarDias(hoje, 1);
const ontem = somarDias(hoje, -1);

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  admin = { cookie: (await entrar(app, a.email, a.senha)).cookie, empresaId: a.empresaId };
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

// Conta criada direto pelo service nasce "de antes" (legado = acesso de antes, tudo liberado); marcada como configurada, ela
// passa a seguir só os cargos de acesso, como a conta criada pela tela.
async function configurada(usuarioId: string) {
  await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [usuarioId]);
}

// Cargo de acesso direto no banco, só para montar o cenário (a conta comum nasce sem acesso).
async function darPermissao(empresaId: string, usuarioId: string, chave: string) {
  const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, $2) RETURNING id`, [
    empresaId,
    `Teste ${usuarioId}`
  ]);
  await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, $2)`, [rows[0]!.id, chave]);
  await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [usuarioId, rows[0]!.id]);
}

const listar = async (cookie: string) => {
  const r = await app.inject({ method: "GET", url: "/api/dp/parametros", headers: comSessao(cookie) });
  return { status: r.statusCode, dados: r.json<{ data: ParametrosDpResposta }>().data };
};
const criar = (cookie: string, corpo: Record<string, unknown>) =>
  app.inject({ method: "POST", url: "/api/dp/parametros", headers: comSessao(cookie), payload: corpo });
const tolerancia = (r: ParametrosDpResposta) => r.parametros.find((p) => p.chave === "tolerancia_dia_min")!;

describe("parâmetros do DP", () => {
  it("sem nada gravado, mostra os padrões; quem só vê não edita", async () => {
    const { status, dados } = await listar(leitor);
    expect(status).toBe(200);
    expect(dados.podeEditar).toBe(false);
    expect(tolerancia(dados).atual).toEqual({ valor: 10, vigenteDesde: null });
    expect(tolerancia(dados).padrao).toBe(10);
  });

  it("conta sem acesso não vê", async () => {
    expect((await listar(semAcesso)).status).toBe(403);
  });

  it("mudar cria vigência nova: hoje vale já, amanhã fica agendada", async () => {
    expect(
      (await criar(admin.cookie, { chave: "tolerancia_dia_min", valor: 8, vigenteDesde: hoje, motivo: "Convenção nova" })).statusCode
    ).toBe(201);
    expect(
      (await criar(admin.cookie, { chave: "tolerancia_dia_min", valor: 6, vigenteDesde: amanha, motivo: "Ajuste agendado" })).statusCode
    ).toBe(201);
    const t = tolerancia((await listar(admin.cookie)).dados);
    expect(t.atual).toEqual({ valor: 8, vigenteDesde: hoje });
    expect(t.proxima).toMatchObject({ valor: 6, vigenteDesde: amanha, criadoPor: "Pessoa de Teste" });
    expect(t.historico.map((v) => v.valor)).toEqual([6, 8]);
  });

  it("o passado não muda: recusa data passada, data repetida e alteração direta no banco", async () => {
    expect(
      (await criar(admin.cookie, { chave: "tolerancia_dia_min", valor: 7, vigenteDesde: ontem, motivo: "Retroativo" })).json()
    ).toMatchObject({
      code: "DP_PARAMETRO_RETROATIVO"
    });
    expect((await criar(admin.cookie, { chave: "tolerancia_dia_min", valor: 7, vigenteDesde: hoje, motivo: "Repetida" })).statusCode).toBe(
      409
    );
    await expect(pool.query(`UPDATE dp_parametros SET valor = 1 WHERE empresa_id = $1`, [admin.empresaId])).rejects.toThrow(/não muda/);
    await expect(
      pool.query(`DELETE FROM dp_parametros WHERE empresa_id = $1 AND vigente_desde = $2`, [admin.empresaId, hoje])
    ).rejects.toThrow(/não muda/);
  });

  it("só a vigência que ainda não começou pode ser cancelada, e fica na auditoria", async () => {
    const jaVale = await app.inject({
      method: "DELETE",
      url: `/api/dp/parametros/tolerancia_dia_min/${hoje}`,
      headers: comSessao(admin.cookie)
    });
    expect(jaVale.statusCode).toBe(409);
    const agendada = await app.inject({
      method: "DELETE",
      url: `/api/dp/parametros/tolerancia_dia_min/${amanha}`,
      headers: comSessao(admin.cookie)
    });
    expect(agendada.statusCode).toBe(200);
    expect(tolerancia(agendada.json<{ data: ParametrosDpResposta }>().data).proxima).toBeNull();
    const { rows } = await pool.query(`SELECT acao FROM auditoria WHERE empresa_id = $1 AND entidade = 'dp_parametros' ORDER BY id`, [
      admin.empresaId
    ]);
    expect(rows.map((r) => r.acao)).toEqual(["criou", "criou", "desativou"]);
  });

  it("quem só vê não muda; outra empresa não enxerga as vigências", async () => {
    expect((await criar(leitor, { chave: "aviso_falta_min", valor: 60, vigenteDesde: amanha, motivo: "Tentativa" })).statusCode).toBe(403);
    expect(tolerancia((await listar(outraEmpresa)).dados).atual.valor).toBe(10);
  });

  it("valor fora da faixa legal é recusado", async () => {
    expect(
      (await criar(admin.cookie, { chave: "tolerancia_marcacao_min", valor: 15, vigenteDesde: amanha, motivo: "Acima da CLT" })).statusCode
    ).toBe(400);
  });
});
