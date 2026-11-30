import { and, eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

let app: FastifyInstance;

beforeAll(async () => {
  app = await criarApp();
});

afterAll(async () => {
  await app.close();
  const { pool } = await import("../../api/src/banco/conexao.ts");
  await pool.end();
});

const HIERARQUIA = "cicluz-financial-hierarchy-v1";
const MARCA = "cicluz-financial-import-complete-v3-ret";

async function contaLogada(papel: "administrador" | "usuario", empresaNome?: string) {
  const conta = await criarConta(papel, empresaNome);
  const { cookie } = await entrar(app, conta.email, conta.senha);
  return { ...conta, cookie };
}

function importar(cookie: string, itens: Array<{ chave: string; valor: string }>) {
  return app.inject({ method: "POST", url: "/api/documentos/importacao", headers: comSessao(cookie), payload: { itens } });
}

function gravar(cookie: string, itens: Array<{ chave: string; valor: string | null; versaoBase: number }>) {
  return app.inject({ method: "PUT", url: "/api/documentos", headers: comSessao(cookie), payload: { itens } });
}

async function listar(cookie: string) {
  const resposta = await app.inject({ method: "GET", url: "/api/documentos", headers: comSessao(cookie) });
  return resposta.json().data.documentos as Array<{ chave: string; valor: string; versao: number }>;
}

async function historico(empresaId: string, chave: string) {
  const { banco } = await import("../../api/src/banco/conexao.ts");
  const { documentosHistorico } = await import("@cicluz/db/schema");
  return banco
    .select()
    .from(documentosHistorico)
    .where(and(eq(documentosHistorico.empresaId, empresaId), eq(documentosHistorico.chave, chave)));
}

describe("importação inicial", () => {
  it("antes dela nenhum aparelho grava: o seed de um navegador qualquer não vira a versão 1", async () => {
    const admin = await contaLogada("administrador");
    const resposta = await gravar(admin.cookie, [{ chave: HIERARQUIA, valor: '{"seed":true}', versaoBase: 0 }]);
    expect(resposta.statusCode).toBe(409);
    expect(resposta.json().code).toBe("IMPORT_PENDING");
    expect(await listar(admin.cookie)).toHaveLength(0);
  });

  it("só o administrador importa", async () => {
    const usuario = await contaLogada("usuario");
    const resposta = await importar(usuario.cookie, [{ chave: HIERARQUIA, valor: "{}" }]);
    expect(resposta.statusCode).toBe(403);
    expect(resposta.json().code).toBe("ADMIN_ONLY");
  });

  it("o administrador importa uma vez; a segunda é recusada", async () => {
    const admin = await contaLogada("administrador");
    const primeira = await importar(admin.cookie, [
      { chave: HIERARQUIA, valor: '{"vnd":[1]}' },
      { chave: MARCA, valor: "1" }
    ]);
    expect(primeira.statusCode).toBe(201);
    expect(await listar(admin.cookie)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ chave: HIERARQUIA, valor: '{"vnd":[1]}', versao: 1 }),
        expect.objectContaining({ chave: MARCA, valor: "1", versao: 1 })
      ])
    );

    const segunda = await importar(admin.cookie, [{ chave: HIERARQUIA, valor: "{}" }]);
    expect(segunda.statusCode).toBe(409);
    expect(segunda.json().code).toBe("IMPORT_ALREADY_DONE");
  });

  it("chave fora da lista é recusada", async () => {
    const admin = await contaLogada("administrador");
    const resposta = await importar(admin.cookie, [{ chave: "cicluz-tema", valor: "sombra" }]);
    expect(resposta.statusCode).toBe(400);
    const cadastro = await importar(admin.cookie, [{ chave: "cicluz-cadastro-completo-v1", valor: "{}" }]);
    expect(cadastro.statusCode).toBe(400);
  });
});

