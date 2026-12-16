import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { agoraDaLoja, gerarPedidosAgendados } from "../../api/src/producao/agendas.service.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";
import { criarFabricado } from "./fabricado.ts";

// MER - Agenda de Produção (P-97, entrega 6, parte 3): o agendamento no servidor (regras do Como se pede), a geração dos pedidos quando a
// data e a hora da loja chegam (uma vez só), editar a partir de uma data, excluir uma data e encerrar. Dados 100% fictícios.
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

async function cozinha() {
  const admin = await criarConta("administrador");
  const { cookie } = await entrar(app, admin.email, admin.senha);
  const chamar = (method: "GET" | "POST" | "PUT", url: string, payload?: unknown) =>
    app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
  await chamar("POST", "/documentos/importacao", { itens: [{ chave: "cicluz-financial-hierarchy-v1", valor: JSON.stringify(GRUPOS) }] });
  // A Agenda da empresa já está no servidor (como a transferência deixa): a tarefa do pedido entra nela.
  await pool.query(`INSERT INTO agenda_estado (empresa_id) VALUES ($1)`, [admin.empresaId]);
  const bem = (id: string, extra: Record<string, unknown>) =>
    chamar("POST", "/patrimonio/bens", { id, numero: null, nome: id, categoria: "MAC", situacao: "ativo", localId: null, processoIds: [], utensilioIds: [], dados: {}, ...extra });
  await bem("bem-6060", { categoria: "UTS", nome: "ASSADEIRA 70X60" });
  await bem("bem-forno", {
    nome: "FORNO TURBO", processoIds: ["proc-assar"], utensilioIds: ["bem-6060"],
    dados: { energia: "gas", consumoGas: { valor: 1, unidade: "kg/h" }, ciclos: [{ id: "c1", tipo: "discreto", unidade: "UTS", utensilioId: "bem-6060", minimo: 2, maximo: 8, tempoMin: 25, tempoPor: "ciclo" }] }
  });
  const pao = (await criarFabricado(chamar, {
    nome: "Pão de sal", papel: "final", processoId: "proc-assar", equipamentoId: "bem-forno", utensilios: [{ utensilioId: "bem-6060", quantidade: 30 }],
    minimo: 30, utensilioPadraoId: "bem-6060", multiplo: true, maximo: 600, modelo: "direto", modoEstoque: null, estoqueMin: null, estoqueMax: null
  })).r.json().data;
  const perfil = (await chamar("GET", "/sessao")).json().data.perfil;
  return { chamar, admin, pao: pao.id as string, perfil };
}
const agenda = (produtoId: string, extra: Record<string, unknown> = {}) => ({
  produtoIds: [produtoId], quantidades: { [produtoId]: 60 }, inicio: "2030-01-07", hora: "18:00", regra: { tipo: "diaria" }, termino: { tipo: "nunca" },
  janelaDe: "06:00", janelaAte: "08:00", entrega: "seguinte", responsavelId: "", unidadeId: "", ...extra
});

