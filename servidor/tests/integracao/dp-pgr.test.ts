import type { Pgr } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// PGR, riscos por cargo e saneantes (DP bloco 13, migration 0060): permissões, só a própria empresa, versão, validações, auditoria e o
// alerta de componente restrito na compra (só avisa). Dados fictícios.

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: { cookie: string; empresaId: string };
let leitor: string;
let editor: string;
let semAcesso: string;
let outra: { cookie: string; empresaId: string };

const tipos = [
  { id: "uni-01", name: "LOJA/ATENDIMENTO - BONÉ UC", category: "Boné ou Touca" },
  { id: "uni-60", name: "LUVA NITRÍLICA", category: "EPI" },
  { id: "uni-61", name: "ÓCULOS DE PROTEÇÃO", category: "EPI" }
];

async function importar(cookie: string) {
  const r = await app.inject({
    method: "POST",
    url: "/api/documentos/importacao",
    headers: comSessao(cookie),
    payload: {
      itens: [
        { chave: "cicluz-cargos-referencia-v1", valor: "{}" },
        { chave: "cicluz-uniformes-tipos-v1", valor: JSON.stringify({ version: 1, tipos }) }
      ]
    }
  });
  expect(r.statusCode).toBe(201);
}

async function usuarioCom(a: { empresaNome: string; empresaId: string }, permissoes: string[]) {
  const u = await criarConta("usuario", a.empresaNome);
  await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [u.usuarioId]);
  if (permissoes.length) {
    const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, $2) RETURNING id`, [
      a.empresaId,
      `Teste ${u.usuarioId}`
    ]);
    for (const p of permissoes) await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, $2)`, [rows[0]!.id, p]);
    await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [u.usuarioId, rows[0]!.id]);
  }
  return (await entrar(app, u.email, u.senha)).cookie;
}

const produto = (empresaId: string, id: string, nome: string) =>
  pool.query(
    `INSERT INTO produtos (empresa_id, id, codigo_interno, nome, descricao, tipo, status, origem) VALUES ($1,$2,$2,$3,$3,'revenda','ativo','comprado')`,
    [empresaId, id, nome]
  );

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  admin = { cookie: (await entrar(app, a.email, a.senha)).cookie, empresaId: a.empresaId };
  await importar(admin.cookie);
  leitor = await usuarioCom(a, ["pessoas_visualizar"]);
  editor = await usuarioCom(a, ["pessoas_editar"]);
  semAcesso = await usuarioCom(a, []);
  const o = await criarConta("administrador");
  outra = { cookie: (await entrar(app, o.email, o.senha)).cookie, empresaId: o.empresaId };
  await produto(a.empresaId, "p-cloro", "Água sanitária");
  await produto(a.empresaId, "p-det", "Detergente neutro");
  await produto(o.empresaId, "p-outra", "Produto da outra");
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

type R = Pgr.PgrResposta & Pgr.SaneanteResposta & Pgr.AlertasRestritosResposta;
const pedir = async (cookie: string, method: "GET" | "POST" | "PUT" | "DELETE", url: string, payload?: unknown) => {
  const r = await app.inject({ method, url, headers: comSessao(cookie), ...(payload ? { payload } : {}) });
  return { status: r.statusCode, corpo: r.json<{ data: R; code?: string }>() };
};
const codigo = (r: { status: number; corpo: { code?: string } }) => [r.status, r.corpo.code];
const comp = (extra: Partial<Pgr.ComponenteEnvio> = {}) => ({ nome: "Hipoclorito de sódio", cas: "7681-52-9", restrito: false, motivo: "", ativo: true, versao: null, ...extra });
const risco = (extra: Partial<Pgr.RiscoEnvio> = {}) => ({
  cargoChave: "ref:0",
  tipo: "psicossocial",
  perigo: "Pressão por metas no horário de pico",
  nivel: "medio",
  componenteId: null,
  medidas: "Pausas e revezamento",
  epiPecas: [],
  versao: null,
  ...extra
});
const auditoria = async (entidade: string, id: string) =>
  (await pool.query<{ acao: string }>(`SELECT acao FROM auditoria WHERE entidade = $1 AND entidade_id = $2 ORDER BY em`, [entidade, id])).rows.map((r) => r.acao);

