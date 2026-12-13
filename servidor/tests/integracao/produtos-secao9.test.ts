import { readFileSync } from "node:fs";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ProdutoImportacao, ProdutoRegras, marcacoesPadrao, serveDeBase, unidadeDeEstoque } from "@cicluz/shared";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Cadastro geral, seção 9 (P-76, parte 4; migration 0046): o que o produto é, só 3 unidades de estoque e o arredondamento do preço
// sugerido por empresa. Dados 100% fictícios.
let app: FastifyInstance;

beforeAll(async () => {
  app = await criarApp();
});

afterAll(async () => {
  await app.close();
  const { pool } = await import("../../api/src/banco/conexao.ts");
  await pool.end();
});

const GRUPOS = {
  mercadorias: [{ id: "g3", name: "BEBIDAS", active: true, icon: 0, children: [] }],
  despesas: [], vendas: [], retiradas: [], "tipos-venda": [], bandeiras: [], operadoras: []
};

async function empresa(papel: "administrador" | "usuario" = "administrador") {
  const conta = await criarConta(papel);
  const { cookie } = await entrar(app, conta.email, conta.senha);
  const chamar = (method: "GET" | "POST" | "PUT", url: string, payload?: unknown) =>
    app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
  if (papel === "administrador") await chamar("POST", "/documentos/importacao", { itens: [{ chave: "cicluz-financial-hierarchy-v1", valor: JSON.stringify(GRUPOS) }] });
  return { chamar, conta };
}
const produto = (extra: Record<string, unknown> = {}) => ({
  nome: "SUCO DE UVA", descricao: "SUCO DE UVA 300 ML", tipo: "revenda", status: "ativo", liberadoCompra: false, calculoAutomatico: false,
  custo: "2.00", precoVenda: "5.00", grupoId: "g3", dados: { unidade: "UN", quantidadeIndividual: 300, unidadeIndividual: "ML" }, ...extra
});

describe("regras da seção 9 (P-76)", () => {
  it("o que o produto é, pela origem e pelo uso (a mesma regra da migration 0046)", () => {
    expect(marcacoesPadrao({ origem: "comprado", papelProducao: null, precoVenda: "5.00" })).toEqual({ vendido: true, insumo: false });
    expect(marcacoesPadrao({ origem: "comprado", papelProducao: null, precoVenda: null })).toEqual({ vendido: false, insumo: false });
    expect(marcacoesPadrao({ origem: "fabricado", papelProducao: "final", precoVenda: null })).toEqual({ vendido: true, insumo: false });
    expect(marcacoesPadrao({ origem: "fabricado", papelProducao: "base", precoVenda: "9" })).toEqual({ vendido: false, insumo: true });
  });
  it("P-92: entra como base o fabricado base e o fabricado final marcado também como Transformação / base", () => {
    expect(serveDeBase({ origem: "fabricado", papelProducao: "base", insumo: true })).toBe(true);
    expect(serveDeBase({ origem: "fabricado", papelProducao: "final", insumo: true })).toBe(true);
    expect(serveDeBase({ origem: "fabricado", papel: "final", insumo: false })).toBe(false);
    expect(serveDeBase({ origem: "comprado", papelProducao: null, insumo: true })).toBe(false);
  });
  it("só 3 unidades de estoque: a de compra, senão KG ou LT pelo conteúdo, senão UN", () => {
    expect([unidadeDeEstoque("KG", "G"), unidadeDeEstoque("", "ML"), unidadeDeEstoque(null, "LT"), unidadeDeEstoque("CX", "KG"), unidadeDeEstoque("DZ", "G")]).toEqual(["KG", "UN", "LT", "KG", "UN"]);
  });
  it("a importação do app: a medida base é o conteúdo; a unidade de estoque é UN, KG ou LT", () => {
    const base = { loja: "BASE", id: "b1", codigo: "1", codigo_interno: "13001", nome: "BRAHMA LATA", tipo: "revenda", medida_base: "ML", quantidade: "350", grupo: "" };
    const loja = { loja: "TNP", id: "t1", base_product_id: "b1", status: "ativo", venda_pontual: "7.5" };
    const p = ProdutoImportacao.montarProdutos([base, loja], []).produtos[0]!;
    expect([p["unidade"], p["unidadeIndividual"], p["quantidadeIndividual"]]).toEqual(["UN", "ML", 350]);
  });
});

