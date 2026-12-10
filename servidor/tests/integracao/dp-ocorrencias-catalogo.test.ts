import { randomBytes } from "node:crypto";
import { type Ocorrencias as O } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Catálogo DES - Tipos de Ocorrência e escada por reincidência no servidor (DP bloco 08c, migration 0053; SQL aprovado pelo Marco em
// 08/12/2026): ler é de quem vê pessoas; o catálogo, de quem edita pessoas; a escada, de quem edita os Parâmetros do DP; grupos A–E e
// níveis da especificação (o banco recusa o resto); sem apagar (desativa); versão; só a própria empresa; a transferência do aparelho é do
// administrador e não repete; a revisão pedida pela linha do catálogo vale na gravação da ocorrência. Dados fictícios.
process.env["DADOS_PESSOAIS_CHAVE"] = randomBytes(32).toString("base64");

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let empresaId = "";
let admin: string;
let dp: string;
let leitor: string;
let parametros: string;
let outraEmpresa: string;

async function comCargo(empresaNome: string, permissoes: string[]) {
  const c = await criarConta("usuario", empresaNome);
  await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [c.usuarioId]);
  const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, $2) RETURNING id`, [
    empresaId,
    "Cargo " + permissoes.join(" ")
  ]);
  for (const p of permissoes) await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, $2)`, [rows[0]!.id, p]);
  await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [c.usuarioId, rows[0]!.id]);
  return (await entrar(app, c.email, c.senha)).cookie;
}

type Resposta = O.CatalogoResposta & Partial<O.CatalogoImportacaoResposta> & { id?: string };
const pedir = async (cookie: string, method: "GET" | "POST" | "PUT", url: string, payload?: unknown) => {
  const r = await app.inject({ method, url, headers: comSessao(cookie), ...(payload ? { payload } : {}) });
  return { status: r.statusCode, corpo: r.json<{ data: Resposta; code?: string }>() };
};
const codigo = (r: { status: number; corpo: { code?: string } }) => [r.status, r.corpo.code];
const BASE = "/api/dp/ocorrencias-catalogo";
const linha = (extra: Partial<O.CatalogoLinhaEnvio> = {}) => ({
  tipo: "advertencia",
  grupo: "A",
  nivel: "leve",
  categoriaId: "cat-1",
  categoriaNome: "Cumprimento de Horários e Disciplina",
  subcategoriaId: "sub-atraso",
  subcategoriaNome: "Atraso",
  documentoId: null,
  exigeDp: false,
  exigeJuridico: false,
  orientacao: null,
  ativo: true,
  versao: null,
  ...extra
});

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  empresaId = a.empresaId;
  admin = (await entrar(app, a.email, a.senha)).cookie;
  const arvore = {
    tree: [{ id: "a1", name: "Operação", children: [{ id: "s1", name: "Loja", postos: [{ id: "pt-loja", cargoId: "ref:0", horarioId: "", contratacao: "clt", pagamento: "mensalista", vagas: 3 }], children: [] }] }],
    history: []
  };
  const importacao = await app.inject({
    method: "POST",
    url: "/api/documentos/importacao",
    headers: comSessao(admin),
    payload: { itens: [{ chave: "cicluz-location-tree-v1", valor: JSON.stringify(arvore) }, { chave: "cicluz-cargos-referencia-v1", valor: "{}" }] }
  });
  expect(importacao.statusCode).toBe(201);
  dp = await comCargo(a.empresaNome, ["pessoas_visualizar", "pessoas_editar"]);
  leitor = await comCargo(a.empresaNome, ["pessoas_visualizar"]);
  parametros = await comCargo(a.empresaNome, ["pessoas_visualizar", "dp_parametros_editar"]);
  const o = await criarConta("administrador");
  outraEmpresa = (await entrar(app, o.email, o.senha)).cookie;
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

