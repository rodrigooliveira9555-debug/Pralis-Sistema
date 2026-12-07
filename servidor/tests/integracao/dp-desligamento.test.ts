import { randomBytes } from "node:crypto";
import { diaNegocio, type Admissao as A, type ColaboradoresResposta } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Desligamento no servidor (DP bloco 05c, migration 0039): iniciar só de ativo e um em andamento por vez; concluir inativa na mesma
// transação, recusa data antes do início e, sem exame demissional APTO, exige a ciência do DP; cancelar mantém ativo; a situação não
// muda por fora enquanto há desligamento; checklist da demissão só depois de iniciar; tudo na auditoria. Dados fictícios.
process.env["DADOS_PESSOAIS_CHAVE"] = randomBytes(32).toString("base64");

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: string;
let leitor: string;
let outraEmpresa: string;
const hoje = diaNegocio(new Date());

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  admin = (await entrar(app, a.email, a.senha)).cookie;
  const l = await criarConta("usuario", a.empresaNome);
  await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [l.usuarioId]);
  const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, 'Leitor DP') RETURNING id`, [a.empresaId]);
  await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, 'pessoas_visualizar')`, [rows[0]!.id]);
  await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [l.usuarioId, rows[0]!.id]);
  leitor = (await entrar(app, l.email, l.senha)).cookie;
  const o = await criarConta("administrador");
  outraEmpresa = (await entrar(app, o.email, o.senha)).cookie;
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

type Resposta = ColaboradoresResposta & A.ExamesResposta & { id?: string };
const pedir = async (cookie: string, method: "GET" | "POST" | "PUT", url: string, payload?: unknown) => {
  const r = await app.inject({ method, url, headers: comSessao(cookie), ...(payload ? { payload } : {}) });
  return { status: r.statusCode, corpo: r.json<{ data: Resposta; code?: string }>() };
};
const daLista = (r: { corpo: { data: Resposta } }, id: string) => r.corpo.data.colaboradores.find((c) => c.id === id)!;
const desl = (id: string, ato = "", corpo: unknown = {}, cookie = admin) =>
  pedir(cookie, "POST", `/api/dp/colaboradores/${id}/desligamento${ato ? "/" + ato : ""}`, corpo);
const codigo = (r: { status: number; corpo: { code?: string } }) => [r.status, r.corpo.code];

// Candidato criado pela API e posto como ativo direto no banco (a ativação tem o próprio teste em dp-admissao.test.ts).
async function ativo(nome: string, cpf: string) {
  const r = await pedir(admin, "POST", "/api/dp/colaboradores", {
    nome,
    cpf,
    whatsapp: "(32) 99999-0001",
    email: "",
    nascimento: "1990-04-10",
    turno: "Manhã",
    postoId: null
  });
  expect(r.status).toBe(201);
  const id = r.corpo.data.id!;
  await pool.query(`UPDATE colaboradores SET situacao = 'ativo', ativado_em = now() WHERE id = $1`, [id]);
  return id;
}