describe("produtos: seção 9 no servidor (P-76)", () => {
  it("produto novo nasce marcado pela regra; a edição sem as marcações não as apaga; marcar e desmarcar grava", async () => {
    const { chamar } = await empresa();
    const r = await chamar("POST", "/produtos", produto());
    expect(r.statusCode).toBe(201);
    const p = r.json().data;
    expect([p.vendido, p.insumo, p.materialUso, p.transferivel]).toEqual([true, false, false, false]);
    const semPreco = (await chamar("POST", "/produtos", produto({ nome: "BANDEJA", descricao: "BANDEJA", precoVenda: null }))).json().data;
    expect(semPreco.vendido).toBe(false);
    const { id, versao, codigoInterno, ...resto } = p;
    void codigoInterno;
    const comoVeio = Object.fromEntries(Object.entries(resto).filter(([k]) => ["nome", "descricao", "marca", "codigoBarras", "tipo", "status", "liberadoCompra", "grupoId", "subgrupoId", "localId", "custo", "margem", "precoVenda", "calculoAutomatico", "dados"].includes(k)));
    const semMarcacoes = await chamar("PUT", `/produtos/item/${id}`, { ...comoVeio, versao });
    expect([semMarcacoes.statusCode, semMarcacoes.json().data.vendido]).toEqual([200, true]);
    const marcado = await chamar("PUT", `/produtos/item/${id}`, { ...comoVeio, versao: versao + 1, vendido: false, insumo: true, materialUso: true, transferivel: true });
    const m = marcado.json().data;
    expect([m.vendido, m.insumo, m.materialUso, m.transferivel]).toEqual([false, true, true, true]);
  });

  it("a unidade de estoque é UN, KG ou LT (só quando muda)", async () => {
    const { chamar } = await empresa();
    const ml = await chamar("POST", "/produtos", produto({ dados: { unidade: "ML", quantidadeIndividual: 300, unidadeIndividual: "ML" } }));
    expect([ml.statusCode, ml.json().details?.campo]).toEqual([400, "medidaCompra"]);
    const dz = await chamar("POST", "/produtos", produto({ dados: { unidade: "DZ" } }));
    expect(dz.statusCode).toBe(400);
    expect((await chamar("POST", "/produtos", produto({ dados: { unidade: "LT" } }))).statusCode).toBe(201);
  });

  it("RN03: nome novo ou trocado sem número nem unidade de medida; o nome antigo fora da regra não impede salvar outra coisa", async () => {
    const { chamar } = await empresa();
    for (const nome of ["SUCO 300", "SUCO LITRO", "SUCO ML"]) {
      const r = await chamar("POST", "/produtos", produto({ nome, descricao: nome }));
      expect([r.statusCode, r.json().details?.campo], nome).toEqual([400, "nome"]);
    }
    const ok = (await chamar("POST", "/produtos", produto())).json().data;
    expect(ok.nomeComNumero).toBe(false);
    const { pool } = await import("../../api/src/banco/conexao.ts");
    // Nome antigo (veio do app) com unidade de medida: a lista mostra o "!" e salvar outra coisa continua valendo.
    await pool.query("update produtos set nome = 'SUCO UVA LITRO', versao = versao + 1 where id = $1", [ok.id]);
    const antigo = (await chamar("GET", `/produtos/item/${ok.id}`)).json().data;
    expect(antigo.nomeComNumero).toBe(true);
    const campos = ["nome", "descricao", "marca", "codigoBarras", "tipo", "status", "liberadoCompra", "grupoId", "subgrupoId", "localId", "custo", "margem", "precoVenda", "calculoAutomatico", "dados"];
    const comoVeio = Object.fromEntries(Object.entries(antigo).filter(([k]) => campos.includes(k)));
    expect((await chamar("PUT", `/produtos/item/${ok.id}`, { ...comoVeio, custo: "2.10", versao: antigo.versao })).statusCode).toBe(200);
  });

  it("arredondamento do preço sugerido: por empresa, de 1 a 100 centavos; só o administrador muda", async () => {
    const { chamar } = await empresa();
    expect((await chamar("GET", "/produtos/parametros")).json().data).toEqual({ arredondamentoPreco: 1 });
    expect((await chamar("PUT", "/produtos/parametros", { arredondamentoPreco: 5 })).json().data).toEqual({ arredondamentoPreco: 5 });
    expect((await chamar("GET", "/produtos/parametros")).json().data).toEqual({ arredondamentoPreco: 5 });
    expect((await chamar("PUT", "/produtos/parametros", { arredondamentoPreco: 0 })).statusCode).toBe(400);
    expect((await chamar("PUT", "/produtos/parametros", { arredondamentoPreco: 101 })).statusCode).toBe(400);
    expect(ProdutoRegras.calcularPrecoVenda({ auto: true, custo: 4.87, margem: 0.5, passoCentavos: 5 })).toBe(7.35);
  });
});

describe("migration 0046: o preenchimento (P-76)", () => {
  it("as linhas de UPDATE da 0046 marcam vendido e insumo pela regra e passam G e ML de estoque para UN, sem mexer no conteúdo", async () => {
    const { chamar, conta } = await empresa();
    const comPreco = (await chamar("POST", "/produtos", produto())).json().data;
    const semPreco = (await chamar("POST", "/produtos", produto({ nome: "BANDEJA", descricao: "BANDEJA", precoVenda: null }))).json().data;
    const { pool } = await import("../../api/src/banco/conexao.ts");
    // Volta os dois ao estado de antes da 0046 (sem marcações; o suco com ML como unidade de estoque, como os 11 da produção).
    await pool.query(`update produtos set vendido = false, insumo = false, dados = jsonb_set(dados, '{unidade}', '"ML"') where id = any($1)`, [[comPreco.id, semPreco.id]]);
    const sql = readFileSync(new URL("../../db/migrations/0046_produtos_o_que_e.sql", import.meta.url), "utf8");
    const updates = sql.split("--> statement-breakpoint").map((s) => s.replace(/^\s*--.*$/gm, "").trim()).filter((s) => /^UPDATE/i.test(s));
    expect(updates.length).toBe(3);
    for (const u of updates) await pool.query(u);
    const linhas = (await pool.query(`select id, vendido, insumo, dados->>'unidade' as unidade, dados->>'unidadeIndividual' as conteudo from produtos where id = any($1) order by nome`, [[comPreco.id, semPreco.id]])).rows;
    expect(linhas.map((l) => [l.vendido, l.insumo, l.unidade, l.conteudo])).toEqual([[false, false, "UN", "ML"], [true, false, "UN", "ML"]]);
    void conta;
  });
});