describe("catálogo de ocorrências no servidor", () => {
  it("quem só vê lê (com a escada padrão e os parâmetros vigentes) mas não grava", async () => {
    const r = await pedir(leitor, "GET", BASE);
    expect(r.status).toBe(200);
    expect(r.corpo.data).toMatchObject({ podeEditar: false, podeEditarEscala: false, periodos: { leve: 6, medio: 12, grave: 12 }, imediatidadeDias: 30 });
    expect(r.corpo.data.escala.leve).toMatchObject({ versao: 0, padrao: true });
    expect(r.corpo.data.escala.leve.passos).toHaveLength(5);
    expect((await pedir(leitor, "POST", BASE, linha())).status).toBe(403);
  });

  it("quem edita pessoas cria, corrige com a versão e desativa; não repete linha ativa", async () => {
    const c = await pedir(dp, "POST", BASE, linha({ exigeDp: true }));
    expect(c.status).toBe(201);
    const id = c.corpo.data.id!;
    expect(codigo(await pedir(dp, "POST", BASE, linha()))).toEqual([409, "CATALOGO_REPETIDO"]);
    expect(codigo(await pedir(dp, "PUT", `${BASE}/${id}`, linha({ versao: 9 })))).toEqual([409, "CATALOGO_VERSAO"]);
    const d = await pedir(dp, "PUT", `${BASE}/${id}`, linha({ versao: 1, ativo: false }));
    expect(d.status).toBe(200);
    expect(d.corpo.data.linhas.find((l) => l.id === id)).toMatchObject({ ativo: false, versao: 2 });
    // desativada, outra linha igual pode entrar
    expect((await pedir(dp, "POST", BASE, linha())).status).toBe(201);
    const aud = await pool.query(`SELECT acao, motivo FROM auditoria WHERE entidade = 'ocorrencia_catalogo' AND entidade_id = $1 ORDER BY id`, [id]);
    expect(aud.rows.map((x) => x.acao)).toEqual(["criou", "alterou"]);
    expect(aud.rows[1].motivo).toBe("Cadastro desativado");
  });

  it("grupo E só sem punição; níveis da especificação (a tela e o banco recusam o resto)", async () => {
    expect(codigo(await pedir(dp, "POST", BASE, linha({ grupo: "E", subcategoriaId: "s-e" })))).toEqual([400, "CATALOGO_INVALIDO"]);
    expect(
      (await pedir(dp, "POST", BASE, linha({ tipo: "falta_justificada", grupo: "E", nivel: "registro", subcategoriaId: "s-e" }))).status
    ).toBe(201);
    expect(codigo(await pedir(dp, "POST", BASE, linha({ nivel: "positiva", subcategoriaId: "s-p" })))).toEqual([400, "CATALOGO_INVALIDO"]);
    await expect(
      pool.query(
        `INSERT INTO ocorrencia_catalogo (empresa_id, id, tipo, grupo, nivel, categoria_id, categoria_nome, criado_por, atualizado_por)
         VALUES ($1, 'x-banco', 'suspensao', 'E', 'registro', 'c', 'C', 'x', 'x')`,
        [empresaId]
      )
    ).rejects.toThrow(/ocorrencia_catalogo_grupo_e_check/);
  });

  it("08d (0054): férias, afastamento, retorno, licença, falta legal e reconhecimento só no grupo E", async () => {
    const e = (tipo: O.CatalogoLinhaEnvio["tipo"], nivel: O.CatalogoLinhaEnvio["nivel"]) =>
      linha({ tipo, grupo: "E", nivel, categoriaId: "cat-e", categoriaNome: "Registros", subcategoriaId: `s-${tipo}`, subcategoriaNome: tipo });
    for (const tipo of ["ferias", "afastamento", "retorno_afastamento", "licenca", "falta_legal"] as const) {
      expect((await pedir(dp, "POST", BASE, e(tipo, "registro"))).status).toBe(201);
    }
    expect((await pedir(dp, "POST", BASE, e("reconhecimento", "positiva"))).status).toBe(201);
    expect(codigo(await pedir(dp, "POST", BASE, linha({ tipo: "ferias", nivel: null, subcategoriaId: "s-fa" })))).toEqual([
      400,
      "CATALOGO_INVALIDO"
    ]);
    await expect(
      pool.query(
        `INSERT INTO ocorrencia_catalogo (empresa_id, id, tipo, grupo, nivel, categoria_id, categoria_nome, criado_por, atualizado_por)
         VALUES ($1, 'x-ferias-a', 'ferias', 'A', NULL, 'c', 'C', 'x', 'x')`,
        [empresaId]
      )
    ).rejects.toThrow(/ocorrencia_catalogo_so_grupo_e_check/);
  });

  it("outra empresa não vê nem mexe", async () => {
    const r = await pedir(outraEmpresa, "GET", BASE);
    expect(r.corpo.data.linhas).toEqual([]);
    const minha = (await pedir(dp, "GET", BASE)).corpo.data.linhas[0]!;
    expect(codigo(await pedir(outraEmpresa, "PUT", `${BASE}/${minha.id}`, linha({ versao: minha.versao })))).toEqual([404, "CATALOGO_NAO_ENCONTRADO"]);
  });
});