let cloroId = "";
let amoniaId = "";

describe("PGR: componentes químicos", () => {
  it("vê quem vê ou edita pessoas; sem permissão, 403", async () => {
    expect(codigo(await pedir(semAcesso, "GET", "/api/dp/pgr"))).toEqual([403, "DP_PGR_SEM_ACESSO"]);
    const l = await pedir(leitor, "GET", "/api/dp/pgr");
    expect(l.status).toBe(200);
    expect(l.corpo.data.podeEditar).toBe(false);
    expect(l.corpo.data.cargos.some((c) => c.chave === "ref:0")).toBe(true);
    expect(l.corpo.data.epis).toEqual([
      { id: "uni-60", nome: "LUVA NITRÍLICA" },
      { id: "uni-61", nome: "ÓCULOS DE PROTEÇÃO" }
    ]);
    expect((await pedir(editor, "GET", "/api/dp/pgr")).corpo.data.podeEditar).toBe(true);
  });

  it("só quem edita pessoas grava", async () => {
    expect(codigo(await pedir(leitor, "POST", "/api/dp/pgr/componentes", comp()))).toEqual([403, "DP_PGR_SEM_ACESSO"]);
  });

  it("restrito pede motivo; CAS confere o dígito", async () => {
    expect((await pedir(editor, "POST", "/api/dp/pgr/componentes", comp({ restrito: true, motivo: "" }))).status).toBe(400);
    expect((await pedir(editor, "POST", "/api/dp/pgr/componentes", comp({ cas: "7681-52-8" }))).status).toBe(400);
  });

  it("cria, aceita CAS sem traço e recusa o mesmo nome sem acento ou caixa", async () => {
    const r = await pedir(editor, "POST", "/api/dp/pgr/componentes", comp({ cas: "7681529" }));
    expect(r.status).toBe(200);
    const c = r.corpo.data.componentes.find((x) => x.nome === "Hipoclorito de sódio")!;
    expect(c).toMatchObject({ cas: "7681-52-9", restrito: false, ativo: true, versao: 1 });
    cloroId = c.id;
    expect(codigo(await pedir(editor, "POST", "/api/dp/pgr/componentes", comp({ nome: "HIPOCLORITO  DE SODIO", cas: "" })))).toEqual([
      409,
      "DP_PGR_COMPONENTE_REPETIDO"
    ]);
    const am = await pedir(editor, "POST", "/api/dp/pgr/componentes", comp({ nome: "Amônia", cas: "7664-41-7", restrito: true, motivo: "NR-15 anexo 11: a empresa não usa" }));
    amoniaId = am.corpo.data.componentes.find((x) => x.nome === "Amônia")!.id;
    expect(await auditoria("dp_componentes_quimicos", cloroId)).toEqual(["criou"]);
  });

  it("editar confere a versão; desativar é auditado", async () => {
    expect(codigo(await pedir(editor, "PUT", `/api/dp/pgr/componentes/${cloroId}`, comp({ versao: 7 })))).toEqual([409, "DP_PGR_VERSAO"]);
    const r = await pedir(editor, "PUT", `/api/dp/pgr/componentes/${cloroId}`, comp({ ativo: false, versao: 1 }));
    expect(r.corpo.data.componentes.find((x) => x.id === cloroId)).toMatchObject({ ativo: false, versao: 2 });
    await pedir(editor, "PUT", `/api/dp/pgr/componentes/${cloroId}`, comp({ ativo: true, versao: 2 }));
    expect(await auditoria("dp_componentes_quimicos", cloroId)).toEqual(["criou", "desativou", "reativou"]);
  });

  it("a outra empresa não vê nem mexe", async () => {
    expect((await pedir(outra.cookie, "GET", "/api/dp/pgr")).corpo.data.componentes).toEqual([]);
    expect(codigo(await pedir(outra.cookie, "PUT", `/api/dp/pgr/componentes/${cloroId}`, comp({ versao: 3 })))).toEqual([404, "DP_PGR_NAO_ENCONTRADO"]);
  });
});

