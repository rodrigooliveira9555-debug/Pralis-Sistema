import { randomBytes } from "node:crypto";
import type { ColaboradoresResposta, HistoricoPosto } from "@cicluz/shared";
import { diaNegocio } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// DES - Simples Colaborador (DP bloco 04a, migration 0035): cadastro de pessoas no servidor com CPF cifrado, CPF repetido barrado,
// um posto por vez com histórico e o acesso (colaboradores_acesso) acompanhando. Dados fictícios.
process.env["DADOS_PESSOAIS_CHAVE"] = randomBytes(32).toString("base64");

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: string;
let empresaId: string;
let leitor: string;
let semAcesso: string;
let outraEmpresa: string;

const hoje = diaNegocio(new Date());
const somarDias = (dia: string, n: number) => {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
// CPF fictício com os dígitos verificadores certos.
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
const CPF_A = cpfDe("123456781");
const CPF_B = cpfDe("987654321");

const arvore = {
  tree: [
    {
      id: "a1",
      name: "Operação",
      children: [
        {
          id: "s1",
          name: "Padaria",
          postos: [
            { id: "pt-padeiro", cargoId: "ref:0", horarioId: "", contratacao: "clt", pagamento: "mensalista", vagas: 2 },
            { id: "pt-freela", cargoId: "ref:1", horarioId: "", contratacao: "prestador", pagamento: "dia", vagas: 1 }
          ],
          children: []
        }
      ]
    }
  ],
  history: []
};

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  empresaId = a.empresaId;
  admin = (await entrar(app, a.email, a.senha)).cookie;
  const importacao = await app.inject({
    method: "POST",
    url: "/api/documentos/importacao",
    headers: comSessao(admin),
    // Os cargos de referência entram na tabela cargos pela projeção (o nome do cargo do posto vem dela).
    payload: {
      itens: [
        { chave: "cicluz-location-tree-v1", valor: JSON.stringify(arvore) },
        { chave: "cicluz-cargos-referencia-v1", valor: "{}" }
      ]
    }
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

async function configurada(usuarioId: string) {
  await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [usuarioId]);
}
async function darPermissao(empresa: string, usuarioId: string, chave: string) {
  const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, $2) RETURNING id`, [
    empresa,
    `Teste ${usuarioId}`
  ]);
  await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, $2)`, [rows[0]!.id, chave]);
  await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [usuarioId, rows[0]!.id]);
}

type Resposta = ColaboradoresResposta & { id?: string };
const pedir = async (cookie: string, method: "GET" | "POST" | "PUT", url: string, payload?: unknown) => {
  const r = await app.inject({ method, url, headers: comSessao(cookie), ...(payload ? { payload } : {}) });
  return { status: r.statusCode, corpo: r.json<{ data: Resposta; title?: string; code?: string; details?: { id?: string } }>() };
};
const dados = (cpf: string, extra: Record<string, unknown> = {}) => ({
  nome: "Ana Teste Fictícia",
  cpf,
  whatsapp: "(32) 99999-0001",
  email: "ana@exemplo.com",
  nascimento: "1995-04-10",
  turno: "Manhã",
  ...extra
});