describe("agenda de produção", () => {
  it("agenda pelas regras do Como se pede; recusa o que a Ficha não deixa", async () => {
    const { chamar, admin, pao } = await cozinha();
    expect((await chamar("POST", "/producao/agendas", agenda(pao, { responsavelId: admin.usuarioId, quantidades: { [pao]: 45 } }))).json().title).toMatch(/múltiplo|30/i);
    expect((await chamar("POST", "/producao/agendas", agenda("p-nao-existe", { responsavelId: admin.usuarioId }))).statusCode).toBe(400);
    expect((await chamar("POST", "/producao/agendas", agenda(pao, { responsavelId: admin.usuarioId, inicio: "2020-01-01" }))).json().title).toMatch(/passado/);
    expect((await chamar("POST", "/producao/agendas", agenda(pao, { responsavelId: admin.usuarioId, janelaAte: "05:00" }))).json().title).toMatch(/janela/);
    const r = await chamar("POST", "/producao/agendas", agenda(pao, { responsavelId: admin.usuarioId }));
    expect(r.statusCode).toBe(201);
    const lido = (await chamar("GET", "/producao/agendas")).json().data;
    expect(lido.podeAgendar).toBe(true);
    expect(lido.agendas.map((a: { id: string; resumo: string; proximas: { data: string }[] }) => [a.id, a.resumo, a.proximas[0]?.data])).toEqual([[r.json().data.id, "Todo dia", "2030-01-07"]]);
    expect(lido.regras.some((x: { produtoId: string }) => x.produtoId === pao)).toBe(true);
  });

  it("a data que chega (hora da loja) vira pedido uma vez só, com a tarefa na Agenda de quem pede", async () => {
    const { chamar, admin, pao, perfil } = await cozinha();
    const id = (await chamar("POST", "/producao/agendas", agenda(pao, { responsavelId: admin.usuarioId }))).json().data.id;
    // 07/01/2030 às 18:30 em São Paulo (21:30 UTC): a data de 07/01 às 18:00 chegou; a de 08/01 ainda não.
    const quando = new Date("2030-01-07T21:30:00Z");
    expect(agoraDaLoja(quando)).toEqual({ data: "2030-01-07", hora: "18:30" });
    expect(await gerarPedidosAgendados(perfil, quando)).toBe(1);
    expect(await gerarPedidosAgendados(perfil, quando)).toBe(0);
    const pedidos = (await chamar("GET", "/producao/pedidos")).json().data.pedidos.filter((p: { agendaId: string }) => p.agendaId === id);
    expect(pedidos.map((p: { status: string; dataEntrega: string; janelaDe: string; itens: { produtoId: string; quantidade: number }[] }) => [p.status, p.dataEntrega, p.janelaDe, p.itens])).toEqual([
      ["rascunho", "2030-01-08", "06:00", [{ produtoId: pao, quantidade: 60 }]]
    ]);
    const tarefas = await pool.query(`SELECT titulo, to_char(data, 'YYYY-MM-DD') AS data FROM agenda_compromissos WHERE empresa_id = $1 AND vinculo_ref = $2`, [admin.empresaId, "producao:pp:" + pedidos[0].id]);
    expect(tarefas.rows.map((t) => [t["titulo"], t["data"]])).toEqual([["Fazer o pedido de produção nº " + pedidos[0].numero, "2030-01-07"]]);
    // Antes da hora (17:59), nada.
    const outra = await cozinha();
    await outra.chamar("POST", "/producao/agendas", agenda(outra.pao, { responsavelId: outra.admin.usuarioId }));
    expect(await gerarPedidosAgendados(outra.perfil, new Date("2030-01-07T20:59:00Z"))).toBe(0);
  });

  it("excluir uma data, gerar agora (simulação), editar a partir de uma data e encerrar", async () => {
    const { chamar, admin, pao } = await cozinha();
    const id = (await chamar("POST", "/producao/agendas", agenda(pao, { responsavelId: admin.usuarioId }))).json().data.id;
    const ler = async () => (await chamar("GET", "/producao/agendas")).json().data.agendas as { id: string; versao: number; proximas: { previsto: string }[]; inicio: string; serieAnteriorId?: string; termino?: { data?: string } }[];
    let a = (await ler())[0]!;
    expect((await chamar("POST", `/producao/agendas/${id}/cancelar-data`, { previsto: "2030-01-07", versao: a.versao })).statusCode).toBe(200);
    a = (await ler())[0]!;
    expect(a.proximas[0]!.previsto).toBe("2030-01-08");
    // Versão velha: recusa.
    expect((await chamar("POST", `/producao/agendas/${id}/cancelar-data`, { previsto: "2030-01-09", versao: 1 })).statusCode).toBe(409);
    expect((await chamar("POST", `/producao/agendas/${id}/gerar`, { previsto: "2030-01-08" })).json().data).toEqual({ criados: 1 });
    expect((await chamar("POST", `/producao/agendas/${id}/cancelar-data`, { previsto: "2030-01-08", versao: a.versao })).json().code).toBe("DATA_JA_PEDIDA");
    // Editar a partir de 10/01: a série antiga termina em 09/01 e uma nova continua (janela nova).
    const novo = (await chamar("PUT", `/producao/agendas/${id}`, { ...agenda(pao, { responsavelId: admin.usuarioId, janelaDe: "07:00", janelaAte: "09:00" }), versao: a.versao, aPartirDe: "2030-01-10" })).json().data.id;
    expect(novo).not.toBe(id);
    const depois = await ler();
    expect(depois.map((x) => [x.id === novo ? "nova" : "antiga", x.inicio, x.serieAnteriorId ?? null, x.termino?.data ?? null])).toEqual([
      ["antiga", "2030-01-07", null, "2030-01-09"],
      ["nova", "2030-01-10", id, null]
    ]);
    const nova = depois.find((x) => x.id === novo)!;
    expect((await chamar("POST", `/producao/agendas/${novo}/encerrar`, { versao: nova.versao })).statusCode).toBe(200);
    expect((await ler()).map((x) => x.id)).toEqual([id]);
  });

  it("quem só vê a produção vê a agenda mas não agenda", async () => {
    const { chamar, admin, pao } = await cozinha();
    await chamar("POST", "/producao/agendas", agenda(pao, { responsavelId: admin.usuarioId }));
    const pessoa = await criarConta("usuario", admin.empresaNome);
    await chamar("PUT", `/usuarios/${pessoa.usuarioId}/acessos`, { excecoes: { producao_visualizar: true, producao_lancar: false } });
    const s = await entrar(app, pessoa.email, pessoa.senha);
    const so = (method: "GET" | "POST", url: string, payload?: unknown) => app.inject({ method, url: "/api" + url, headers: comSessao(s.cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
    const lido = (await so("GET", "/producao/agendas")).json().data;
    expect([lido.agendas.length, lido.podeAgendar]).toEqual([1, false]);
    expect((await so("POST", "/producao/agendas", agenda(pao, { responsavelId: pessoa.usuarioId }))).statusCode).toBe(403);
  });
});

