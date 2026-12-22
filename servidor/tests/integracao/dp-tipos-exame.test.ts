import { randomBytes } from "node:crypto";
import { type ExamesCargo as X, TiposExame as T } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// DES - Tipos de Exame (migration 0093): a lista antiga (documento do site) entra sozinha na primeira leitura, uma vez só; os cinco
// tipos clínicos são fixos; código do eSocial, preparatório e clínica; nome sem repetir; versão; desativar e reativar; mudar o nome
// muda nos exames por cargo; só quem edita pessoas; só a própria empresa; auditoria. Dados fictícios.
process.env["DADOS_PESSOAIS_CHAVE"] = randomBytes(32).toString("base64");

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: string;
let leitor: string;
let outraEmpresa: string;
let empresaId: string;

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  empresaId = a.empresaId;
  admin = (await entrar(app, a.email, a.senha)).cookie;
  // A lista que a loja já tinha: um nome próprio, um repetido com outra escrita e o "Outros", que não vira cadastro.
  await pool.query(`INSERT INTO documentos (empresa_id, chave, valor, versao, atualizado_por) VALUES ($1, 'cicluz-exames-complementares-v1', $2, 1, $3)`, [
    empresaId,
    JSON.stringify(["Audiometria", "Raio-X de tórax", "audiometria ", "Outros"]),
    a.usuarioId
  ]);
  // Um cargo já sugeria um exame que não está na lista: entra também, para não ficar sem cadastro.
  await pool.query(`INSERT INTO cargo_exames (empresa_id, cargo_chave, complementares, atualizado_por) VALUES ($1, 'ref:0', $2, $3)`, [
    empresaId,
    ["Audiometria", "Hemograma"],
    a.usuarioId
  ]);
  const l = await criarConta("usuario", a.empresaNome);
  const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, 'Leitor de pessoas (teste)') RETURNING id`, [
    empresaId
  ]);
  await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, 'pessoas_visualizar')`, [rows[0]!.id]);
  await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [l.usuarioId, rows[0]!.id]);
  // Sem esta marca a conta vale como conta de antes dos cargos de acesso, que edita pessoas (PROJECT_BRAIN/15, item 6).
  await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [l.usuarioId]);
  leitor = (await entrar(app, l.email, l.senha)).cookie;
  const o = await criarConta("administrador");
  outraEmpresa = (await entrar(app, o.email, o.senha)).cookie;
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

const pedir = async <D = T.TiposExameResposta>(cookie: string, method: "GET" | "POST" | "PUT", url: string, payload?: unknown) => {
  const r = await app.inject({ method, url, headers: comSessao(cookie), ...(payload ? { payload } : {}) });
  return { status: r.statusCode, corpo: r.json<{ data: D; code?: string }>() };
};
const codigo = (r: { status: number; corpo: { code?: string } }) => [r.status, r.corpo.code];
const ler = async (cookie = admin) => (await pedir(cookie, "GET", "/api/dp/tipos-exame")).corpo.data.tipos;
const achar = async (nome: string, cookie = admin) => (await ler(cookie)).find((t) => t.nome === nome)!;
const envio = (extra: Partial<T.TipoExameEntrada> = {}): T.TipoExameEntrada => ({
  nome: "Exame Fictício",
  codigoEsocial: "",
  preparatorio: "",
  prestadorId: null,
  ativo: true,
  versao: null,
  ...extra
});
const mudar = (t: T.TipoExame, extra: Partial<T.TipoExameEntrada>, cookie = admin) =>
  pedir(cookie, "PUT", `/api/dp/tipos-exame/${t.id}`, {
    ...envio({ nome: t.nome, codigoEsocial: t.codigoEsocial ?? "", preparatorio: t.preparatorio, prestadorId: t.prestadorId, ativo: t.ativo, versao: t.versao }),
    ...extra
  });