describe("gravação em lote", () => {
  async function empresaImportada() {
    const admin = await contaLogada("administrador");
    await importar(admin.cookie, [
      { chave: HIERARQUIA, valor: '{"v":1}' },
      { chave: MARCA, valor: "1" }
    ]);
    return admin;
  }

  it("grava a partir da versão atual e sobe a versão", async () => {
    const admin = await empresaImportada();
    const resposta = await gravar(admin.cookie, [{ chave: HIERARQUIA, valor: '{"v":2}', versaoBase: 1 }]);
    expect(resposta.statusCode).toBe(200);
    expect(resposta.json().data.documentos).toEqual([{ chave: HIERARQUIA, versao: 2 }]);
    const tipos = (await historico(admin.empresaId, HIERARQUIA)).map((linha) => linha.tipo);
    expect(tipos).toEqual(["gravada", "gravada"]);
  });

  it("versão velha: recusa o lote inteiro, não muda nada e guarda o que chegou no histórico", async () => {
    const admin = await empresaImportada();
    await gravar(admin.cookie, [{ chave: HIERARQUIA, valor: '{"v":2}', versaoBase: 1 }]);

    // Aba velha: ainda acha que está na versão 1, e grava junto uma marca que estaria livre.
    const resposta = await gravar(admin.cookie, [
      { chave: HIERARQUIA, valor: '{"aba-velha":true}', versaoBase: 1 },
      { chave: MARCA, valor: "2", versaoBase: 1 }
    ]);
    expect(resposta.statusCode).toBe(409);
    expect(resposta.json().code).toBe("DOCUMENT_VERSION_CONFLICT");
    expect(resposta.json().details.conflitos).toEqual([{ chave: HIERARQUIA, versaoAtual: 2 }]);

    const docs = await listar(admin.cookie);
    expect(docs.find((d) => d.chave === HIERARQUIA)).toMatchObject({ valor: '{"v":2}', versao: 2 });
    expect(docs.find((d) => d.chave === MARCA)).toMatchObject({ valor: "1", versao: 1 });

    const conflitos = (await historico(admin.empresaId, HIERARQUIA)).filter((linha) => linha.tipo === "conflito");
    expect(conflitos.map((linha) => linha.valor)).toEqual(['{"aba-velha":true}']);
  });

  it("repetir um envio que já chegou não vira conflito", async () => {
    const admin = await empresaImportada();
    await gravar(admin.cookie, [{ chave: HIERARQUIA, valor: '{"v":2}', versaoBase: 1 }]);
    const repetido = await gravar(admin.cookie, [{ chave: HIERARQUIA, valor: '{"v":2}', versaoBase: 1 }]);
    expect(repetido.statusCode).toBe(200);
    expect(repetido.json().data.documentos).toEqual([{ chave: HIERARQUIA, versao: 2 }]);
  });

  it("chave nova entra com versão base 0 e remoção guarda o conteúdo antigo", async () => {
    const admin = await empresaImportada();
    const nova = await gravar(admin.cookie, [{ chave: "cicluz-cargos-v1", valor: "[]", versaoBase: 0 }]);
    expect(nova.json().data.documentos).toEqual([{ chave: "cicluz-cargos-v1", versao: 1 }]);

    const removida = await gravar(admin.cookie, [{ chave: "cicluz-cargos-v1", valor: null, versaoBase: 1 }]);
    expect(removida.statusCode).toBe(200);
    expect((await listar(admin.cookie)).some((d) => d.chave === "cicluz-cargos-v1")).toBe(false);
    const tipos = (await historico(admin.empresaId, "cicluz-cargos-v1")).map((linha) => linha.tipo);
    expect(tipos).toContain("removida");
  });

  it("dois aparelhos criando a mesma chave ao mesmo tempo: um grava, o outro recebe 409", async () => {
    const admin = await empresaImportada();
    const [a, b] = await Promise.all([
      gravar(admin.cookie, [{ chave: "cicluz-job-profiles-v1", valor: '{"a":1}', versaoBase: 0 }]),
      gravar(admin.cookie, [{ chave: "cicluz-job-profiles-v1", valor: '{"b":1}', versaoBase: 0 }])
    ]);
    expect([a.statusCode, b.statusCode].sort()).toEqual([200, 409]);
  });

  it("documento de 1,5 MB passa; acima de 4 MB é recusado", async () => {
    const admin = await empresaImportada();
    const grande = JSON.stringify({ texto: "ç".repeat(750_000) });
    const ok = await gravar(admin.cookie, [{ chave: "cicluz-location-tree-v1", valor: grande, versaoBase: 0 }]);
    expect(ok.statusCode).toBe(200);

    const enorme = "x".repeat(4 * 1024 * 1024 + 1);
    const recusado = await gravar(admin.cookie, [{ chave: "cicluz-organogram-positions-v1", valor: enorme, versaoBase: 0 }]);
    expect(recusado.statusCode).toBe(400);
  });

  it("outra empresa não enxerga nem grava os documentos desta", async () => {
    const admin = await empresaImportada();
    const outra = await contaLogada("administrador");
    await importar(outra.cookie, []);
    expect(await listar(outra.cookie)).toHaveLength(0);

    // Mesmo sabendo a chave e a versão, a gravação cai na empresa da sessão, nunca na outra.
    await gravar(outra.cookie, [{ chave: HIERARQUIA, valor: '{"invasao":true}', versaoBase: 0 }]);
    const daPrimeira = await listar(admin.cookie);
    expect(daPrimeira.find((d) => d.chave === HIERARQUIA)).toMatchObject({ valor: '{"v":1}' });
  });

  it("usuário da mesma empresa grava, e as versões aparecem na rota leve", async () => {
    const admin = await empresaImportada();
    const colega = await contaLogada("usuario", admin.empresaNome);
    const resposta = await gravar(colega.cookie, [{ chave: HIERARQUIA, valor: '{"v":"colega"}', versaoBase: 1 }]);
    expect(resposta.statusCode).toBe(200);
    const versoes = await app.inject({ method: "GET", url: "/api/documentos/versoes", headers: comSessao(admin.cookie) });
    expect(versoes.json().data.versoes).toEqual(expect.arrayContaining([{ chave: HIERARQUIA, versao: 2 }]));
  });

  it("cópia do aparelho vai só para o histórico", async () => {
    const admin = await empresaImportada();
    const resposta = await app.inject({
      method: "POST",
      url: "/api/documentos/copias",
      headers: comSessao(admin.cookie),
      payload: { itens: [{ chave: HIERARQUIA, valor: '{"do-ipad":true}' }] }
    });
    expect(resposta.statusCode).toBe(201);
    const docs = await listar(admin.cookie);
    expect(docs.find((d) => d.chave === HIERARQUIA)).toMatchObject({ valor: '{"v":1}' });
    const tipos = (await historico(admin.empresaId, HIERARQUIA)).map((linha) => linha.tipo);
    expect(tipos).toContain("substituida_pelo_servidor");

    // Igual à versão atual não é cópia: não entra no histórico.
    const igual = await app.inject({
      method: "POST",
      url: "/api/documentos/copias",
      headers: comSessao(admin.cookie),
      payload: { itens: [{ chave: HIERARQUIA, valor: '{"v":1}' }] }
    });
    expect(igual.json().data.guardadas).toBe(0);
  });
});

