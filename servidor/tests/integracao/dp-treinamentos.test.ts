import { Treinamentos } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Capacitação (DP bloco 15.1, migration 0061): cadastro de treinamentos (vídeo + quiz) e quem fez, com a nota corrigida no
// servidor. Dados fictícios.

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: { cookie: string; empresaId: string };
let leitor: string;
let soEditor: string;
let semAcesso: string;
let outraEmpresa: { cookie: string; empresaId: string };

type Resp = Treinamentos.TreinamentosResposta & { id: string };
const BASE = "/api/dp/treinamentos";

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  admin = { cookie: (await entrar(app, a.email, a.senha)).cookie, empresaId: a.empresaId };
  const conta = async (permissao: string | null) => {
    const c = await criarConta("usuario", a.empresaNome);
    await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [c.usuarioId]);
    if (permissao) {
      const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, $2) RETURNING id`, [
        a.empresaId,
        `Teste ${c.usuarioId}`
      ]);
      await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, $2)`, [rows[0]!.id, permissao]);
      await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [c.usuarioId, rows[0]!.id]);
    }
    return (await entrar(app, c.email, c.senha)).cookie;
  };
  leitor = await conta("pessoas_visualizar");
  soEditor = await conta("pessoas_editar");
  semAcesso = await conta(null);
  const o = await criarConta("administrador");
  outraEmpresa = { cookie: (await entrar(app, o.email, o.senha)).cookie, empresaId: o.empresaId };
  const pessoa = (empresa: string, id: string, nome: string, situacao = "ativo") =>
    pool.query(
      `INSERT INTO colaboradores (empresa_id, id, situacao, nome, cpf_cifrado, cpf_hash) VALUES ($1,$2,$3,$4,'cifra-ficticia',$2)`,
      [empresa, id, situacao, nome]
    );
  await pessoa(a.empresaId, "col-ana", "Ana Teste");
  await pessoa(a.empresaId, "col-bia", "Bia Teste");
  await pessoa(a.empresaId, "col-cancelada", "Cancelada Teste", "cancelado");
  await pessoa(a.empresaId, "col-inativa", "Inativa Teste", "inativo");
  await pessoa(o.empresaId, "col-outra", "Outra Empresa");
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

const pedir = async (cookie: string, method: "GET" | "POST" | "PUT", url: string, payload?: object) => {
  const r = await app.inject({ method, url, headers: comSessao(cookie), ...(payload ? { payload } : {}) });
  return { status: r.statusCode, corpo: r.json<{ data: Resp; code?: string; title?: string }>() };
};

const quiz = [
  { id: "p1", enunciado: "Lavar as mãos antes de manipular alimentos?", alternativas: ["Sim", "Não"], correta: 0 },
  { id: "p2", enunciado: "Quem abre o caixa?", alternativas: ["Qualquer um", "O operador do turno", "O cliente"], correta: 1 },
  { id: "p3", enunciado: "Uniforme completo é obrigatório?", alternativas: ["Sim", "Não"], correta: 0 }
];
const treinamento = (extra: object = {}) => ({
  titulo: "Integração da loja",
  descricao: "Regras e funcionamento",
  videoUrl: "https://www.youtube.com/watch?v=ficticio",
  cargos: ["ref:1"],
  perguntas: quiz,
  ativo: true,
  versao: null,
  ...extra
});
const respostas = (escolhidas: number[]) => escolhidas.map((escolhida, i) => ({ perguntaId: `p${i + 1}`, escolhida }));

let tId = "";

