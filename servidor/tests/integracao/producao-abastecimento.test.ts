import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";
import { criarFabricado } from "./fabricado.ts";

// P-97, entrega 6, parte 5: o Abastecimento no servidor. A saída para a loja, a conferência na loja e o fechamento gravam o pedido e o
// movimento de estoque do Compras (documento cicluz-compras-v1) juntos. Dados 100% fictícios.
let app: FastifyInstance;
let pool: typeof Conexao.pool;
beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

const GRUPOS = {
  mercadorias: [{ id: "g10", name: "FAB. PRÓPRIA PROD FINAL", papelProducao: "final", active: true, icon: 0, children: [] }],
  despesas: [], vendas: [], retiradas: [], "tipos-venda": [], bandeiras: [], operadoras: []
};
type Metodo = "GET" | "POST" | "PUT";
const hoje = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

async function loja() {
  const admin = await criarConta("administrador");
  const { cookie } = await entrar(app, admin.email, admin.senha);
  const chamar = (method: Metodo, url: string, payload?: unknown) =>
    app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
  const imp = await chamar("POST", "/documentos/importacao", {
    itens: [
      { chave: "cicluz-financial-hierarchy-v1", valor: JSON.stringify(GRUPOS) },
      { chave: "cicluz-compras-v1", valor: JSON.stringify({ empresas: [], produtos: [], movimentos: [] }) }
    ]
  });
  expect(imp.statusCode, imp.body).toBe(201);
  const pao = (await criarFabricado(chamar, { nome: "Pão teste", papel: "final", montagem: true, baseDoEstoque: true, modelo: "estoque", modoEstoque: "manual", estoqueMin: null, estoqueMax: null })).r.json().data;
  const bolo = (await criarFabricado(chamar, { nome: "Bolo teste", papel: "final", montagem: true, baseDoEstoque: true, modelo: "direto" })).r.json().data;
  // O estado da loja no Compras (como o site grava no modo servidor): o pão tem 100 no saldo e é o que mais vende (curva A); o bolo não vende.
  const estado = { empresas: [], produtos: [{ id: pao.id, saldo: 100, vendas3m: 50, compras3m: 0, lucro3m: 0 }], movimentos: [] };
  await pool.query(`UPDATE documentos SET valor = $2, versao = versao + 1 WHERE empresa_id = $1 AND chave = 'cicluz-compras-v1'`, [admin.empresaId, JSON.stringify(estado)]);
  // Um pedido pronto (todas as etapas feitas no Mapa), com conferência em 2 etapas: o pão sai do estoque; o bolo é direto da produção.
  const pedido = {
    id: "pp-abast-1", numero: 1, origem: "extra", status: "pronto", dataEntrega: hoje(), janelaDe: "06:00", janelaAte: "08:00", responsavelId: admin.usuarioId,
    itens: [
      { produtoId: pao.id, quantidade: 60, comEstoque: true, conferencia: "2" },
      { produtoId: bolo.id, quantidade: 10, comEstoque: false, conferencia: "1" }
    ],
    eventos: []
  };
  const lote = await chamar("POST", "/producao/pedidos/lote", { agendas: [], ocorrencias: [], ordens: [], pedidos: [{ registro: pedido, versao: null }] });
  expect(lote.statusCode, lote.body).toBe(200);
  const compras2 = async () => {
    const r = await pool.query(`SELECT valor, versao FROM documentos WHERE empresa_id = $1 AND chave = 'cicluz-compras-v1'`, [admin.empresaId]);
    return { doc: JSON.parse(r.rows[0]["valor"] as string) as { produtos: { id: string; saldo: number }[]; movimentos: { tipo: string; entrada: number; producaoPedidoId: string; produtoId: string; saldoPosterior: number }[] }, versao: Number(r.rows[0]["versao"]) };
  };
  return { chamar, admin, pao: pao.id as string, bolo: bolo.id as string, compras: compras2 };
}