// B1/B2 (30/11/2026, Q14 do plano de 26/11): salário e compras só para quem tem a permissão; conta de
// posto só lê.
describe("permissão por documento", () => {
  const SALARIOS = "cicluz-salarios-vigencias-v1";
  const COMPRAS = "cicluz-compras-v1";

  async function empresaComDados() {
    const admin = await contaLogada("administrador");
    await importar(admin.cookie, [
      { chave: HIERARQUIA, valor: '{"v":1}' },
      { chave: SALARIOS, valor: '{"salario":1}' },
      { chave: COMPRAS, valor: '{"fornecedor":"cpf"}' }
    ]);
    return admin;
  }

  // Conta configurada pelo administrador (não é a conta "de antes", que tem o acesso antigo).
  async function contaComCargo(admin: Awaited<ReturnType<typeof empresaComDados>>, permissoes: string[], posto?: { pdv: number; turno: string }) {
    const cargo = await app.inject({
      method: "POST",
      url: "/api/cargos-acesso",
      headers: comSessao(admin.cookie),
      payload: { nome: `Cargo ${Math.random().toString(36).slice(2, 8)}`, permissoes }
    });
    const email = `${Math.random().toString(36).slice(2)}@teste.local`;
    const senha = "senha-inicial-123";
    const criado = await app.inject({
      method: "POST",
      url: "/api/usuarios",
      headers: comSessao(admin.cookie),
      payload: { nome: "Pessoa", email, papel: "usuario", senha, cargos: [cargo.json().data.id], ...(posto ? { posto } : {}) }
    });
    expect(criado.statusCode).toBe(201);
    const { cookie } = await entrar(app, email, senha);
    return cookie;
  }

  it("sem permissão de salário: não recebe, não grava e a consulta responde 403", async () => {
    const admin = await empresaComDados();
    const cookie = await contaComCargo(admin, ["lancamentos_visualizar", "lancamentos_criar"]);

    const docs = await listar(cookie);
    expect(docs.map((d) => d.chave)).not.toContain(SALARIOS);
    expect(docs.map((d) => d.chave)).not.toContain(COMPRAS);
    const versoes = await app.inject({ method: "GET", url: "/api/documentos/versoes", headers: comSessao(cookie) });
    expect(versoes.json().data.versoes.map((v: { chave: string }) => v.chave)).not.toContain(SALARIOS);

    // Lote com uma chave proibida: recusado inteiro, a outra chave também não grava, nada no histórico.
    const lote = await gravar(cookie, [
      { chave: HIERARQUIA, valor: '{"v":2}', versaoBase: 1 },
      { chave: SALARIOS, valor: null, versaoBase: 1 }
    ]);
    expect(lote.statusCode).toBe(403);
    expect(lote.json().code).toBe("DOCUMENT_FORBIDDEN");
    expect(lote.json().details).toEqual({ chaves: [SALARIOS] });
    const doAdmin = await listar(admin.cookie);
    expect(doAdmin.find((d) => d.chave === SALARIOS)).toMatchObject({ valor: '{"salario":1}', versao: 1 });
    expect(doAdmin.find((d) => d.chave === HIERARQUIA)).toMatchObject({ valor: '{"v":1}' });
    expect((await historico(admin.empresaId, SALARIOS)).map((l) => l.tipo)).toEqual(["gravada"]);

    const consulta = await app.inject({ method: "GET", url: "/api/salarios/vigentes", headers: comSessao(cookie) });
    expect(consulta.statusCode).toBe(403);

    const sessao = (await app.inject({ method: "GET", url: "/api/sessao", headers: comSessao(cookie) })).json().data;
    expect(sessao.chavesSincronizadas).not.toContain(SALARIOS);
    expect(sessao.chavesBloqueadas).toEqual(expect.arrayContaining([SALARIOS, COMPRAS]));
  });

  it("com cargos_salarios_editar: lê e grava salário", async () => {
    const admin = await empresaComDados();
    const cookie = await contaComCargo(admin, ["cargos_salarios_editar"]);
    expect((await listar(cookie)).map((d) => d.chave)).toContain(SALARIOS);
    const gravado = await gravar(cookie, [{ chave: SALARIOS, valor: '{"salario":2}', versaoBase: 1 }]);
    expect(gravado.statusCode).toBe(200);
    const consulta = await app.inject({ method: "GET", url: "/api/salarios/vigentes", headers: comSessao(cookie) });
    expect(consulta.statusCode).toBe(200);
  });

  it("só ver compras: lê e não grava", async () => {
    const admin = await empresaComDados();
    const cookie = await contaComCargo(admin, ["compras_visualizar"]);
    expect((await listar(cookie)).map((d) => d.chave)).toContain(COMPRAS);
    const gravado = await gravar(cookie, [{ chave: COMPRAS, valor: "{}", versaoBase: 1 }]);
    expect(gravado.statusCode).toBe(403);
    const sessao = (await app.inject({ method: "GET", url: "/api/sessao", headers: comSessao(cookie) })).json().data;
    expect(sessao.chavesSomenteLeitura).toContain(COMPRAS);
  });

  it("conta de posto lê a hierarquia e não grava nenhum documento", async () => {
    const admin = await empresaComDados();
    const cookie = await contaComCargo(admin, ["caixa_operar", "lancamentos_criar"], { pdv: 2, turno: "tarde" });
    expect((await listar(cookie)).map((d) => d.chave)).toContain(HIERARQUIA);
    const gravado = await gravar(cookie, [{ chave: HIERARQUIA, valor: '{"posto":true}', versaoBase: 1 }]);
    expect(gravado.statusCode).toBe(403);
    expect(gravado.json().code).toBe("DOCUMENT_FORBIDDEN");
  });

  it("cópia do aparelho com chave proibida: ignorada sem travar a entrada", async () => {
    const admin = await empresaComDados();
    const cookie = await contaComCargo(admin, ["lancamentos_visualizar"]);
    const resposta = await app.inject({
      method: "POST",
      url: "/api/documentos/copias",
      headers: comSessao(cookie),
      payload: { itens: [{ chave: SALARIOS, valor: '{"copia":true}' }, { chave: HIERARQUIA, valor: '{"copia":true}' }] }
    });
    expect(resposta.statusCode).toBe(201);
    expect(resposta.json().data.guardadas).toBe(1);
    expect((await historico(admin.empresaId, SALARIOS)).map((l) => l.tipo)).toEqual(["gravada"]);
  });
});

// B4 (26/11/2026): o teto por pessoa não pode ser driblado com um cookie inventado na frente do
// cookie de verdade (antes a regex pegava "x_session_token=..." e cada pedido ganhava balde novo).
describe("teto de cópias por pessoa", () => {
  it("cookie 'x_session_token=' diferente a cada pedido não dá balde novo: o 11º é barrado", async () => {
    const admin = await contaLogada("administrador");
    const copiar = (i: number) =>
      app.inject({
        method: "POST",
        url: "/api/documentos/copias",
        headers: comSessao(`x_session_token=lixo-${i}; ${admin.cookie}`),
        payload: { itens: [] }
      });
    for (let i = 0; i < 10; i += 1) expect((await copiar(i)).statusCode).not.toBe(429);
    expect((await copiar(10)).statusCode).toBe(429);
  });
});
