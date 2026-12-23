import { randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// MER - Cotação por Fornecedor com o link externo DESLIGADO, que é o padrão (COTACAO_LINK_EXTERNO, 22/12/2026): as rotas sem login não
// existem, nenhum link sai para a tela nem é registrado, e quem grava em Compras registra a resposta do fornecedor. Dados fictícios.
let app: FastifyInstance;
beforeAll(async () => {
  delete process.env["COTACAO_LINK_EXTERNO"];
  app = await criarApp();
});
afterAll(async () => {
  await app.close();
  const { pool } = await import("../../api/src/banco/conexao.ts");
  await pool.end();
});
const chamar = (cookie: string, method: "GET" | "POST", url: string, payload?: unknown) => app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
const produto = (id: string, descricao: string) => ({ id, descricao, status: "ativo", liberadoCompra: true, unidade: "UN", saldo: 5, estoqueMin: 2, estoqueMax: null });
const COMPRAS = {
  versao: 1, catalogo: [], pedidos: [], rodadas: [], convites: [], solicitacoes: [], movimentos: [],
  produtos: [produto("p-cola", "COLA TESTE"), produto("p-guarana", "GUARANA TESTE"), produto("p-cerveja", "CERVEJA TESTE")],
  fornecedores: [{ id: "f1", nome: "Distribuidora Teste", situacao: "ativo", whatsapp: "(31) 99999-0001" }],
  precosBase: [["p-cola", 8.1], ["p-guarana", 7], ["p-cerveja", 3]].map(([produtoId, valor]) => ({ id: "pb-" + produtoId, produtoId, valor, origem: "importacao", desde: "2026-01-01", ate: null }))
};
async function empresa() {
  const conta = await criarConta("administrador");
  const { cookie } = await entrar(app, conta.email, conta.senha);
  expect((await chamar(cookie, "POST", "/documentos/importacao", { itens: [{ chave: "cicluz-compras-v1", valor: JSON.stringify(COMPRAS) }] })).statusCode).toBeLessThan(300);
  return cookie;
}
const ler = async (cookie: string) => JSON.parse((await chamar(cookie, "GET", "/documentos?chaves=cicluz-compras-v1")).json().data.documentos[0].valor);
async function cotacao(cookie: string) {
  const r = await chamar(cookie, "POST", "/compras/cotacoes/urgente", { fornecedorId: "f1", itens: COMPRAS.produtos.map((p) => ({ produtoId: p.id, quantidade: 10 })), margemPct: 10 });
  expect(r.statusCode, r.body).toBe(200);
  const convite = (await ler(cookie)).convites[0] as { id: string; token: string };
  return { ...convite, criada: r };
}
async function pessoa(cookie: string, permissoes: string[]) {
  const cargo = (await chamar(cookie, "POST", "/cargos-acesso", { nome: "C " + randomBytes(3).toString("hex"), permissoes })).json().data;
  const email = randomBytes(6).toString("hex") + "@teste.local";
  expect((await chamar(cookie, "POST", "/usuarios", { nome: "Pessoa Teste", email, papel: "usuario", senha: "senha-inicial-123", cargos: [cargo.id] })).statusCode).toBe(201);
  return (await entrar(app, email, "senha-inicial-123")).cookie;
}

describe("a variável COTACAO_LINK_EXTERNO", () => {
  const ROTAS = [["GET", ""], ["POST", ""], ["POST", "/contraproposta"], ["POST", "/separacao"], ["POST", "/produtos"]] as const;
  const situacoes = async (alvo: FastifyInstance, token: string, cookie = "") => {
    const saida: number[] = [];
    for (const [method, url] of ROTAS)
      saida.push((await alvo.inject({ method, url: "/api/publico/cotacao" + url, headers: { ...comSessao(cookie), "x-cotacao-token": token }, ...(method === "POST" ? { payload: {} } : {}) })).statusCode);
    return saida;
  };
  it("ausente, vazia ou com outro valor: não responde, nem com o código certo; só 'ligado' abre", async () => {
    const { env, cotacaoLinkExternoLigado } = await import("../../api/src/env.ts");
    const cookie = await empresa();
    const { token } = await cotacao(cookie);
    expect(token).toMatch(/^tk-/);
    // Ausente: o app deste arquivo subiu sem a variável.
    expect(env.COTACAO_LINK_EXTERNO).toBe("");
    for (const s of [...(await situacoes(app, token)), ...(await situacoes(app, token, cookie))]) expect([401, 404]).toContain(s);
    try {
      for (const valor of ["", "Ligado", "LIGADO", " ligado", "ligado ", "1", "true", "sim", "desligado"]) {
        env.COTACAO_LINK_EXTERNO = valor;
        expect(cotacaoLinkExternoLigado(), JSON.stringify(valor)).toBe(false);
        const outro = await criarApp();
        for (const s of await situacoes(outro, token)) expect([401, 404], JSON.stringify(valor)).toContain(s);
        await outro.close();
      }
      env.COTACAO_LINK_EXTERNO = "ligado";
      const aberto = await criarApp();
      // A cotação nasceu com o link desligado: ele só passa a valer quando quem compra abre a tela.
      expect((await situacoes(aberto, token))[0]).toBe(404);
      const tela = await aberto.inject({ method: "GET", url: "/api/compras/cotacoes", headers: comSessao(cookie) });
      expect(tela.json().data).toMatchObject({ linkExterno: true, rodadas: [{ convites: [{ token }] }] });
      // Abre a página; as escritas chegam à conferência do corpo (400), sem pedir login.
      expect(await situacoes(aberto, token)).toEqual([200, 400, 400, 400, 400]);
      await aberto.close();
    } finally {
      env.COTACAO_LINK_EXTERNO = "";
    }
  });
});

describe("com o link externo desligado", () => {
  it("criar, registrar a resposta, contrapropor, aceitar e ajustar o pedido, tudo com login", async () => {
    const cookie = await empresa();
    const { id, token, criada } = await cotacao(cookie);
    // Nenhum link sai para a tela nem é registrado.
    const tela = await chamar(cookie, "GET", "/compras/cotacoes");
    expect(tela.json().data).toMatchObject({ linkExterno: false, podeDecidir: true, rodadas: [{ convites: [{ id, token: "", whatsapp: "(31) 99999-0001" }] }] });
    for (const r of [criada, tela]) expect(r.body).not.toContain(token);
    const { pool } = await import("../../api/src/banco/conexao.ts");
    expect((await pool.query("SELECT 1 FROM cotacao_links WHERE convite_id = $1", [id])).rowCount).toBe(0);

    const base = `/compras/convites/${id}/resposta`;
    const pagina = await chamar(cookie, "GET", base);
    expect(pagina.json().data).toMatchObject({ fornecedor: "Distribuidora Teste", aberta: true, itens: [{ descricao: "COLA TESTE", minimo: 9, maximo: 11 }, {}, {}] });
    expect(pagina.body).not.toContain(token);
    const resposta = (itens: object, enviar = true) => chamar(cookie, "POST", base, { enviar, itens });
    expect((await resposta({ "p-cola": { valor: 8 } })).json().title).toBe("Informe o valor unitário de GUARANA TESTE ou marque que não tem.");
    expect((await resposta({ "p-cola": { valor: 8 } }, false)).statusCode).toBe(200);
    const r = await resposta({ "p-cola": { valor: 8 }, "p-guarana": { valor: 9 }, "p-cerveja": { indisponivel: true, motivo: "sem_estoque" } });
    expect(r.json().data.pagina.itens.map((i: { situacao: string }) => i.situacao)).toEqual(["Comprado: pode entregar", "Aguardando o comprador", "Não comprado"]);
    expect((await resposta({})).json().title).toBe("A resposta já foi enviada.");

    expect((await chamar(cookie, "POST", `/compras/convites/${id}/contrapropor`, { produtoId: "p-guarana", valor: 7.5 })).statusCode).toBe(200);
    expect((await chamar(cookie, "POST", base + "/contraproposta", { produtoId: "p-guarana", valor: 7.5 })).json().data.valor).toEqual({ comprado: false });
    expect((await chamar(cookie, "POST", `/compras/convites/${id}/aceitar`, { produtoId: "p-guarana", valor: 7.5, quantidade: null, reajustar: false })).statusCode).toBe(200);
    let doc = await ler(cookie);
    expect(doc.pedidos).toHaveLength(1);
    expect(doc.pedidos[0].itens.map((i: { produtoId: string; custo: number; modo: string }) => [i.produtoId, i.custo, i.modo])).toEqual([["p-cola", 8, "automatica"], ["p-guarana", 7.5, "excecao"]]);
    expect(JSON.stringify(doc.pedidos[0].eventos)).not.toContain("link");

    expect((await chamar(cookie, "POST", base + "/separacao", { quantidades: { [doc.pedidos[0].itens[0].id]: 11 } })).json().data.valor).toEqual({ mudou: true });
    expect((await chamar(cookie, "POST", base + "/produtos", { produtoIds: ["p-cerveja"] })).json().data.valor).toEqual({ vinculados: 1 });
    doc = await ler(cookie);
    expect(doc.pedidos[0].itens[0].pedida).toBe(11);
    expect(doc.pedidos[0].eventos.at(-1).quem).toBe("Pessoa de Teste (registrou por Distribuidora Teste)");
  });

  it("só quem grava em Compras, só na própria empresa e só com login", async () => {
    const cookie = await empresa();
    const { id } = await cotacao(cookie);
    const base = `/compras/convites/${id}/resposta`;
    const corpo = { enviar: false, itens: {} };
    const todas = async (c: string) => [
      (await chamar(c, "GET", base)).statusCode,
      (await chamar(c, "POST", base, corpo)).statusCode,
      (await chamar(c, "POST", base + "/contraproposta", { produtoId: "p-cola", valor: 5 })).statusCode,
      (await chamar(c, "POST", base + "/separacao", { quantidades: {} })).statusCode,
      (await chamar(c, "POST", base + "/produtos", { produtoIds: ["p-cola"] })).statusCode
    ];
    expect(await todas("")).toEqual([401, 401, 401, 401, 401]);
    expect(await todas(await pessoa(cookie, ["compras_visualizar"]))).toEqual([403, 403, 403, 403, 403]);
    // A outra empresa tem a sua própria cotação: mesmo assim não alcança esta.
    const outra = await empresa();
    await cotacao(outra);
    expect(await todas(outra)).toEqual([404, 404, 404, 404, 404]);
    expect((await chamar(cookie, "POST", base, { enviar: "sim", itens: {} })).statusCode).toBe(400);
  });
});