describe("capacitação (0061)", () => {
  it("cadastra o treinamento com vídeo e quiz e registra na auditoria", async () => {
    const r = await pedir(admin.cookie, "POST", BASE, treinamento());
    expect(r.status).toBe(201);
    tId = r.corpo.data.id;
    const t = r.corpo.data.treinamentos.find((x) => x.id === tId)!;
    expect(t).toMatchObject({ titulo: "Integração da loja", cargos: ["ref:1"], versao: 1, ativo: true, pessoas: 0 });
    expect(t.perguntas).toHaveLength(3);
    const { rows } = await pool.query(`SELECT acao FROM auditoria WHERE empresa_id = $1 AND entidade = 'dp_treinamentos' AND entidade_id = $2`, [
      admin.empresaId,
      tId
    ]);
    expect(rows.map((l) => l.acao)).toEqual(["criou"]);
  });

  it("recusa link sem https, quiz vazio e título repetido entre os ativos", async () => {
    const sem = await pedir(admin.cookie, "POST", BASE, treinamento({ titulo: "Outro", videoUrl: "http://x.com/v", perguntas: [] }));
    expect(sem.status).toBe(400);
    expect(sem.corpo.code).toBe("TREINAMENTO_INVALIDO");
    // "HTTPS://" maiúsculo: o CHECK do banco é minúsculo; a API responde 400, não 500.
    const caixa = await pedir(admin.cookie, "POST", BASE, treinamento({ titulo: "Outro", videoUrl: "HTTPS://x.com/v" }));
    expect(caixa.status).toBe(400);
    expect(caixa.corpo.code).toBe("TREINAMENTO_INVALIDO");
    const rep = await pedir(admin.cookie, "POST", BASE, treinamento({ titulo: " integração da LOJA " }));
    expect(rep.status).toBe(409);
    expect(rep.corpo.code).toBe("TREINAMENTO_REPETIDO");
    await expect(
      pool.query(
        `INSERT INTO dp_treinamentos (empresa_id, id, titulo, video_url, criado_por, atualizado_por) SELECT $1, 'x', 'Banco', 'ftp://x', id, id FROM "user" LIMIT 1`,
        [admin.empresaId]
      )
    ).rejects.toThrow(/dp_treinamentos_video_check/);
  });

  it("lança quem fez: o servidor corrige e grava acertos e nota; a pasta mostra", async () => {
    const r = await pedir(admin.cookie, "POST", `${BASE}/registros`, {
      colaboradorId: "col-ana",
      treinamentoId: tId,
      versao: 1,
      data: "2026-12-01",
      respostas: respostas([0, 0, 0])
    });
    expect(r.status).toBe(201);
    const reg = r.corpo.data.registros.find((x) => x.id === r.corpo.data.id)!;
    expect(reg).toMatchObject({ colaboradorNome: "Ana Teste", treinamentoTitulo: "Integração da loja", acertos: 2, total: 3, nota: 67 });
    expect(reg.itens.map((i) => [i.correta, i.escolhida])).toEqual([[0, 0], [1, 0], [0, 0]]);
    expect(r.corpo.data.treinamentos.find((x) => x.id === tId)!.pessoas).toBe(1);
    const pasta = await pedir(leitor, "GET", "/api/dp/colaboradores/col-ana/treinamentos");
    expect(pasta.status).toBe(200);
    expect((pasta.corpo.data as unknown as Treinamentos.DoColaboradorResposta).registros.map((x) => x.nota)).toEqual([67]);
  });

  it("outra tentativa é outro registro; a nota mandada pela tela é ignorada", async () => {
    const r = await pedir(soEditor, "POST", `${BASE}/registros`, {
      colaboradorId: "col-ana",
      treinamentoId: tId,
      versao: 1,
      data: "2026-12-02",
      respostas: respostas([0, 1, 0]),
      nota: 0
    });
    expect(r.status).toBe(201);
    const pasta = await pedir(admin.cookie, "GET", "/api/dp/colaboradores/col-ana/treinamentos");
    expect((pasta.corpo.data as unknown as Treinamentos.DoColaboradorResposta).registros.map((x) => [x.data, x.nota])).toEqual([
      ["2026-12-02", 100],
      ["2026-12-01", 67]
    ]);
  });

  it("recusa resposta faltando, data futura, pessoa cancelada ou de outra empresa", async () => {
    const lancar = (extra: object) =>
      pedir(admin.cookie, "POST", `${BASE}/registros`, {
        colaboradorId: "col-bia",
        treinamentoId: tId,
        versao: 1,
        data: "2026-12-01",
        respostas: respostas([0, 1, 0]),
        ...extra
      });
    expect((await lancar({ respostas: respostas([0]) })).corpo.code).toBe("TREINAMENTO_INVALIDO");
    expect((await lancar({ data: "2999-01-01" })).corpo.code).toBe("TREINAMENTO_INVALIDO");
    // Dia que não existe: 400, não 500 do banco.
    expect((await lancar({ data: "2026-02-30" })).corpo.code).toBe("TREINAMENTO_INVALIDO");
    expect((await lancar({ colaboradorId: "col-cancelada" })).status).toBe(404);
    expect((await lancar({ colaboradorId: "col-inativa" })).status).toBe(404);
    expect((await lancar({ colaboradorId: "col-outra" })).status).toBe(404);
  });

  it("quiz mudou enquanto a pessoa respondia: 409; editar com versão velha também", async () => {
    const ed = await pedir(admin.cookie, "PUT", `${BASE}/${tId}`, treinamento({ versao: 1, descricao: "Nova descrição" }));
    expect(ed.status).toBe(200);
    expect(ed.corpo.data.treinamentos.find((x) => x.id === tId)!.versao).toBe(2);
    const velho = await pedir(admin.cookie, "POST", `${BASE}/registros`, {
      colaboradorId: "col-bia",
      treinamentoId: tId,
      versao: 1,
      data: "2026-12-01",
      respostas: respostas([0, 1, 0])
    });
    expect(velho.status).toBe(409);
    expect(velho.corpo.code).toBe("TREINAMENTO_VERSAO");
    expect((await pedir(admin.cookie, "PUT", `${BASE}/${tId}`, treinamento({ versao: 1 }))).corpo.code).toBe("TREINAMENTO_VERSAO");
  });

  it("desativado não aceita lançamento; o histórico continua na pasta", async () => {
    const d = await pedir(admin.cookie, "PUT", `${BASE}/${tId}`, treinamento({ versao: 2, descricao: "Nova descrição", ativo: false }));
    expect(d.status).toBe(200);
    const r = await pedir(admin.cookie, "POST", `${BASE}/registros`, {
      colaboradorId: "col-bia",
      treinamentoId: tId,
      versao: 3,
      data: "2026-12-01",
      respostas: respostas([0, 1, 0])
    });
    expect(r.status).toBe(400);
    const pasta = await pedir(admin.cookie, "GET", "/api/dp/colaboradores/col-ana/treinamentos");
    expect((pasta.corpo.data as unknown as Treinamentos.DoColaboradorResposta).registros).toHaveLength(2);
    const { rows } = await pool.query(
      `SELECT acao FROM auditoria WHERE empresa_id = $1 AND entidade = 'dp_treinamentos' AND entidade_id = $2 ORDER BY id`,
      [admin.empresaId, tId]
    );
    expect(rows.map((l) => l.acao)).toEqual(["criou", "alterou", "desativou"]);
  });

  it("quem só vê consulta e não grava; sem acesso não vê; outra empresa não enxerga", async () => {
    const v = await pedir(leitor, "GET", BASE);
    expect(v.status).toBe(200);
    expect(v.corpo.data.podeEditar).toBe(false);
    // Quem só vê não recebe o gabarito; o resto do quiz vem igual. Quem edita recebe a alternativa certa.
    const doLeitorT = v.corpo.data.treinamentos.find((t: { id: string }) => t.id === tId);
    expect(doLeitorT!.perguntas.map((p: { correta: number }) => p.correta)).toEqual([-1, -1, -1]);
    expect(doLeitorT!.perguntas[1]!.alternativas).toEqual(quiz[1]!.alternativas);
    const doAdmin = (await pedir(admin.cookie, "GET", BASE)).corpo.data.treinamentos.find((t: { id: string }) => t.id === tId);
    expect(doAdmin!.perguntas.map((p: { correta: number }) => p.correta)).toEqual([0, 1, 0]);
    expect((await pedir(leitor, "POST", BASE, treinamento({ titulo: "Do leitor" }))).status).toBe(403);
    expect((await pedir(leitor, "PUT", `${BASE}/${tId}`, treinamento({ versao: 3 }))).status).toBe(403);
    const doLeitor = { colaboradorId: "col-ana", treinamentoId: tId, versao: 3, data: "2026-12-01", respostas: respostas([0, 1, 0]) };
    expect((await pedir(leitor, "POST", `${BASE}/registros`, doLeitor)).status).toBe(403);
    expect((await app.inject({ method: "GET", url: BASE })).statusCode).toBe(401);
    expect((await pedir(semAcesso, "GET", BASE)).status).toBe(403);
    expect((await pedir(semAcesso, "GET", "/api/dp/colaboradores/col-ana/treinamentos")).status).toBe(403);
    const o = await pedir(outraEmpresa.cookie, "GET", BASE);
    expect(o.corpo.data.treinamentos).toEqual([]);
    expect(o.corpo.data.registros).toEqual([]);
    expect((await pedir(outraEmpresa.cookie, "PUT", `${BASE}/${tId}`, treinamento({ versao: 3 }))).status).toBe(404);
    // Lançar com a pessoa da própria empresa e o treinamento da outra: 404, nada gravado.
    const cruzado = await pedir(outraEmpresa.cookie, "POST", `${BASE}/registros`, { ...doLeitor, colaboradorId: "col-outra" });
    expect(cruzado.status).toBe(404);
    expect(cruzado.corpo.code).toBe("TREINAMENTO_NAO_ENCONTRADO");
  });

  it("o resumo (últimas notas) conta todos os lançamentos, além dos que cabem na lista de quem fez", async () => {
    const { rows: [adm] } = await pool.query<{ usuario_id: string }>(
      `SELECT usuario_id FROM perfis_usuarios WHERE empresa_id = $1 AND papel = 'administrador' LIMIT 1`,
      [admin.empresaId]
    );
    const itens = JSON.stringify([{ enunciado: "Fictícia?", alternativas: ["Sim", "Não"], correta: 0, escolhida: 0 }]);
    // Dados de teste: um lançamento antigo da Inativa e, depois, mais lançamentos recentes da Ana do que a lista traz.
    await pool.query(
      `INSERT INTO dp_treinamento_registros (empresa_id, colaborador_id, treinamento_id, treinamento_versao, data, acertos, total, nota, respostas, registrado_por)
       VALUES ($1, 'col-inativa', $2, 1, '2020-01-01', 1, 3, 33, $3::jsonb, $4)`,
      [admin.empresaId, tId, itens, adm!.usuario_id]
    );
    await pool.query(
      `INSERT INTO dp_treinamento_registros (empresa_id, colaborador_id, treinamento_id, treinamento_versao, data, acertos, total, nota, respostas, registrado_por)
       SELECT $1, 'col-ana', $2, 1, '2026-01-02', 3, 3, 100, $3::jsonb, $4 FROM generate_series(1, $5::int)`,
      [admin.empresaId, tId, itens, adm!.usuario_id, Treinamentos.LIMITE_REGISTROS]
    );
    const { rows: [conta] } = await pool.query<{ n: number }>(`SELECT count(*)::int AS n FROM dp_treinamento_registros WHERE empresa_id = $1`, [admin.empresaId]);
    const r = await pedir(leitor, "GET", BASE);
    expect(r.status).toBe(200);
    expect(r.corpo.data.registros).toHaveLength(Treinamentos.LIMITE_REGISTROS);
    expect(r.corpo.data.registros.some((x) => x.colaboradorId === "col-inativa")).toBe(false);
    expect(r.corpo.data.totalRegistros).toBe(conta!.n);
    // A Inativa ficou fora da lista, mas está no resumo, com a última (e única) nota.
    expect(r.corpo.data.ultimas).toContainEqual({ treinamentoId: tId, colaboradorId: "col-inativa", nota: 33, data: "2020-01-01" });
    // Um par por pessoa e treinamento.
    const pares = r.corpo.data.ultimas.map((u) => u.treinamentoId + "|" + u.colaboradorId);
    expect(new Set(pares).size).toBe(pares.length);
    // Outra empresa não vê nada disso.
    const o = await pedir(outraEmpresa.cookie, "GET", BASE);
    expect(o.corpo.data.ultimas).toEqual([]);
    expect(o.corpo.data.totalRegistros).toBe(0);
  });
});