describe("cadastro de colaboradores", () => {
  let id = "";

  it("cria candidato com posto; CPF, WhatsApp e e-mail não ficam legíveis no banco", async () => {
    const r = await pedir(admin, "POST", "/api/dp/colaboradores", { ...dados(CPF_A), postoId: "pt-padeiro" });
    expect(r.status).toBe(201);
    id = r.corpo.data.id!;
    const c = r.corpo.data.colaboradores.find((x) => x.id === id)!;
    expect(c).toMatchObject({ nome: "Ana Teste Fictícia", situacao: "candidato", turno: "Manhã", cpf: CPF_A });
    expect(c.contato).toMatchObject({ whatsapp: "32999990001", email: "ana@exemplo.com", nascimento: "1995-04-10" });
    expect(c.posto).toMatchObject({ postoId: "pt-padeiro", inicio: hoje, localNome: "Padaria" });
    expect(c.posto?.posto).toMatchObject({ contratacao: "clt", pagamento: "mensalista" });
    const { rows } = await pool.query(`SELECT * FROM colaboradores WHERE id = $1`, [id]);
    const cru = JSON.stringify(rows[0]);
    expect(cru).not.toContain(CPF_A);
    expect(cru).not.toContain("32999990001");
    expect(cru).not.toContain("ana@exemplo.com");
    const acesso = await pool.query(`SELECT cargo_id, area_ids, ativo FROM colaboradores_acesso WHERE id = $1`, [id]);
    expect(acesso.rows[0]).toEqual({ cargo_id: "ref:0", area_ids: ["s1"], ativo: false });
  });

  it("recusa o mesmo CPF digitado de outro jeito e diz quem já tem", async () => {
    const formatado = `${CPF_A.slice(0, 3)}.${CPF_A.slice(3, 6)}.${CPF_A.slice(6, 9)}-${CPF_A.slice(9)}`;
    const r = await pedir(admin, "POST", "/api/dp/colaboradores", dados(formatado, { postoId: null }));
    expect(r.status).toBe(409);
    expect(r.corpo.code).toBe("COLABORADOR_CPF_REPETIDO");
    expect(r.corpo.title).toContain("Ana Teste Fictícia");
  });

  it("recusa CPF inválido", async () => {
    const r = await pedir(admin, "POST", "/api/dp/colaboradores", dados("111.111.111-11", { postoId: null }));
    expect(r.status).toBe(400);
  });

  it("quem só vê pessoas não recebe o CPF inteiro; quem não vê pessoas recebe só nome, situação e posto", async () => {
    const l = (await pedir(leitor, "GET", "/api/dp/colaboradores")).corpo.data;
    expect(l.podeEditar).toBe(false);
    const visto = l.colaboradores.find((x) => x.id === id)!;
    expect(visto.cpf).toBeNull();
    expect(visto.contato?.cpfMascarado).toMatch(/^•••\.\d{3}\.\d{3}-••$/);
    const s = (await pedir(semAcesso, "GET", "/api/dp/colaboradores")).corpo.data;
    const resumo = s.colaboradores.find((x) => x.id === id)!;
    expect(resumo.contato).toBeNull();
    expect(resumo.cpf).toBeNull();
    expect(resumo.posto?.postoId).toBe("pt-padeiro");
    expect((await pedir(leitor, "POST", "/api/dp/colaboradores", dados(CPF_B, { postoId: null }))).status).toBe(403);
  });

  it("outra empresa não vê nem mexe", async () => {
    const o = (await pedir(outraEmpresa, "GET", "/api/dp/colaboradores")).corpo.data;
    expect(o.colaboradores.some((x) => x.id === id)).toBe(false);
    expect((await pedir(outraEmpresa, "PUT", `/api/dp/colaboradores/${id}`, { ...dados(CPF_A), versao: 1 })).status).toBe(404);
  });

  it("edita com a versão lida e recusa versão velha", async () => {
    const r = await pedir(admin, "PUT", `/api/dp/colaboradores/${id}`, { ...dados(CPF_A, { nome: "Ana Fictícia Souza", turno: "Tarde" }), versao: 1 });
    expect(r.status).toBe(200);
    expect(r.corpo.data.colaboradores.find((x) => x.id === id)).toMatchObject({ nome: "Ana Fictícia Souza", turno: "Tarde", versao: 2 });
    const velha = await pedir(admin, "PUT", `/api/dp/colaboradores/${id}`, { ...dados(CPF_A), versao: 1 });
    expect(velha.status).toBe(409);
    const acesso = await pool.query(`SELECT nome FROM colaboradores_acesso WHERE id = $1`, [id]);
    expect(acesso.rows[0].nome).toBe("Ana Fictícia Souza");
  });

  it("troca de posto encerra o anterior no dia antes; posto inexistente e data futura são recusados", async () => {
    const futuro = await pedir(admin, "POST", `/api/dp/colaboradores/${id}/posto`, { postoId: "pt-freela", inicio: somarDias(hoje, 1), versao: 2 });
    expect(futuro.status).toBe(400);
    const sumiu = await pedir(admin, "POST", `/api/dp/colaboradores/${id}/posto`, { postoId: "pt-nao-existe", inicio: hoje, versao: 2 });
    expect(sumiu.status).toBe(400);
    // No mesmo dia em que começou: corrige o vínculo aberto (não cria posto de um dia).
    const mesmoDia = await pedir(admin, "POST", `/api/dp/colaboradores/${id}/posto`, { postoId: "pt-freela", inicio: hoje, versao: 2 });
    expect(mesmoDia.status).toBe(200);
    const hist = await app.inject({ method: "GET", url: `/api/dp/colaboradores/${id}/postos`, headers: comSessao(admin) });
    const linhas = hist.json<{ data: HistoricoPosto[] }>().data;
    expect(linhas).toEqual([{ postoId: "pt-freela", inicio: hoje, fim: null, localNome: "Padaria", cargoNome: expect.any(String) }]);
    const acesso = await pool.query(`SELECT cargo_id FROM colaboradores_acesso WHERE id = $1`, [id]);
    expect(acesso.rows[0].cargo_id).toBe("ref:1");
  });

  it("um posto aberto por pessoa: o banco recusa o segundo", async () => {
    await expect(
      pool.query(`INSERT INTO colaborador_postos (empresa_id, colaborador_id, posto_id, inicio, criado_por) VALUES ($1, $2, 'pt-padeiro', $3, 'teste')`, [
        empresaId,
        id,
        hoje
      ])
    ).rejects.toThrow();
  });

  it("situação: candidato → ativo → inativo → ativo; cancelado só de candidato e libera a vaga", async () => {
    // Desde o bloco 05a, ativar exige as etapas da admissão (regras em dp-admissao.test.ts); aqui elas entram direto no banco.
    const semEtapas = await pedir(admin, "POST", `/api/dp/colaboradores/${id}/situacao`, { situacao: "ativo", versao: 3 });
    expect(semEtapas.corpo.code).toBe("COLABORADOR_ADMISSAO_INCOMPLETA");
    await pool.query(
      `INSERT INTO colaborador_exames (empresa_id, id, colaborador_id, tipo, agenda, resultado, dados_cifrados, criado_por) VALUES ($1, $2, $3, 'admissional', 'realizado', 'apto', 'x', 'teste')`,
      [empresaId, `ex-${id}`, id]
    );
    await pool.query(
      `INSERT INTO colaborador_periodo_teste (empresa_id, colaborador_id, inicio, fim, decisao, decidido_por, decidido_em, criado_por) VALUES ($1, $2, $3, $3, 'aprovado', 'teste', now(), 'teste')`,
      [empresaId, id, hoje]
    );
    await pool.query(`INSERT INTO colaborador_completo (empresa_id, colaborador_id, dados_cifrados, concluido_por) VALUES ($1, $2, 'x', 'teste')`, [empresaId, id]);
    const ativar = await pedir(admin, "POST", `/api/dp/colaboradores/${id}/situacao`, { situacao: "ativo", versao: 3 });
    expect(ativar.status).toBe(200);
    expect((await pool.query(`SELECT ativo FROM colaboradores_acesso WHERE id = $1`, [id])).rows[0].ativo).toBe(true);
    expect((await pedir(admin, "POST", `/api/dp/colaboradores/${id}/situacao`, { situacao: "cancelado", versao: 4 })).status).toBe(400);
    expect((await pedir(admin, "POST", `/api/dp/colaboradores/${id}/situacao`, { situacao: "inativo", versao: 4 })).status).toBe(200);
    // Depois de candidato, o CPF não muda mais.
    const cpf = await pedir(admin, "PUT", `/api/dp/colaboradores/${id}`, { ...dados(CPF_B), versao: 5 });
    expect(cpf.corpo.code).toBe("COLABORADOR_CPF_TRAVADO");

    const b = await pedir(admin, "POST", "/api/dp/colaboradores", { ...dados(CPF_B, { nome: "Bruno Teste" }), postoId: "pt-padeiro" });
    const idB = b.corpo.data.id!;
    const cancelar = await pedir(admin, "POST", `/api/dp/colaboradores/${idB}/situacao`, { situacao: "cancelado", versao: 1 });
    expect(cancelar.status).toBe(200);
    const vB = cancelar.corpo.data.colaboradores.find((x) => x.id === idB)!;
    expect(vB).toMatchObject({ situacao: "cancelado", posto: null });
    expect((await pedir(admin, "POST", `/api/dp/colaboradores/${idB}/posto`, { postoId: "pt-padeiro", inicio: hoje, versao: 2 })).status).toBe(400);
  });

  it("registra quem mudou, sem CPF aberto na auditoria", async () => {
    const { rows } = await pool.query(`SELECT acao, antes, depois FROM auditoria WHERE entidade = 'colaboradores' AND entidade_id = $1`, [id]);
    expect(rows.length).toBeGreaterThanOrEqual(4);
    expect(JSON.stringify(rows)).not.toContain(CPF_A);
  });
});