describe("abastecimento: o pedido e o estoque do Compras juntos, no servidor", () => {
  it("abastecer, conferir na loja e fechar: o saldo do Compras muda uma vez por pedido e produto", async () => {
    const { chamar, pao, bolo, compras, admin } = await loja();
    const antes = await compras();
    // O painel: o pedido pronto, com a conferência mais forte dos itens (2 etapas).
    const painel = (await chamar("GET", "/producao/abastecimento")).json().data;
    expect(painel.prontos.map((p: { numero: number; conferencia: string }) => [p.numero, p.conferencia])).toEqual([[1, "2"]]);
    // Com conferência, falta quem conferiu; faltou o real de um produto.
    expect((await chamar("POST", "/producao/pedidos/pp-abast-1/abastecer", { reais: { [pao]: 58, [bolo]: 10 } })).json().title).toMatch(/quem conferiu/);
    expect((await chamar("POST", "/producao/pedidos/pp-abast-1/abastecer", { reais: { [pao]: 58 }, conferenteId: "pessoa-a" })).json().title).toMatch(/Informe quanto foi de BOLO TESTE/);
    // Só a curva A: o pão está nela; o bolo chega como saiu.
    const r = await chamar("POST", "/producao/pedidos/pp-abast-1/abastecer", { reais: { [pao]: 58, [bolo]: 10 }, conferenteId: "pessoa-a", conferirSo: "curva" });
    expect(r.statusCode, r.body).toBe(200);
    expect(r.json().data.status).toBe("conferencia_loja");
    const depois = await compras();
    expect(depois.versao).toBe(antes.versao + 1);
    expect(depois.doc.produtos.find((p) => p.id === pao)?.saldo).toBe(42);
    expect(depois.doc.movimentos.map((m) => [m.tipo, m.entrada, m.producaoPedidoId, m.saldoPosterior])).toEqual([["saida_abastecimento", -58, "pp-abast-1", 42]]);
    const hist = await pool.query(`SELECT tipo FROM documentos_historico WHERE empresa_id = $1 AND chave = 'cicluz-compras-v1' AND versao = $2`, [admin.empresaId, depois.versao]);
    expect(hist.rows.map((x) => x["tipo"])).toEqual(["gravada"]);
    // Abastecer de novo: o pedido já não está pronto; o estoque não mexe.
    expect((await chamar("POST", "/producao/pedidos/pp-abast-1/abastecer", { reais: { [pao]: 58, [bolo]: 10 }, conferenteId: "pessoa-a" })).json().title).toMatch(/ainda não está pronto/);
    expect((await compras()).versao).toBe(depois.versao);
    // Na loja: outra pessoa confere só a curva A (o pão).
    const naLoja = (await chamar("GET", "/producao/abastecimento")).json().data.naLoja[0];
    expect(naLoja.itens.map((i: { conferirNaLoja: boolean }) => i.conferirNaLoja)).toEqual([true, false]);
    expect((await chamar("POST", "/producao/pedidos/pp-abast-1/conferir-loja", { recebidos: { [pao]: 58 }, conferenteId: "pessoa-a" })).json().title).toMatch(/outra pessoa/);
    const c = await chamar("POST", "/producao/pedidos/pp-abast-1/conferir-loja", { recebidos: { [pao]: 57 }, conferenteId: "pessoa-b" });
    expect([c.statusCode, c.json().data?.status]).toEqual([200, "abastecido"]);
    // Fechar: sobra + descarte não passam do que chegou; a sobra do pão volta ao saldo; o descarte só fica registrado.
    expect((await chamar("POST", "/producao/pedidos/pp-abast-1/fechar", { valores: { [pao]: { sobra: 50, descarte: 10 } } })).json().title).toMatch(/não podem passar/);
    const f = await chamar("POST", "/producao/pedidos/pp-abast-1/fechar", { valores: { [pao]: { sobra: 5, descarte: 2 }, [bolo]: { sobra: 1, descarte: 0 } } });
    expect(f.statusCode, f.body).toBe(200);
    const fim = await compras();
    expect(fim.doc.produtos.find((p) => p.id === pao)?.saldo).toBe(47);
    expect(fim.doc.movimentos.map((m) => [m.tipo, m.produtoId, m.entrada])).toEqual([["saida_abastecimento", pao, -58], ["sobra_retorno", pao, 5]]);
    expect((await chamar("POST", "/producao/pedidos/pp-abast-1/fechar", { valores: {} })).statusCode).toBe(400);
    const p = (await chamar("GET", "/producao/pedidos")).json().data.pedidos[0];
    expect([p.status, p.conferenteId, p.conferenteLojaId, p.conferirSo, p.itens[0].real, p.itens[0].recebido, p.itens[0].sobra, p.itens[1].recebido, Boolean(p.fechadoEm)]).toEqual([
      "abastecido", "pessoa-a", "pessoa-b", "curva", 58, 57, 5, 10, true
    ]);
    expect((await chamar("GET", "/producao/abastecimento")).json().data.fechados.map((x: { numero: number }) => x.numero)).toEqual([1]);
  });

  it("quem só vê a produção não abastece", async () => {
    const { chamar, admin, pao, bolo } = await loja();
    const pessoa = await criarConta("usuario", admin.empresaNome);
    await chamar("PUT", `/usuarios/${pessoa.usuarioId}/acessos`, { excecoes: { producao_visualizar: true, producao_lancar: false } });
    const s = await entrar(app, pessoa.email, pessoa.senha);
    const r = await app.inject({ method: "POST", url: "/api/producao/pedidos/pp-abast-1/abastecer", headers: comSessao(s.cookie), payload: { reais: { [pao]: 1, [bolo]: 1 }, conferenteId: "x" } });
    expect(r.statusCode).toBe(403);
    const v = await app.inject({ method: "GET", url: "/api/producao/abastecimento", headers: comSessao(s.cookie) });
    expect([v.statusCode, v.json().data.podeLancar]).toEqual([200, false]);
  });
});
