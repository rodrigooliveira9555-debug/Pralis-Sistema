import type { SetorEtapas } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Etapas do setor (DP bloco 14a, migration 0059). Dados fictícios.

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: { cookie: string; empresaId: string };
let leitor: string;
let soEditor: string;
let semAcesso: string;
let outraEmpresa: string;

const BASE = "/api/dp/setor-etapas";

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  admin = { cookie: (await entrar(app, a.email, a.senha)).cookie, empresaId: a.empresaId };
  const l = await criarConta("usuario", a.empresaNome);
  await configurada(l.usuarioId);
  await darPermissao(a.empresaId, l.usuarioId, "pessoas_visualizar");
  leitor = (await entrar(app, l.email, l.senha)).cookie;
  const ed = await criarConta("usuario", a.empresaNome);
  await configurada(ed.usuarioId);
  await darPermissao(a.empresaId, ed.usuarioId, "pessoas_editar");
  soEditor = (await entrar(app, ed.email, ed.senha)).cookie;
  const s = await criarConta("usuario", a.empresaNome);
  await configurada(s.usuarioId);
  semAcesso = (await entrar(app, s.email, s.senha)).cookie;
  const o = await criarConta("administrador");
  outraEmpresa = (await entrar(app, o.email, o.senha)).cookie;

  // Loja › Copa › Balcão da copa; a cozinha "Copa" fica no subsetor; a Padaria é outro setor.
  const e = a.empresaId;
  await pool.query(
    `INSERT INTO locais (empresa_id, id, pai_id, nivel, ordem, nome) VALUES
      ($1,'area-loja',NULL,1,0,'Loja'), ($1,'setor-copa','area-loja',2,0,'Copa'), ($1,'sub-balcao','setor-copa',3,0,'Balcão da copa'),
      ($1,'setor-padaria','area-loja',2,1,'Padaria')`,
    [e]
  );
  await pool.query(
    `INSERT INTO producao_locais (empresa_id, id, nome, nome_chave, local_id, modelo) VALUES
      ($1,'coz-copa','Copa','copa','sub-balcao','individual'), ($1,'coz-padaria','Padaria','padaria','setor-padaria','individual'),
      ($1,'coz-velha','Cozinha velha','cozinha velha','setor-copa','individual')`,
    [e]
  );
  await pool.query(`UPDATE producao_locais SET ativo = false WHERE empresa_id = $1 AND id = 'coz-velha'`, [e]);
  const produto = (id: string, nome: string, origem: "fabricado" | "comprado", status = "ativo") =>
    pool.query(
      `INSERT INTO produtos (empresa_id, id, codigo_interno, nome, descricao, tipo, status, origem, papel_producao, situacao_ficha)
       VALUES ($1,$2,$2,$3,$3,$4,$5,$6,$7,$8)`,
      [e, id, nome, origem === "fabricado" ? "transformacao" : "revenda", status, origem, origem === "fabricado" ? "final" : null, origem === "fabricado" ? "pendente" : null]
    );
  await produto("p-cafe", "Café", "fabricado");
  await produto("p-pao", "Pão francês", "fabricado");
  await produto("p-cha", "Chá antigo", "fabricado", "inativo");
  await produto("p-sopa", "Sopa", "fabricado");
  await produto("p-agua", "Água", "comprado");
  await pool.query(
    `INSERT INTO produtos_producao (empresa_id, produto_id, local_producao_id) VALUES
      ($1,'p-cafe','coz-copa'), ($1,'p-pao','coz-padaria'), ($1,'p-cha','coz-copa'), ($1,'p-sopa','coz-velha')`,
    [e]
  );
  await pool.query(
    `INSERT INTO patrimonio_bens (empresa_id, id, nome, situacao, local_id) VALUES
      ($1,'b-balcao','Balcão','ativo','sub-balcao'), ($1,'b-balcao-2','Balcão','ativo','setor-copa'),
      ($1,'b-velho','Balcão velho','baixado','setor-copa'), ($1,'b-conserto','Vitrine no conserto','manutencao','setor-copa')`,
    [e]
  );
  await pool.query(
    `INSERT INTO produtos_locais_venda (empresa_id, produto_id, bem_id, ordem) VALUES
      ($1,'p-cafe','b-balcao',1), ($1,'p-agua','b-balcao',1), ($1,'p-pao','b-velho',1), ($1,'p-sopa','b-balcao-2',1), ($1,'p-cafe','b-conserto',2)`,
    [e]
  );
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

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

const pedir = async <T>(cookie: string, method: "GET" | "PUT", url: string, payload?: object) => {
  const r = await app.inject({ method, url, headers: comSessao(cookie), ...(payload ? { payload } : {}) });
  return { status: r.statusCode, corpo: r.json<{ data: T; code?: string }>() };
};
const doSetor = (cookie: string, id: string) => pedir<SetorEtapas.SetorEtapasResposta>(cookie, "GET", `${BASE}/${id}`);
const gravar = (cookie: string, id: string, etapas: unknown) =>
  pedir<SetorEtapas.SetorEtapasResposta>(cookie, "PUT", `${BASE}/${id}`, { etapas });

