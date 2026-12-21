import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Unidades de Medida (migração para React, entrega 11; tabela da 0092). Dados 100% fictícios.
let app: FastifyInstance;
beforeAll(async () => {
  app = await criarApp();
});
afterAll(async () => {
  await app.close();
  const { pool } = await import("../../api/src/banco/conexao.ts");
  await pool.end();
});

type Metodo = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
const chamar = (cookie: string, method: Metodo, url: string, payload?: unknown) =>
  app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
async function empresa(documentos: Record<string, unknown> = {}) {
  const conta = await criarConta("administrador");
  const { cookie } = await entrar(app, conta.email, conta.senha);
  const itens = Object.entries(documentos).map(([chave, v]) => ({ chave, valor: JSON.stringify(v) }));
  if (itens.length) {
    const imp = await chamar(cookie, "POST", "/documentos/importacao", { itens });
    expect(imp.statusCode, imp.body).toBeLessThan(300);
  }
  return { cookie, conta };
}
type Unidade = { id: string; sigla: string; nome: string; ativa: boolean; usos: number };
const ler = async (cookie: string) => (await chamar(cookie, "GET", "/compras/unidades")).json().data as { unidades: Unidade[]; podeEditar: boolean };
const pela = (lista: Unidade[], sigla: string) => lista.find((u) => u.sigla === sigla);
/** Um produto na tabela, com as medidas no formato do cadastro (dados). */
async function produto(usuarioId: string, id: string, dados: Record<string, unknown>) {
  const { pool } = await import("../../api/src/banco/conexao.ts");
  const alvo = (await pool.query(`SELECT empresa_id FROM perfis_usuarios WHERE usuario_id = $1`, [usuarioId])).rows[0].empresa_id;
  await pool.query(
    `INSERT INTO produtos (empresa_id, id, codigo_interno, nome, descricao, tipo, status, dados) VALUES ($1, $2, $3, $4, $4, 'revenda', 'ativo', $5)`,
    [alvo, id, "T-" + id, "PRODUTO " + id.toUpperCase(), JSON.stringify(dados)]
  );
}

describe("unidades de medida: a cópia única do documento antigo", () => {
  it("traz as unidades com o mesmo id, passa pela máscara da tela e não traz de novo o que foi apagado", async () => {
    const compras = {
      unidades: [
        { id: "un-cx", sigla: "CX", nome: "Caixa", ativa: true },
        { id: "un-velha", sigla: "band", nome: "  Bandeja   grande ", ativa: false },
        { id: "un-repetida", sigla: "CX", nome: "Caixa de novo" },
        { id: "un-sem", sigla: "", nome: "Sem sigla" },
        "PCT"
      ]
    };
    const { cookie } = await empresa({ "cicluz-compras-v1": compras });
    const r = await ler(cookie);
    expect(r.unidades.map((u) => [u.id, u.sigla, u.nome, u.ativa])).toEqual([
      ["un-velha", "BAND", "Bandeja grande", false],
      ["un-cx", "CX", "Caixa", true],
      ["un-pct", "PCT", "PCT", true]
    ]);
    expect(r.podeEditar).toBe(true);
    expect((await chamar(cookie, "DELETE", "/compras/unidades/un-pct")).statusCode).toBe(204);
    expect(pela((await ler(cookie)).unidades, "PCT")).toBeUndefined();
    // O documento antigo ficou como estava (nada é apagado).
    const doc = (await chamar(cookie, "GET", "/documentos?chaves=cicluz-compras-v1")).json().data.documentos[0];
    expect(JSON.parse(doc.valor).unidades).toHaveLength(5);
  });

  it("empresa sem lista no documento: nascem as unidades iniciais do Compras, uma vez só", async () => {
    const { cookie } = await empresa();
    const a = await ler(cookie);
    expect(a.unidades.map((u) => u.sigla).sort()).toEqual(["CX", "DZ", "FD", "G", "KG", "LT", "MI", "ML", "PC", "SC", "UN"]);
    expect(pela(a.unidades, "KG")).toMatchObject({ id: "un-kg", nome: "Quilo", ativa: true, usos: 0 });
    expect((await ler(cookie)).unidades).toHaveLength(11);
  });
});