describe("escada por reincidência", () => {
  const passos = [
    { passo: 1, medida: "advertencia", diasMin: null, diasMax: null },
    { passo: 2, medida: "suspensao", diasMin: 1, diasMax: 3 },
    { passo: 3, medida: "justa_causa", diasMin: null, diasMax: null }
  ];
  it("é de quem edita os Parâmetros do DP; a primeira gravação troca o padrão; versão confere", async () => {
    expect((await pedir(dp, "PUT", `${BASE}/escala/medio`, { versao: 0, passos })).status).toBe(403);
    expect(codigo(await pedir(parametros, "PUT", `${BASE}/escala/registro`, { versao: 0, passos }))).toEqual([400, "CATALOGO_INVALIDO"]);
    const r = await pedir(parametros, "PUT", `${BASE}/escala/medio`, { versao: 0, passos });
    expect(r.status).toBe(200);
    expect(r.corpo.data.escala.medio).toMatchObject({ versao: 1, padrao: false });
    expect(r.corpo.data.escala.medio.passos).toHaveLength(3);
    expect(r.corpo.data.escala.leve.padrao).toBe(true);
    expect(codigo(await pedir(parametros, "PUT", `${BASE}/escala/medio`, { versao: 0, passos }))).toEqual([409, "CATALOGO_VERSAO"]);
    const sem = [{ passo: 1, medida: "suspensao", diasMin: null, diasMax: null }];
    expect(codigo(await pedir(parametros, "PUT", `${BASE}/escala/medio`, { versao: 1, passos: sem }))).toEqual([400, "CATALOGO_INVALIDO"]);
  });
});

describe("transferência do aparelho", () => {
  const doAparelho = (id: string, extra: Record<string, unknown> = {}) => ({ ...linha({ subcategoriaId: "sub-" + id }), id, ...extra });
  it("só o administrador; não repete; o que o banco recusaria fica de fora", async () => {
    const envio = { linhas: [doAparelho("ap-1"), doAparelho("ap-2", { grupo: "E" })] };
    expect((await pedir(dp, "POST", `${BASE}/importacao`, envio)).status).toBe(403);
    const r = await pedir(admin, "POST", `${BASE}/importacao`, envio);
    expect(r.corpo.data).toMatchObject({ recebidos: 1, jaExistiam: 0, recusados: 1 });
    const de = await pedir(admin, "POST", `${BASE}/importacao`, envio);
    expect(de.corpo.data).toMatchObject({ recebidos: 0, jaExistiam: 1, recusados: 1 });
  });
});

describe("a ocorrência usa a revisão pedida pelo catálogo do servidor", () => {
  it("linha que pede o jurídico: a advertência não vai a aprovado sem a análise jurídica, mesmo que a tela não mande", async () => {
    const c = await pedir(dp, "POST", BASE, linha({ subcategoriaId: "sub-jur", exigeJuridico: true }));
    const linhaId = c.corpo.data.id!;
    const col = await app.inject({
      method: "POST",
      url: "/api/dp/colaboradores",
      headers: comSessao(admin),
      payload: { nome: "Bruno Catálogo Fictício", cpf: "52998224725", whatsapp: "(32) 99999-0003", email: "", nascimento: "1990-01-01", turno: "Manhã", postoId: "pt-loja" }
    });
    expect(col.statusCode).toBe(201);
    const pessoa = col.json<{ data: { id: string } }>().data.id;
    await pool.query(`UPDATE colaboradores SET situacao = 'ativo' WHERE id = $1`, [pessoa]);
    const ocorrencia = (extra: Record<string, unknown>) =>
      app.inject({
        method: "POST",
        url: "/api/dp/ocorrencias",
        headers: comSessao(admin),
        payload: {
          colaboradorId: pessoa,
          tipo: "advertencia",
          data: "2026-12-01",
          dias: null,
          situacao: "aprovado",
          comunicado: true,
          motivo: null,
          observacao: null,
          matrizLinhaId: linhaId,
          matrizCategoriaId: "cat-1",
          matrizSubcategoriaId: "sub-jur",
          exigeJuridico: false,
          versao: null,
          ...extra
        }
      });
    const r = await ocorrencia({});
    expect(r.statusCode).toBe(400);
    expect(r.json<{ code: string }>().code).toBe("OCORRENCIA_INVALIDA");
    // Com catálogo no servidor, a medida não escapa da revisão mandando a linha vazia, inventada ou de outro tipo.
    const suspensao = await pedir(dp, "POST", BASE, linha({ tipo: "suspensao", subcategoriaId: "sub-susp" }));
    for (const matrizLinhaId of [null, "linha-inventada", suspensao.corpo.data.id!]) {
      const x = await ocorrencia({ matrizLinhaId });
      expect(x.statusCode).toBe(400);
      expect(x.json<{ code: string; title: string }>().title).toMatch(/categoria e a subcategoria cadastradas/);
    }
  });
});