describe("tipos de exame", () => {
  it("a primeira leitura importa a lista antiga uma vez só, mesmo com duas telas abertas juntas", async () => {
    const [a, b] = await Promise.all([ler(), ler()]);
    expect(a.map((t) => t.id).sort()).toEqual(b.map((t) => t.id).sort());
    const nomes = (grupo: string) => a.filter((t) => t.grupo === grupo).map((t) => t.nome).sort();
    expect(nomes("clinico")).toEqual([...T.CLINICOS].sort());
    expect(nomes("complementar")).toEqual(["Audiometria", "Hemograma", "Raio-X de tórax"]);
    // Nada inventado: o código, o preparatório e a clínica vêm vazios.
    expect(a.every((t) => t.codigoEsocial === null && t.preparatorio === "" && t.prestadorId === null && t.ativo)).toBe(true);
    expect((await achar("Audiometria")).cargos).toBe(1);
    const { rows } = await pool.query(`SELECT 1 FROM auditoria WHERE empresa_id = $1 AND entidade = 'dp_tipos_exame' AND entidade_id = 'importacao'`, [empresaId]);
    expect(rows).toHaveLength(1);
  });

  it("empresa sem lista guardada recebe a lista padrão, sem ver a da outra", async () => {
    const tipos = await ler(outraEmpresa);
    expect(tipos.filter((t) => t.grupo === "complementar").map((t) => t.nome).sort()).toEqual([...T.COMPLEMENTARES_PADRAO].sort());
    expect(tipos.some((t) => t.nome === "Raio-X de tórax")).toBe(false);
  });

  it("cadastra com código, preparatório e clínica, e recusa o nome repetido e o código errado", async () => {
    const r = await pedir(admin, "POST", "/api/dp/tipos-exame", envio({ nome: "  Exame   Novo ", codigoEsocial: "1234", preparatorio: "Texto fictício", prestadorId: "prest-1" }));
    expect(r.status).toBe(200);
    expect(r.corpo.data.tipos.find((t) => t.nome === "Exame Novo")).toMatchObject({
      grupo: "complementar",
      codigoEsocial: "1234",
      preparatorio: "Texto fictício",
      prestadorId: "prest-1",
      versao: 1
    });
    expect(codigo(await pedir(admin, "POST", "/api/dp/tipos-exame", envio({ nome: "exame novo" })))).toEqual([409, "TIPO_EXAME_REPETIDO"]);
    expect((await pedir(admin, "POST", "/api/dp/tipos-exame", envio({ nome: "Outro Exame", codigoEsocial: "12" }))).status).toBe(400);
    expect((await pedir(admin, "POST", "/api/dp/tipos-exame", envio({ nome: "X" }))).status).toBe(400);
  });

  it("confere a versão, desativa e reativa", async () => {
    const t = await achar("Exame Novo");
    expect((await mudar(t, { ativo: false })).status).toBe(200);
    expect(codigo(await mudar(t, { ativo: true }))).toEqual([409, "TIPO_EXAME_VERSAO"]);
    expect(codigo(await pedir(admin, "POST", "/api/dp/tipos-exame", envio({ nome: "Exame Novo" })))).toEqual([409, "TIPO_EXAME_REPETIDO"]);
    expect((await mudar(await achar("Exame Novo"), { ativo: true })).status).toBe(200);
    const { rows } = await pool.query<{ acao: string }>(`SELECT acao FROM auditoria WHERE entidade = 'dp_tipos_exame' AND entidade_id = $1 ORDER BY id`, [t.id]);
    expect(rows.map((r) => r.acao)).toEqual(["criou", "desativou", "reativou"]);
  });

  it("os cinco tipos da guia são fixos, mas aceitam preparatório", async () => {
    const t = await achar("Admissional");
    expect(codigo(await mudar(t, { nome: "Admissão" }))).toEqual([422, "TIPO_EXAME_FIXO"]);
    expect(codigo(await mudar(t, { ativo: false }))).toEqual([422, "TIPO_EXAME_FIXO"]);
    expect((await mudar(t, { preparatorio: "Texto fictício" })).status).toBe(200);
    expect((await achar("Admissional")).preparatorio).toBe("Texto fictício");
  });

  it("mudar o nome muda nos exames por cargo, e quem estava com o cargo aberto é avisado", async () => {
    const t = await achar("Audiometria");
    expect((await mudar(t, { nome: "Audiometria tonal" })).status).toBe(200);
    const cargos = (await pedir<X.ExamesCargoResposta>(admin, "GET", "/api/dp/exames-cargo")).corpo.data.cargos;
    expect(cargos.find((c) => c.cargoChave === "ref:0")).toMatchObject({ complementares: ["Audiometria tonal", "Hemograma"], versao: 2 });
    expect((await achar("Audiometria tonal")).cargos).toBe(1);
  });

  it("só quem edita pessoas, só a própria empresa", async () => {
    expect((await pedir(leitor, "GET", "/api/dp/tipos-exame")).status).toBe(403);
    expect((await pedir(leitor, "POST", "/api/dp/tipos-exame", envio())).status).toBe(403);
    expect((await app.inject({ method: "GET", url: "/api/dp/tipos-exame" })).statusCode).toBe(401);
    // Um nome que só existe nesta empresa: com um da lista padrão, a outra responderia "repetido" antes de procurar o id.
    const daqui = await achar("Raio-X de tórax");
    expect(codigo(await mudar(daqui, { preparatorio: "de fora" }, outraEmpresa))).toEqual([404, "TIPO_EXAME_NAO_ENCONTRADO"]);
    expect((await achar("Raio-X de tórax")).preparatorio).toBe("");
  });
});