describe("etapas do setor (0059)", () => {
  it("setor sem nada marcado; as sugestões vêm do setor e dos lugares abaixo dele", async () => {
    const r = await doSetor(admin.cookie, "setor-copa");
    expect(r.status).toBe(200);
    expect(r.corpo.data).toMatchObject({ localId: "setor-copa", nome: "Copa", etapas: [], podeEditar: true });
    // Café: fabricado e ativo, cozinha ativa no subsetor. Fora: chá inativo, sopa de cozinha inativa, pão de outro setor.
    expect(r.corpo.data.produtos.transformar).toEqual([{ produto: "Café", cozinha: "Copa" }]);
    // Só bem ativo conta (baixado e em manutenção ficam fora); o comprado (Água) entra na venda. Dois bens com o mesmo nome são duas linhas (pelo id).
    const vendas = r.corpo.data.produtos.venda.map((v) => [v.bem, [...v.produtos].sort().join("+")].join(":")).sort();
    expect(vendas).toEqual(["Balcão:Sopa", `Balcão:${["Café", "Água"].sort().join("+")}`].sort());
  });

  it("marcar troca o conjunto inteiro e registra na auditoria só o que mudou", async () => {
    expect((await gravar(admin.cookie, "setor-copa", [7, 10, 9])).corpo.data.etapas).toEqual([7, 9, 10]);
    const r = await gravar(admin.cookie, "setor-copa", [10, 7]);
    expect(r.status).toBe(200);
    expect(r.corpo.data.etapas).toEqual([7, 10]);
    await gravar(admin.cookie, "setor-copa", [7, 10]); // igual: não registra de novo
    const { rows } = await pool.query<{ antes: { etapas: string } | null; depois: { etapas: string } }>(
      `SELECT antes, depois FROM auditoria WHERE empresa_id = $1 AND entidade = 'dp_setor_etapas' AND entidade_id = 'setor-copa' ORDER BY id`,
      [admin.empresaId]
    );
    expect(rows.map((l) => l.depois.etapas)).toEqual(["7,9,10", "7,10"]);
  });

  it("a matriz lista cada setor com as etapas marcadas; lugar que saiu da Estrutura não aparece", async () => {
    await pool.query(
      `INSERT INTO dp_setor_etapas (empresa_id, local_id, etapa, criado_por) SELECT $1, 'lugar-que-saiu', 3, usuario_id FROM perfis_usuarios LIMIT 1`,
      [admin.empresaId]
    );
    const r = await pedir<SetorEtapas.MatrizEtapasResposta>(leitor, "GET", BASE);
    expect(r.status).toBe(200);
    expect(r.corpo.data).toEqual({ podeEditar: false, setores: [{ localId: "setor-copa", etapas: [7, 10] }] });
  });

  it("recusa etapa fora de 1 a 11, repetida ou não inteira", async () => {
    for (const etapas of [[0], [12], [7, 7], [2.5], ["3"]]) expect((await gravar(admin.cookie, "setor-copa", etapas)).status).toBe(400);
    await expect(
      pool.query(`INSERT INTO dp_setor_etapas (empresa_id, local_id, etapa, criado_por) SELECT $1, 'setor-copa', 12, id FROM "user" LIMIT 1`, [
        admin.empresaId
      ])
    ).rejects.toThrow(/dp_setor_etapas_etapa_check/);
  });

  it("lugar que não está na Estrutura: 404", async () => {
    const r = await doSetor(admin.cookie, "nao-existe");
    expect(r.status).toBe(404);
    expect(r.corpo.code).toBe("DP_SETOR_NAO_ENCONTRADO");
    expect((await gravar(admin.cookie, "nao-existe", [1])).status).toBe(404);
  });

  it("quem só edita pessoas (sem a permissão de ver) consulta e marca", async () => {
    const v = await doSetor(soEditor, "setor-padaria");
    expect(v.status).toBe(200);
    expect(v.corpo.data.podeEditar).toBe(true);
    const g = await gravar(soEditor, "setor-padaria", [7]);
    expect(g.status).toBe(200);
    expect(g.corpo.data.etapas).toEqual([7]);
    expect(g.corpo.data.produtos.transformar).toEqual([{ produto: "Pão francês", cozinha: "Padaria" }]);
  });

  it("dois envios ao mesmo tempo: fica um dos dois conjuntos, nunca a mistura", async () => {
    await Promise.all([gravar(admin.cookie, "area-loja", [1, 2]), gravar(admin.cookie, "area-loja", [3])]);
    const final = (await doSetor(admin.cookie, "area-loja")).corpo.data.etapas;
    expect([[1, 2], [3]]).toContainEqual(final);
  });

  it("quem só vê pessoas consulta e não marca; sem acesso não vê", async () => {
    const v = await doSetor(leitor, "setor-copa");
    expect(v.status).toBe(200);
    expect(v.corpo.data.podeEditar).toBe(false);
    expect((await gravar(leitor, "setor-copa", [1])).status).toBe(403);
    expect((await doSetor(semAcesso, "setor-copa")).status).toBe(403);
    expect((await pedir(semAcesso, "GET", BASE)).status).toBe(403);
    expect((await doSetor(admin.cookie, "setor-copa")).corpo.data.etapas).toEqual([7, 10]);
  });

  it("outra empresa não enxerga o lugar nem as etapas", async () => {
    expect((await doSetor(outraEmpresa, "setor-copa")).status).toBe(404);
    expect((await pedir<SetorEtapas.MatrizEtapasResposta>(outraEmpresa, "GET", BASE)).corpo.data.setores).toEqual([]);
  });
});
