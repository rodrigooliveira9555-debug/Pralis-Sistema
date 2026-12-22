import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// MER - Pedidos a Receber (migração para React, entrega 16; sem migration: o servidor grava no documento do Compras). Dados 100% fictícios.
let app: FastifyInstance;
beforeAll(async () => {
  app = await criarApp();
});
afterAll(async () => {
  await app.close();
  const { pool } = await import("../../api/src/banco/conexao.ts");
  await pool.end();
});

type Metodo = "GET" | "POST" | "PATCH";
const chamar = (cookie: string, method: Metodo, url: string, payload?: unknown) =>
  app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });

const ONTEM = new Date(Date.now() - 86400000).toISOString();
const item = (id: string, produtoId: string, pedida: number) => ({ id, produtoId, solicitada: pedida, pedida, recebida: 0, devolvida: 0, pendente: pedida, custo: 7.5, modo: "manual" });
const pedido = (id: string, numero: number, itens: unknown[]) => ({
  id,
  numero,
  tipo: "rodada",
  origem: "agendamento",
  rodadaId: "rod-t",
  fornecedorId: "f-a",
  status: "confirmado",
  itens,
  eventos: [{ em: ONTEM, status: "confirmado", quem: "Cotação", obs: "" }],
  criadoEm: ONTEM
});
/** Documento do Compras de uma empresa que ainda não levou o catálogo ao servidor (os produtos completos no documento). */
const COMPRAS = () => ({
  versao: 1,
  produtos: [
    { id: "p-refri-t", descricao: "REFRIGERANTE TESTE", status: "ativo", liberadoCompra: true, unidade: "UN", embalagem: "FD", qtdEmbalagem: 6, medidaCompra: "UN", grupoId: "g3", saldo: 18 },
    { id: "p-agua-t", descricao: "AGUA TESTE", status: "ativo", liberadoCompra: true, unidade: "UN", grupoId: "g3", saldo: 5 }
  ],
  fornecedores: [{ id: "f-a", nome: "FORNECEDOR A TESTE", situacao: "ativo", whatsapp: "(11) 90000-0001" }],
  movimentos: [],
  pedidos: [pedido("ped-1", 41, [item("pi-1", "p-refri-t", 18), item("pi-2", "p-agua-t", 10)]), pedido("ped-2", 42, [item("pi-3", "p-agua-t", 6)])]
});
async function empresa(compras: Record<string, unknown> | null = COMPRAS()) {
  const conta = await criarConta("administrador");
  const { cookie } = await entrar(app, conta.email, conta.senha);
  if (compras) {
    const imp = await chamar(cookie, "POST", "/documentos/importacao", { itens: [{ chave: "cicluz-compras-v1", valor: JSON.stringify(compras) }] });
    expect(imp.statusCode, imp.body).toBeLessThan(300);
  }
  return { cookie, conta };
}
type Doc = {
  produtos: { id: string; saldo: number }[];
  movimentos: { produtoId: string; tipo: string; entrada: number; conferente: string; pedidoId: string; unidadeRecebida?: string; quantidadeRecebida?: number }[];
  pedidos: { id: string; status: string; itens: { pendente: number; devolvida: number }[]; eventos: { quem: string; status: string; obs: string }[] }[];
};
const docDe = async (cookie: string) => {
  const d = (await chamar(cookie, "GET", "/documentos?chaves=cicluz-compras-v1")).json().data.documentos[0];
  return { versao: d.versao as number, doc: JSON.parse(d.valor) as Doc };
};
type Resposta = { pedidos: { id: string; numero: number; fornecedor: string; status: string; itens: { descricao: string; pedidaNaForma: string; unidades: unknown[] }[] }[]; podeReceber: boolean };
const lista = async (cookie: string) => (await chamar(cookie, "GET", "/compras/pedidos-receber")).json().data as Resposta;
const vazio = { recebido: 0, devolvido: 0, motivo: "" };