describe("unidades de medida no servidor", () => {
  it("cria e edita com as regras da tela: sigla em maiúsculas (A–Z, 0–9 e /, até 6), nome até 40 e sigla sem repetir", async () => {
    const { cookie } = await empresa({ "cicluz-compras-v1": { unidades: [{ id: "un-kg", sigla: "KG", nome: "Quilo" }] } });
    const criada = await chamar(cookie, "POST", "/compras/unidades", { sigla: " un/cx ", nome: "  Caixa   com unidades ", ativa: true });
    expect(criada.statusCode).toBe(201);
    const c = criada.json().data as Unidade;
    expect([c.id.startsWith("un-"), c.sigla, c.nome, c.ativa, c.usos]).toEqual([true, "UN/CX", "Caixa com unidades", true, 0]);
    const casos: [Record<string, unknown>, number, string | undefined][] = [
      [{ sigla: "kg" }, 400, "sigla"],
      [{ sigla: "ÇÃ" }, 400, undefined],
      [{ nome: "x".repeat(41) }, 400, undefined],
      [{ nome: "   " }, 400, undefined]
    ];
    for (const [extra, status, campo] of casos) {
      const r = await chamar(cookie, "POST", "/compras/unidades", { sigla: "SACO", nome: "Saco", ativa: true, ...extra });
      expect(r.statusCode, JSON.stringify(extra)).toBe(status);
      if (campo) expect(r.json().details?.campo).toBe(campo);
    }
    // A sigla longa é cortada em 6, como o campo da tela.
    const longa = (await chamar(cookie, "POST", "/compras/unidades", { sigla: "BANDEJAS", nome: "Bandeja", ativa: true })).json().data as Unidade;
    expect(longa.sigla).toBe("BANDEJ");
    const editada = await chamar(cookie, "PUT", `/compras/unidades/${c.id}`, { sigla: "CXUN", nome: "Caixa", ativa: false });
    expect([editada.statusCode, editada.json().data.sigla, editada.json().data.ativa]).toEqual([200, "CXUN", false]);
    const repetida = await chamar(cookie, "PUT", `/compras/unidades/${c.id}`, { sigla: "KG", nome: "Caixa", ativa: true });
    expect([repetida.statusCode, repetida.json().details?.campo]).toEqual([400, "sigla"]);
    expect((await chamar(cookie, "PUT", "/compras/unidades/un-nao-existe", { sigla: "X", nome: "X", ativa: true })).statusCode).toBe(404);
  });

  it("sigla em uso em produto (tabela ou documento) não se troca nem se exclui; o nome e a situação mudam", async () => {
    const compras = {
      unidades: [
        { id: "un-cx", sigla: "CX", nome: "Caixa" },
        { id: "un-dz", sigla: "DZ", nome: "Dúzia" },
        { id: "un-sc", sigla: "SC", nome: "Saco" },
        { id: "un-fd", sigla: "FD", nome: "Fardo" }
      ],
      // Ainda no documento (empresa que não levou o catálogo ao servidor): a dúzia está numa conversão.
      produtos: [{ id: "p-doc", conversoes: [{ unidade: "DZ", quantidade: 1, unidadesIndividuais: 12 }] }]
    };
    const { cookie, conta } = await empresa({ "cicluz-compras-v1": compras });
    await produto(conta.usuarioId, "p-tab", { embalagem: "CX", medidaCompra: "KG", compraNiveis: [{ unidade: "UN/FD", quantidade: 1 }, { unidade: "SC", quantidade: 4 }] });
    const r = await ler(cookie);
    expect([pela(r.unidades, "CX")?.usos, pela(r.unidades, "DZ")?.usos, pela(r.unidades, "SC")?.usos, pela(r.unidades, "FD")?.usos]).toEqual([1, 1, 1, 0]);
    const trocar = await chamar(cookie, "PUT", "/compras/unidades/un-cx", { sigla: "CXA", nome: "Caixa", ativa: true });
    expect([trocar.statusCode, trocar.json().details?.campo]).toEqual([400, "sigla"]);
    const nome = await chamar(cookie, "PUT", "/compras/unidades/un-cx", { sigla: "CX", nome: "Caixa de papelão", ativa: false });
    expect([nome.statusCode, nome.json().data.nome, nome.json().data.ativa]).toEqual([200, "Caixa de papelão", false]);
    const excluir = await chamar(cookie, "DELETE", "/compras/unidades/un-dz");
    expect([excluir.statusCode, excluir.json().title]).toEqual([400, '"DZ - Dúzia" está em uso em 1 produto. Para tirar de uso, deixe a unidade inativa.']);
    expect((await chamar(cookie, "DELETE", "/compras/unidades/un-fd")).statusCode).toBe(204);
  });

  it("cada empresa vê só as suas; quem não mantém produtos lê e não grava", async () => {
    const a = await empresa({ "cicluz-compras-v1": { unidades: [{ id: "un-a", sigla: "AAA", nome: "Da empresa A" }] } });
    const b = await empresa({ "cicluz-compras-v1": { unidades: [{ id: "un-b", sigla: "BBB", nome: "Da empresa B" }] } });
    expect((await ler(a.cookie)).unidades.map((u) => u.sigla)).toEqual(["AAA"]);
    expect((await ler(b.cookie)).unidades.map((u) => u.sigla)).toEqual(["BBB"]);
    expect((await chamar(b.cookie, "PUT", "/compras/unidades/un-a", { sigla: "AAA", nome: "Tomada", ativa: true })).statusCode).toBe(404);
    const cargo = (await chamar(a.cookie, "POST", "/cargos-acesso", { nome: "Só ver compras", permissoes: ["compras_visualizar"] })).json().data;
    const consulta = await criarConta("usuario", a.conta.empresaNome);
    await chamar(a.cookie, "PATCH", `/usuarios/${consulta.usuarioId}`, { cargos: [cargo.id] });
    const { cookie: c } = await entrar(app, consulta.email, consulta.senha);
    const vista = await ler(c);
    expect([vista.podeEditar, vista.unidades.map((u) => u.sigla)]).toEqual([false, ["AAA"]]);
    const tentou = await chamar(c, "POST", "/compras/unidades", { sigla: "NOVA", nome: "Nova", ativa: true });
    expect(tentou.statusCode).toBe(403);
    expect((await app.inject({ method: "GET", url: "/api/compras/unidades" })).statusCode).toBe(401);
  });
});