describe("desligamento no servidor", () => {
  let ana = "";
  let bia = "";
  let caio = "";

  it("iniciar: só ativo, um em andamento por vez, só quem edita e só na própria empresa", async () => {
    const cand = await pedir(admin, "POST", "/api/dp/colaboradores", {
      nome: "Candidato Fictício",
      cpf: "39053344705",
      whatsapp: "(32) 99999-0002",
      email: "",
      nascimento: "1990-04-10",
      turno: "Manhã",
      postoId: null
    });
    expect(codigo(await desl(cand.corpo.data.id!))).toEqual([400, "DESLIGAMENTO_SO_ATIVO"]);
    ana = await ativo("Ana Fictícia", "52998224725");
    expect((await desl(ana, "", {}, leitor)).status).toBe(403);
    expect((await desl(ana, "", {}, outraEmpresa)).status).toBe(404);
    const r = await desl(ana);
    expect(r.status).toBe(200);
    expect(daLista(r, ana).situacao).toBe("ativo");
    expect(daLista(r, ana).admissao?.desligamento).toMatchObject({ situacao: "andamento", versao: 1, dataDesligamento: null });
    expect(codigo(await desl(ana))).toEqual([409, "DESLIGAMENTO_EM_ANDAMENTO"]);
  });

  it("com desligamento em andamento, a situação não muda por fora", async () => {
    const lista = await pedir(admin, "GET", "/api/dp/colaboradores");
    const versao = daLista(lista, ana).versao;
    const r = await pedir(admin, "POST", `/api/dp/colaboradores/${ana}/situacao`, { situacao: "inativo", versao });
    expect(codigo(r)).toEqual([400, "COLABORADOR_EM_DESLIGAMENTO"]);
  });

  it("checklist da demissão só depois de iniciar", async () => {
    bia = await ativo("Bia Fictícia", "11144477735");
    const item = { situacao: "entregue", concluidoEm: hoje, responsavelId: null, prazo: null, observacao: "", versao: null };
    const antes = await pedir(admin, "PUT", `/api/dp/colaboradores/${bia}/checklist/demissao/patrimonio`, item);
    expect(codigo(antes)).toEqual([400, "CHECKLIST_PESSOA_TRAVADA"]);
    expect((await pedir(admin, "PUT", `/api/dp/colaboradores/${ana}/checklist/demissao/patrimonio`, item)).status).toBe(200);
  });

  it("concluir: data antes do início, falta de ciência e versão antiga são recusadas; depois inativa", async () => {
    expect(codigo(await desl(ana, "concluir", { versao: 1, dataDesligamento: "2000-01-01", observacoes: "", ciente: true }))).toEqual([
      400,
      "DESLIGAMENTO_DATA"
    ]);
    expect(codigo(await desl(ana, "concluir", { versao: 1, dataDesligamento: hoje, observacoes: "", ciente: false }))).toEqual([
      400,
      "DESLIGAMENTO_CIENCIA"
    ]);
    expect(codigo(await desl(ana, "concluir", { versao: 7, dataDesligamento: hoje, observacoes: "", ciente: true }))).toEqual([
      409,
      "DESLIGAMENTO_VERSAO"
    ]);
    const r = await desl(ana, "concluir", { versao: 1, dataDesligamento: hoje, observacoes: "Pedido de demissão", ciente: true });
    expect(r.status).toBe(200);
    expect(daLista(r, ana).situacao).toBe("inativo");
    expect(daLista(r, ana).admissao?.desligamento).toMatchObject({
      situacao: "concluido",
      dataDesligamento: hoje,
      observacoes: "Pedido de demissão",
      exameId: null,
      versao: 2
    });
    expect(codigo(await desl(ana, "cancelar", { versao: 2 }))).toEqual([400, "DESLIGAMENTO_SEM_ANDAMENTO"]);
  });

  it("com exame demissional APTO depois do início, conclui sem ciência e guarda o exame", async () => {
    await desl(bia);
    const dados: A.DadosExame = {
      empresa: { nome: "Empresa Fictícia LTDA", cnpj: "11222333000181", autorizador: "Pessoa Fictícia", telefoneAutorizador: "32988887777" },
      pessoa: { nascimento: "1990-04-10", cpf: "11144477735", rg: "MG-00.000.000", setor: "Padaria", cargo: "Padeiro", admissao: "" },
      mudanca: { setor: "", cargo: "", cbo: "" },
      whatsapp: "32999990001",
      complementar: "NÃO",
      complementares: [],
      unidade: "Clínica Fictícia|Centro",
      encaminhador: { nome: "DP Fictício", data: hoje },
      preparadoEm: null,
      aso: null
    };
    const ex = await pedir(admin, "POST", "/api/dp/exames", {
      colaboradorId: bia,
      tipo: "demissional",
      agenda: "realizado",
      data: hoje,
      hora: "08:30",
      resultado: "apto",
      dados,
      versao: null
    });
    expect(ex.status).toBe(201);
    const exameId = ex.corpo.data.id!;
    const r = await desl(bia, "concluir", { versao: 1, dataDesligamento: hoje, observacoes: "", ciente: false });
    expect(r.status).toBe(200);
    expect(daLista(r, bia).admissao?.desligamento).toMatchObject({ situacao: "concluido", exameId });
  });

  it("cancelar mantém ativo e permite iniciar outro depois", async () => {
    caio = await ativo("Caio Fictício", "84434589091");
    await desl(caio);
    expect(codigo(await desl(caio, "cancelar", { versao: 9 }))).toEqual([409, "DESLIGAMENTO_VERSAO"]);
    const r = await desl(caio, "cancelar", { versao: 1 });
    expect(r.status).toBe(200);
    expect(daLista(r, caio).situacao).toBe("ativo");
    expect(daLista(r, caio).admissao?.desligamento?.situacao).toBe("cancelado");
    const outra = await desl(caio);
    expect(daLista(outra, caio).admissao?.desligamento).toMatchObject({ situacao: "andamento", versao: 1 });
  });

  it("cada ato fica na auditoria, sem CPF", async () => {
    const { rows } = await pool.query<{ acao: string; entidade: string; depois: unknown }>(
      `SELECT acao, entidade, depois FROM auditoria WHERE entidade_id = $1 AND entidade IN ('colaborador_desligamentos','colaboradores') ORDER BY id`,
      [ana]
    );
    const desligamentos = rows.filter((x) => x.entidade === "colaborador_desligamentos").map((x) => x.acao);
    expect(desligamentos).toEqual(["criou", "alterou"]);
    expect(rows.some((x) => x.entidade === "colaboradores" && x.acao === "desativou")).toBe(true);
    expect(JSON.stringify(rows)).not.toContain("52998224725");
  });
});