describe("pedidos a receber: o servidor grava no documento do Compras", () => {
  it("lista; as recusas viram 400 sem gravar; receber sobe o saldo e grava o extrato com quem conferiu; cancelar", async () => {
    const { cookie } = await empresa();
    const r = await lista(cookie);
    expect(r.podeReceber).toBe(true);
    expect(r.pedidos.map((p) => [p.numero, p.fornecedor, p.status])).toEqual([
      [41, "FORNECEDOR A TESTE", "confirmado"],
      [42, "FORNECEDOR A TESTE", "confirmado"]
    ]);
    expect(r.pedidos[0]!.itens[0]).toMatchObject({ descricao: "REFRIGERANTE TESTE", pedidaNaForma: "18 UN", unidades: [{ unidade: "FD", fator: 6 }] });
    const v = (await docDe(cookie)).versao;
    for (const [entrada, titulo] of [
      [{}, "Informe ao menos uma quantidade recebida ou devolvida."],
      [{ "pi-1": { ...vazio, recebido: 19 } }, "Recebido + devolvido passa do que falta em um item."],
      [{ "pi-1": { ...vazio, devolvido: 1 } }, "Informe o motivo da devolução."]
    ] as const) {
      const x = await chamar(cookie, "POST", "/compras/pedidos-receber/ped-1/receber", { entrada, observacao: "" });
      expect([x.statusCode, x.json().title]).toEqual([400, titulo]);
    }
    expect((await chamar(cookie, "POST", "/compras/pedidos-receber/ped-1/receber", { entrada: { "pi-1": { ...vazio, recebido: -1 } } })).statusCode).toBe(400);
    expect((await docDe(cookie)).versao).toBe(v);

    const ok = await chamar(cookie, "POST", "/compras/pedidos-receber/ped-1/receber", {
      entrada: { "pi-1": { ...vazio, recebido: 12, unidade: "FD", quantidadeNaUnidade: 2 }, "pi-2": { recebido: 9, devolvido: 1, motivo: "Avariado" } },
      observacao: "Chegou de manhã"
    });
    expect(ok.statusCode, ok.body).toBe(200);
    expect(ok.json().data.status).toBe("recebido_parcial");
    const { doc } = await docDe(cookie);
    expect(doc.produtos.map((p) => [p.id, p.saldo])).toEqual([
      ["p-refri-t", 30],
      ["p-agua-t", 14]
    ]);
    expect(doc.movimentos.map((m) => [m.produtoId, m.tipo, m.entrada, m.conferente, m.pedidoId, m.unidadeRecebida ?? "", m.quantidadeRecebida ?? null])).toEqual([
      ["p-refri-t", "recebimento_compra", 12, "Pessoa de Teste", "ped-1", "FD", 2],
      ["p-agua-t", "recebimento_compra", 9, "Pessoa de Teste", "ped-1", "", null]
    ]);
    expect(doc.pedidos[0]!.itens.map((i) => [i.pendente, i.devolvida])).toEqual([
      [6, 0],
      [0, 1]
    ]);
    expect(doc.pedidos[0]!.eventos.at(-1)).toMatchObject({ status: "recebido_parcial", quem: "Pessoa de Teste", obs: "Chegou de manhã" });
    // O extrato do estoque mostra a entrada do pedido.
    const ext = (await chamar(cookie, "GET", "/compras/estoque/extrato?produtoId=p-refri-t")).json().data as { movimentos: { origem: string; entrada: number }[] };
    expect(ext.movimentos).toContainEqual(expect.objectContaining({ origem: "pedido nº 41", entrada: 12 }));

    const c = await chamar(cookie, "POST", "/compras/pedidos-receber/ped-2/cancelar");
    expect(c.statusCode, c.body).toBe(200);
    const depois = (await docDe(cookie)).doc.pedidos[1]!;
    expect([depois.status, depois.eventos.at(-1)?.quem]).toEqual(["cancelado", "Pessoa de Teste"]);
    const outra = await chamar(cookie, "POST", "/compras/pedidos-receber/ped-2/cancelar");
    expect([outra.statusCode, outra.json().title]).toEqual([400, "Este pedido não pode ser cancelado."]);
    const sumiu = await chamar(cookie, "POST", "/compras/pedidos-receber/nao-existe/receber", { entrada: { x: { ...vazio, recebido: 1 } } });
    expect([sumiu.statusCode, sumiu.json().title]).toEqual([400, "Pedido não encontrado."]);
  });

  it("cada empresa vê só o seu; quem só vê compras lê e não recebe; sem documento, 409; sem login, 401", async () => {
    const a = await empresa();
    const b = await empresa(null);
    expect(await lista(b.cookie)).toEqual({ pedidos: [], podeReceber: true });
    expect((await chamar(b.cookie, "POST", "/compras/pedidos-receber/ped-1/receber", { entrada: { "pi-1": { ...vazio, recebido: 1 } } })).statusCode).toBe(409);
    const cargo = (await chamar(a.cookie, "POST", "/cargos-acesso", { nome: "Só ver compras", permissoes: ["compras_visualizar"] })).json().data;
    const consulta = await criarConta("usuario", a.conta.empresaNome);
    await chamar(a.cookie, "PATCH", `/usuarios/${consulta.usuarioId}`, { cargos: [cargo.id] });
    const { cookie: c } = await entrar(app, consulta.email, consulta.senha);
    const lida = await lista(c);
    expect([lida.podeReceber, lida.pedidos.length]).toEqual([false, 2]);
    expect((await chamar(c, "POST", "/compras/pedidos-receber/ped-1/receber", { entrada: { "pi-1": { ...vazio, recebido: 1 } } })).statusCode).toBe(403);
    expect((await chamar(c, "POST", "/compras/pedidos-receber/ped-2/cancelar")).statusCode).toBe(403);
    const outroCargo = (await chamar(a.cookie, "POST", "/cargos-acesso", { nome: "Só lançamentos", permissoes: ["lancamentos_visualizar"] })).json().data;
    const semNada = await criarConta("usuario", a.conta.empresaNome);
    await chamar(a.cookie, "PATCH", `/usuarios/${semNada.usuarioId}`, { cargos: [outroCargo.id] });
    const { cookie: s } = await entrar(app, semNada.email, semNada.senha);
    expect((await chamar(s, "GET", "/compras/pedidos-receber")).statusCode).toBe(403);
    expect((await app.inject({ method: "GET", url: "/api/compras/pedidos-receber" })).statusCode).toBe(401);
  });
});
