import { randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// MER - Cotação por Fornecedor, Pedido Urgente e a página pública do fornecedor (migração para React, 22/12/2026; 0101). Os cenários de
// tests/compras-regras-navegador.mjs, agora no servidor, e a segurança do link. Dados 100% fictícios.
let app: FastifyInstance;
beforeAll(async () => {
  // Aqui o link do fornecedor está ligado; desligado (o padrão), o caminho é o de compras-cotacao-registrada.test.ts.
  const { env } = await import("../../api/src/env.ts");
  env.COTACAO_LINK_EXTERNO = "ligado";
  app = await criarApp();
});
afterAll(async () => {
  await app.close();
  const { pool } = await import("../../api/src/banco/conexao.ts");
  await pool.end();
});
type Metodo = "GET" | "POST";
const chamar = (cookie: string, method: Metodo, url: string, payload?: unknown) => app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
// Cada chamada pública de um endereço diferente: o limite por minuto é conferido à parte.
const publico = (token: string, method: Metodo, url = "", payload?: unknown, ip = `10.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`) =>
  app.inject({ method, url: "/api/publico/cotacao" + url, headers: { "x-cotacao-token": token, origin: comSessao("").origin }, remoteAddress: ip, ...(payload === undefined ? {} : { payload: payload as object }) });
const produto = (id: string, descricao: string, x: object = {}) => ({ id, descricao, status: "ativo", liberadoCompra: true, unidade: "UN", saldo: 18, estoqueMin: 10, estoqueMax: null, ...x });
const COMPRAS = () => ({
  versao: 1,
  produtos: [produto("p-cola", "COLA TESTE", { estoqueMax: 96 }), produto("p-guarana", "GUARANA TESTE"), produto("p-cerveja", "CERVEJA TESTE"), produto("p-novo", "SEM PRECO TESTE"), produto("p-fora", "NAO LIBERADO", { liberadoCompra: false })],
  fornecedores: [
    { id: "f1", nome: "Distribuidora Teste", situacao: "ativo", whatsapp: "(31) 99999-0001" },
    { id: "f2", nome: "Concorrente Segredo", situacao: "ativo", whatsapp: "(31) 99999-0002" },
    { id: "f3", nome: "Inativo Teste", situacao: "inativo", whatsapp: "(31) 99999-0003" }
  ],
  catalogo: [], pedidos: [], rodadas: [], convites: [], solicitacoes: [], movimentos: [],
  precosBase: [["p-cola", 8.1], ["p-guarana", 7], ["p-cerveja", 3.15]].map(([produtoId, valor]) => ({ id: "pb-" + produtoId, produtoId, valor, origem: "importacao", desde: "2026-01-01", ate: null }))
});
async function empresa(doc: object = COMPRAS()) {
  const conta = await criarConta("administrador");
  const { cookie } = await entrar(app, conta.email, conta.senha);
  const r = await chamar(cookie, "POST", "/documentos/importacao", { itens: [{ chave: "cicluz-compras-v1", valor: JSON.stringify(doc) }] });
  expect(r.statusCode, r.body).toBeLessThan(300);
  return { cookie, conta };
}
const ler = async (cookie: string) => JSON.parse((await chamar(cookie, "GET", "/documentos?chaves=cicluz-compras-v1")).json().data.documentos[0].valor);
const urgente = async (cookie: string, itens: [string, number][], fornecedorId = "f1") =>
  chamar(cookie, "POST", "/compras/cotacoes/urgente", { fornecedorId, itens: itens.map(([produtoId, quantidade]) => ({ produtoId, quantidade })), margemPct: 10 });
const tokenDe = async (cookie: string, rodadaId: string) => (await ler(cookie)).convites.find((c: { rodadaId: string }) => c.rodadaId === rodadaId).token as string;
const resposta = (itens: Record<string, object>, enviar = true) => ({ enviar, itens });

describe("pedido urgente", () => {
  it("recusa como antes: teto do estoque, fornecedor que não pode, repetido, sem quantidade, não liberado", async () => {
    const { cookie } = await empresa();
    expect((await urgente(cookie, [["p-cola", 79]])).json().title).toBe("Quantidade pedida passa do estoque máximo configurado. COLA TESTE: pedido de 79 com saldo 18 passa do máximo 96.");
    expect((await urgente(cookie, [["p-cola", 5]], "f3")).json().title).toBe("Fornecedor não pode receber cotação: Fornecedor inativo");
    expect((await urgente(cookie, [["p-cola", 5]], "")).json().title).toBe("Escolha o fornecedor.");
    expect((await urgente(cookie, [["p-cola", 1], ["p-cola", 2]])).json().title).toBe("Há produto repetido na lista.");
    expect((await urgente(cookie, [["p-cola", 0]])).json().title).toBe("Adicione ao menos um item com quantidade.");
    expect((await urgente(cookie, [["p-fora", 1]])).json().title).toBe("Produto não liberado para compra: NAO LIBERADO.");
    expect((await urgente(cookie, [["p-cola", 78]])).statusCode).toBe(200);
    expect((await ler(cookie)).rodadas).toHaveLength(1);
  });
});

describe("o fluxo inteiro", () => {
  it("resposta, compra automática, contraproposta, aceite, fechamento e solicitação", async () => {
    const { cookie } = await empresa();
    const u = (await urgente(cookie, [["p-cola", 10], ["p-guarana", 10], ["p-cerveja", 10], ["p-novo", 10]])).json().data;
    const token = await tokenDe(cookie, u.rodadaId);
    const aberta = (await publico(token, "GET")).json().data;
    expect(aberta).toMatchObject({ fornecedor: "Distribuidora Teste", aberta: true, numero: 1 });
    expect(aberta.itens[0]).toMatchObject({ descricao: "COLA TESTE", referencia: 8.1, minimo: 9, maximo: 11 });
    // Falta valor: nada é gravado. Rascunho: "cotado".
    expect((await publico(token, "POST", "", resposta({ "p-cola": { valor: 8 } }))).json().title).toBe("Informe o valor unitário de GUARANA TESTE ou marque que não tem.");
    expect((await publico(token, "POST", "", resposta({ "p-cola": { valor: 8 } }, false))).statusCode).toBe(200);
    expect((await chamar(cookie, "GET", "/compras/cotacoes")).json().data.produtos[0].contagem.cotado).toBe(1);
    // Cola 8,00 ≤ 8,10: comprada sozinha. Guaraná e Cerveja acima da base, e o sem preço: o comprador decide.
    const r = await publico(token, "POST", "", resposta({ "p-cola": { valor: 8, quantidade: 11 }, "p-guarana": { valor: 9 }, "p-cerveja": { valor: 9 }, "p-novo": { valor: 2 } }));
    expect(r.statusCode, r.body).toBe(200);
    expect(r.json().data.pagina.itens.map((i: { situacao: string }) => i.situacao)).toEqual(["Comprado: pode entregar", "Aguardando o comprador", "Aguardando o comprador", "Aguardando o comprador"]);
    expect((await publico(token, "POST", "", resposta({}))).json().title).toBe("A resposta já foi enviada.");
    let doc = await ler(cookie);
    expect(doc.pedidos).toHaveLength(1);
    expect(doc.pedidos[0].itens[0]).toMatchObject({ produtoId: "p-cola", solicitada: 10, pedida: 11, pendente: 11, custo: 8, modo: "automatica" });
    const convite = doc.convites[0].id;
    const propor = (produtoId: string, valor: number) => chamar(cookie, "POST", `/compras/convites/${convite}/contrapropor`, { produtoId, valor });
    // Abaixo da base, o aceite do fornecedor compra; ainda acima, volta para o comprador.
    expect((await propor("p-guarana", 0)).json().title).toBe("Informe um valor a partir de R$ 0,01.");
    expect((await propor("p-guarana", 6.555)).json().title).toBe("Use no máximo 2 casas decimais.");
    expect((await propor("p-guarana", 6.55)).statusCode).toBe(200);
    expect((await publico(token, "POST", "/contraproposta", { produtoId: "p-guarana", valor: 6 })).json().title).toBe("A contraproposta mudou. Confira o valor de novo.");
    expect((await publico(token, "POST", "/contraproposta", { produtoId: "p-guarana", valor: 6.55 })).json().data.valor).toEqual({ comprado: true });
    await propor("p-cerveja", 5);
    expect((await publico(token, "POST", "/contraproposta", { produtoId: "p-cerveja", valor: 5 })).json().data.valor).toEqual({ comprado: false });
    // Aceitar pelo valor velho é recusado; pelo atual, compra e reajusta a referência.
    const aceitar = (produtoId: string, valor: number, reajustar = false) => chamar(cookie, "POST", `/compras/convites/${convite}/aceitar`, { produtoId, valor, quantidade: null, reajustar });
    expect((await aceitar("p-cerveja", 9)).json().title).toBe("A oferta mudou enquanto você decidia. Confira o valor de novo.");
    expect((await aceitar("p-cerveja", 5, true)).statusCode).toBe(200);
    expect((await aceitar("p-cerveja", 5)).json().title).toBe("Este produto já foi comprado de outro fornecedor.");
    doc = await ler(cookie);
    expect(doc.pedidos).toHaveLength(1);
    expect(doc.pedidos[0].itens.map((i: { produtoId: string; custo: number; modo: string }) => [i.produtoId, i.custo, i.modo])).toEqual([["p-cola", 8, "automatica"], ["p-guarana", 6.55, "automatica"], ["p-cerveja", 5, "excecao"]]);
    const vigente = (id: string) => doc.precosBase.filter((p: { produtoId: string; ate: unknown }) => p.produtoId === id && !p.ate);
    expect(vigente("p-cerveja")).toMatchObject([{ valor: 5, origem: "rodada" }]);
    expect(doc.solicitacoes[0].status).toBe("parcialmente_comprada");
    // Aberta, não dá para encerrar a solicitação; fechada, sim. A referência desce e o sem preço ganha a menor oferta.
    const encerrarSol = () => chamar(cookie, "POST", `/compras/solicitacoes/${doc.solicitacoes[0].id}/encerrar`, {});
    expect((await encerrarSol()).statusCode).toBe(400);
    const fim = (await chamar(cookie, "POST", `/compras/cotacoes/${u.rodadaId}/encerrar`, {})).json().data;
    expect(fim.rodadas[0]).toMatchObject({ status: "fechada", comprados: 3, total: 4, podeLevarPendentes: true, pendentes: [{ produtoId: "p-novo", motivo: "sem_referencia" }] });
    doc = await ler(cookie);
    expect([vigente("p-cola")[0].valor, vigente("p-guarana")[0].valor, vigente("p-novo")[0].valor]).toEqual([8, 6.55, 2]);
    expect((await encerrarSol()).statusCode).toBe(200);
    expect((await ler(cookie)).solicitacoes[0].status).toBe("encerrada");
  });

  it("dois fornecedores: o primeiro dentro da base leva; duas respostas ao mesmo tempo não compram duas vezes", async () => {
    const doc = COMPRAS() as ReturnType<typeof COMPRAS> & Record<string, unknown[]>;
    const convite = (id: string, fornecedorId: string) => ({ id, rodadaId: "r1", fornecedorId, token: "tk-velho-" + id, status: "aberto", itens: ["p-cola"], resposta: null, rascunho: null, estados: {}, contrapropostas: {} });
    doc["solicitacoes"] = [{ id: "s1", status: "em_cotacao", origem: "agendamento", itens: [] }] as never;
    doc["rodadas"] = [{ id: "r1", numero: 7, solicitacaoId: "s1", status: "aberta", expiraEm: new Date(Date.now() + 36e5).toISOString(), margemPct: 10, teto: null, itens: [{ produtoId: "p-cola", quantidade: 10, referencia: 8.1 }] }] as never;
    doc["convites"] = [convite("c1", "f1"), convite("c2", "f2")] as never;
    const { cookie } = await empresa(doc);
    // O link antigo (fraco) não abre; ao abrir a tela, o servidor troca por um forte.
    expect((await publico("tk-velho-c1", "GET")).statusCode).toBe(400);
    const d = (await chamar(cookie, "GET", "/compras/cotacoes")).json().data;
    const [a, b] = d.rodadas[0].convites.map((c: { token: string }) => c.token);
    const [x, y] = await Promise.all([publico(a, "POST", "", resposta({ "p-cola": { valor: 8 } })), publico(b, "POST", "", resposta({ "p-cola": { valor: 7.9 } }))]);
    expect([x.statusCode, y.statusCode]).toEqual([200, 200]);
    const depois = await ler(cookie);
    expect(depois.pedidos).toHaveLength(1);
    expect(depois.pedidos[0].itens).toHaveLength(1);
    expect(depois.solicitacoes[0].status).toBe("comprada");
    expect([x, y].map((r) => r.json().data.pagina.itens[0].situacao).sort()).toEqual(["Comprado: pode entregar", "Já comprado de outro fornecedor"].sort());
    // Um fornecedor nunca vê o outro.
    for (const r of [x, y]) expect(r.body.includes("Concorrente Segredo") && r.body.includes("Distribuidora Teste")).toBe(false);
  });

  it("vencida: fecha ao abrir a tela; o fornecedor vê encerrada e não responde", async () => {
    const { cookie } = await empresa();
    const u = (await urgente(cookie, [["p-cola", 10]])).json().data;
    const token = await tokenDe(cookie, u.rodadaId);
    const s = await import("../../api/src/compras/cotacao.service.ts");
    const amanha = new Date(Date.now() + 25 * 36e5);
    await expect(s.responder(token, { enviar: true, itens: { "p-cola": { indisponivel: false, motivo: "", valor: 8, quantidade: null } }, frete: "", entrega: "", pagamento: "", observacao: "" }, amanha)).rejects.toThrow("Esta cotação já foi encerrada.");
    expect((await s.abrirPagina(token, amanha)).aberta).toBe(false);
    await expect(s.abrirPagina(token, new Date(Date.now() + 32 * 864e5))).rejects.toThrow("não existe ou venceu");
  });
});

describe("a página do fornecedor", () => {
  it("ajusta a separação dentro da faixa, marca o que vende e não deixa mexer depois de recebido", async () => {
    const { cookie } = await empresa();
    const u = (await urgente(cookie, [["p-cola", 10]])).json().data;
    const token = await tokenDe(cookie, u.rodadaId);
    const r = (await publico(token, "POST", "", resposta({ "p-cola": { valor: 8 } }))).json().data.pagina;
    const item = r.pedido.itens[0].id;
    const separar = (q: number) => publico(token, "POST", "/separacao", { quantidades: { [item]: q } });
    expect((await separar(12)).json().title).toBe("COLA TESTE: a quantidade precisa ficar entre 9 e 11.");
    expect((await separar(9.5)).json().data.valor).toEqual({ mudou: true });
    let doc = await ler(cookie);
    expect(doc.pedidos[0].itens[0]).toMatchObject({ solicitada: 10, pedida: 9.5, pendente: 9.5 });
    expect(doc.pedidos[0].eventos.at(-1)).toMatchObject({ quem: "Distribuidora Teste", obs: "Fornecedor ajustou ao estoque dele: COLA TESTE: 10 → 9,5" });
    expect((await publico(token, "POST", "/produtos", { produtoIds: ["p-guarana", "p-fora", "nao-existe"] })).json().data.valor).toEqual({ vinculados: 1 });
    doc = await ler(cookie);
    expect(doc.catalogo).toMatchObject([{ fornecedorId: "f1", produtoId: "p-guarana", origem: "fornecedor", status: "aprovado" }]);
    doc.pedidos[0].status = "recebido_parcial";
    const { pool } = await import("../../api/src/banco/conexao.ts");
    await pool.query(`UPDATE documentos SET valor = $1 WHERE chave = 'cicluz-compras-v1' AND valor LIKE $2`, [JSON.stringify(doc), "%" + token + "%"]);
    expect((await separar(10)).json().title).toBe("Este pedido já começou a ser recebido ou foi cancelado.");
  });

  it("o link: só o token certo abre, o banco guarda o resumo, a página não leva contato nem outra empresa, e há limite por minuto", async () => {
    const { cookie } = await empresa();
    const u = (await urgente(cookie, [["p-cola", 10]])).json().data;
    const token = await tokenDe(cookie, u.rodadaId);
    const r = await publico(token, "GET");
    expect(r.headers["cache-control"]).toBe("no-store");
    expect(r.body).not.toMatch(/99999|Concorrente|tk-/);
    expect((await publico("tk-" + randomBytes(18).toString("base64url"), "GET")).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: "/api/publico/cotacao?token=" + token })).statusCode).toBe(400);
    const { pool } = await import("../../api/src/banco/conexao.ts");
    const linhas = (await pool.query(`SELECT * FROM cotacao_links WHERE rodada_id = $1`, [u.rodadaId])).rows;
    expect(linhas).toHaveLength(1);
    expect(JSON.stringify(linhas)).not.toContain(token);
    const muitas = await Promise.all(Array.from({ length: 35 }, () => publico(token, "GET", "", undefined, "10.8.8.8")));
    expect(muitas.filter((x) => x.statusCode === 429).length).toBeGreaterThan(0);
  });

  it("quem só vê compras não decide e não recebe os links; sem Compras não vê", async () => {
    const { cookie } = await empresa();
    const u = (await urgente(cookie, [["p-cola", 10]])).json().data;
    const token = await tokenDe(cookie, u.rodadaId);
    const pessoa = async (permissoes: string[]) => {
      const cargo = (await chamar(cookie, "POST", "/cargos-acesso", { nome: "C " + randomBytes(3).toString("hex"), permissoes })).json().data;
      const email = randomBytes(6).toString("hex") + "@teste.local";
      expect((await chamar(cookie, "POST", "/usuarios", { nome: "Pessoa Teste", email, papel: "usuario", senha: "senha-inicial-123", cargos: [cargo.id] })).statusCode).toBe(201);
      return (await entrar(app, email, "senha-inicial-123")).cookie;
    };
    const ve = await pessoa(["compras_visualizar"]);
    const lista = await chamar(ve, "GET", "/compras/cotacoes");
    expect(lista.statusCode).toBe(200);
    expect(lista.body).not.toContain(token);
    expect((await urgente(ve, [["p-cola", 1]])).statusCode).toBe(403);
    expect((await chamar(ve, "POST", `/compras/cotacoes/${u.rodadaId}/encerrar`, {})).statusCode).toBe(403);
    expect((await chamar(await pessoa(["producao_visualizar"]), "GET", "/compras/cotacoes")).statusCode).toBe(403);
    const outra = await empresa();
    expect((await chamar(outra.cookie, "POST", `/compras/cotacoes/${u.rodadaId}/encerrar`, {})).statusCode).toBe(400);
  });
});