describe("PGR: riscos por cargo", () => {
  let id = "";
  it("cria risco psicossocial com EPI de categoria EPI", async () => {
    const r = await pedir(editor, "POST", "/api/dp/pgr/riscos", risco({ epiPecas: ["uni-61"] }));
    expect(r.status).toBe(200);
    const x = r.corpo.data.riscos.find((k) => k.cargoChave === "ref:0")!;
    expect(x).toMatchObject({ tipo: "psicossocial", nivel: "medio", epiPecas: ["uni-61"], versao: 1 });
    id = x.id;
  });

  it("recusa cargo que não existe, peça que não é EPI e componente fora do químico", async () => {
    expect(codigo(await pedir(editor, "POST", "/api/dp/pgr/riscos", risco({ cargoChave: "ref:999" })))).toEqual([404, "DP_PGR_CARGO_NAO_ENCONTRADO"]);
    expect(codigo(await pedir(editor, "POST", "/api/dp/pgr/riscos", risco({ epiPecas: ["uni-01"] })))).toEqual([422, "DP_PGR_EPI_INVALIDO"]);
    expect((await pedir(editor, "POST", "/api/dp/pgr/riscos", risco({ componenteId: cloroId }))).status).toBe(400);
  });

  it("químico com componente; componente de outra empresa não entra", async () => {
    const r = await pedir(editor, "POST", "/api/dp/pgr/riscos", risco({ tipo: "quimico", perigo: "Contato com cloro", nivel: "alto", componenteId: cloroId, epiPecas: ["uni-60"] }));
    expect(r.status).toBe(200);
    const o = await pedir(outra.cookie, "POST", "/api/dp/pgr/componentes", comp());
    const deOutra = o.corpo.data.componentes[0]!.id;
    expect(codigo(await pedir(editor, "POST", "/api/dp/pgr/riscos", risco({ tipo: "quimico", componenteId: deOutra })))).toEqual([
      422,
      "DP_PGR_COMPONENTE_INVALIDO"
    ]);
  });

  it("editar e excluir conferem a versão e vão para a auditoria", async () => {
    expect(codigo(await pedir(editor, "PUT", `/api/dp/pgr/riscos/${id}`, risco({ nivel: "alto", versao: 9 })))).toEqual([409, "DP_PGR_VERSAO"]);
    const r = await pedir(editor, "PUT", `/api/dp/pgr/riscos/${id}`, risco({ nivel: "muito_alto", versao: 1 }));
    expect(r.corpo.data.riscos.find((k) => k.id === id)).toMatchObject({ nivel: "muito_alto", versao: 2 });
    expect(codigo(await pedir(editor, "DELETE", `/api/dp/pgr/riscos/${id}?versao=1`))).toEqual([409, "DP_PGR_VERSAO"]);
    const d = await pedir(editor, "DELETE", `/api/dp/pgr/riscos/${id}?versao=2`);
    expect(d.corpo.data.riscos.some((k) => k.id === id)).toBe(false);
    expect(await auditoria("dp_cargo_riscos", id)).toEqual(["criou", "alterou", "desativou"]);
  });
});

describe("PGR: vários riscos de uma vez (DES - Vinculação Rápida)", () => {
  const lote = (corpo: unknown, cookie = editor) => pedir(cookie, "PUT", "/api/dp/pgr/riscos", corpo);
  const piso = async () => (await pedir(editor, "GET", "/api/dp/pgr")).corpo.data.riscos.filter((r) => r.perigo === "Piso molhado fictício");
  const novo = (cargoChave: string) => ({ ...risco({ cargoChave, tipo: "acidente", perigo: "Piso molhado fictício" }), id: null });

  it("cria em vários cargos, muda o nível e tira, com auditoria de cada um", async () => {
    const r = await lote({ gravar: [novo("ref:0"), novo("ref:1")], excluir: [] });
    expect(r.status).toBe(200);
    const criados = r.corpo.data.riscos.filter((x) => x.perigo === "Piso molhado fictício");
    expect(criados.map((x) => x.cargoChave).sort()).toEqual(["ref:0", "ref:1"]);
    const [a, b] = [criados.find((x) => x.cargoChave === "ref:0")!, criados.find((x) => x.cargoChave === "ref:1")!];
    const s = await lote({ gravar: [{ ...novo("ref:0"), id: a.id, nivel: "alto", versao: a.versao }], excluir: [{ id: b.id, versao: b.versao }] });
    expect(s.status).toBe(200);
    expect(await piso()).toMatchObject([{ id: a.id, nivel: "alto", versao: 2 }]);
    expect(await auditoria("dp_cargo_riscos", a.id)).toEqual(["criou", "alterou"]);
    expect(await auditoria("dp_cargo_riscos", b.id)).toEqual(["criou", "desativou"]);
  });

  it("um que não pode desfaz todos: versão antiga, cargo que não existe", async () => {
    const antes = await piso();
    expect(codigo(await lote({ gravar: [novo("ref:1")], excluir: [{ id: antes[0]!.id, versao: 99 }] }))).toEqual([409, "DP_PGR_VERSAO"]);
    expect(codigo(await lote({ gravar: [novo("ref:1"), novo("ref:999")], excluir: [] }))).toEqual([404, "DP_PGR_CARGO_NAO_ENCONTRADO"]);
    expect(await piso()).toEqual(antes);
  });

  it("salvar de novo o que já entrou não cria o risco outra vez, nem repetido no mesmo lote", async () => {
    const antes = await piso();
    const igual = { ...novo("ref:0"), perigo: "PISO  molhado fictício" };
    expect(codigo(await lote({ gravar: [novo("ref:1"), igual], excluir: [] }))).toEqual([409, "DP_PGR_RISCO_REPETIDO"]);
    expect(codigo(await lote({ gravar: [novo("ref:1"), novo("ref:1")], excluir: [] }))).toEqual([409, "DP_PGR_RISCO_REPETIDO"]);
    const [a, b] = await Promise.all([lote({ gravar: [novo("ref:1")], excluir: [] }), lote({ gravar: [novo("ref:1")], excluir: [] })]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const criado = (await piso()).find((r) => r.cargoChave === "ref:1")!;
    await lote({ gravar: [], excluir: [{ id: criado.id, versao: criado.versao }] });
    expect(await piso()).toEqual(antes);
  });

  it("vazio ou com o mesmo risco duas vezes é recusado; quem só vê e a outra empresa não gravam", async () => {
    const [a] = await piso();
    const fora = { id: a!.id, versao: a!.versao };
    expect((await lote({ gravar: [], excluir: [] })).status).toBe(400);
    expect((await lote({ gravar: [], excluir: [fora, fora] })).status).toBe(400);
    expect(codigo(await lote({ gravar: [], excluir: [fora] }, leitor))).toEqual([403, "DP_PGR_SEM_ACESSO"]);
    expect(codigo(await lote({ gravar: [], excluir: [fora] }, outra.cookie))).toEqual([404, "DP_PGR_NAO_ENCONTRADO"]);
    expect(await piso()).toHaveLength(1);
  });
});

describe("produto de limpeza (saneante) e alerta na compra", () => {
  it("produto sem saneante; marcar com componentes, Anvisa e FDS", async () => {
    const g = await pedir(admin.cookie, "GET", "/api/produtos/item/p-cloro/saneante");
    expect(g.corpo.data.saneante).toBeNull();
    expect(g.corpo.data.componentes.map((c) => c.nome)).toEqual(["Amônia", "Hipoclorito de sódio"]);
    const r = await pedir(admin.cookie, "PUT", "/api/produtos/item/p-cloro/saneante", {
      saneante: true,
      registroAnvisa: "3.0000.0000",
      fdsReferencia: "Pasta da limpeza, FDS rev. 2026",
      componentes: [cloroId, amoniaId],
      versao: null
    });
    expect(r.status).toBe(200);
    expect(r.corpo.data.saneante).toMatchObject({ registroAnvisa: "3.0000.0000", versao: 1 });
    expect([...r.corpo.data.saneante!.componentes].sort()).toEqual([cloroId, amoniaId].sort());
  });

  it("a compra só avisa: o produto com componente restrito ativo aparece no alerta", async () => {
    const a = await pedir(admin.cookie, "GET", "/api/produtos/alertas-restritos");
    expect(a.corpo.data.produtos).toEqual([{ produtoId: "p-cloro", componentes: [{ nome: "Amônia", motivo: "NR-15 anexo 11: a empresa não usa" }] }]);
    expect((await pedir(outra.cookie, "GET", "/api/produtos/alertas-restritos")).corpo.data.produtos).toEqual([]);
  });

  it("o PGR mostra em que produtos cada componente aparece, só da própria empresa", async () => {
    const usos = (await pedir(leitor, "GET", "/api/dp/pgr")).corpo.data.usos;
    expect([...usos].sort((a, b) => a.componenteId.localeCompare(b.componenteId))).toEqual(
      [
        { componenteId: cloroId, produtoId: "p-cloro", produto: "Água sanitária" },
        { componenteId: amoniaId, produtoId: "p-cloro", produto: "Água sanitária" }
      ].sort((a, b) => a.componenteId.localeCompare(b.componenteId))
    );
    expect((await pedir(outra.cookie, "GET", "/api/dp/pgr")).corpo.data.usos).toEqual([]);
  });

  it("componente desativado sai do alerta e continua na composição", async () => {
    const lista = (await pedir(editor, "GET", "/api/dp/pgr")).corpo.data.componentes;
    const am = lista.find((c) => c.id === amoniaId)!;
    await pedir(editor, "PUT", `/api/dp/pgr/componentes/${amoniaId}`, comp({ nome: am.nome, cas: am.cas ?? "", restrito: true, motivo: am.motivo, ativo: false, versao: am.versao }));
    expect((await pedir(admin.cookie, "GET", "/api/produtos/alertas-restritos")).corpo.data.produtos).toEqual([]);
    const g = await pedir(admin.cookie, "GET", "/api/produtos/item/p-cloro/saneante");
    expect(g.corpo.data.saneante!.componentes).toContain(amoniaId);
    expect(g.corpo.data.componentes.some((c) => c.id === amoniaId)).toBe(true);
    // Componente desativado não entra em outro produto.
    expect(
      codigo(await pedir(admin.cookie, "PUT", "/api/produtos/item/p-det/saneante", { saneante: true, registroAnvisa: "", fdsReferencia: "", componentes: [amoniaId], versao: null }))
    ).toEqual([422, "PRODUTO_SANEANTE_COMPONENTE_INVALIDO"]);
  });

  it("versão, outra empresa e quem não é de Compras", async () => {
    const envio = { saneante: true, registroAnvisa: "", fdsReferencia: "", componentes: [cloroId], versao: null };
    expect(codigo(await pedir(admin.cookie, "PUT", "/api/produtos/item/p-cloro/saneante", envio))).toEqual([409, "PRODUTO_SANEANTE_VERSAO"]);
    expect(codigo(await pedir(outra.cookie, "GET", "/api/produtos/item/p-cloro/saneante"))).toEqual([404, "PRODUTO_NAO_ENCONTRADO"]);
    expect(codigo(await pedir(semAcesso, "GET", "/api/produtos/item/p-cloro/saneante"))).toEqual([403, "INSUFFICIENT_PERMISSION"]);
  });

  it("deixar de ser saneante tira a composição e vai para a auditoria", async () => {
    const r = await pedir(admin.cookie, "PUT", "/api/produtos/item/p-cloro/saneante", { saneante: false, registroAnvisa: "", fdsReferencia: "", componentes: [], versao: 1 });
    expect(r.corpo.data.saneante).toBeNull();
    const { rows } = await pool.query(`SELECT 1 FROM produtos_componentes WHERE empresa_id = $1 AND produto_id = 'p-cloro'`, [admin.empresaId]);
    expect(rows).toEqual([]);
    expect(await auditoria("produtos_saneante", "p-cloro")).toEqual(["criou", "desativou"]);
  });
});
