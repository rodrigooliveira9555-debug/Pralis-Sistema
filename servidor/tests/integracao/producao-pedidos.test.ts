import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// P-97, entrega 6, parte 1 (0087): agendamentos, pedidos e ordens da Produção em tabelas. A cópia única do documento, o lote (tudo ou
// nada), a versão, o número dado pelo servidor e quem pode. Dados 100% fictícios.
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

type Metodo = "GET" | "POST";
const chamar = (cookie: string, method: Metodo, url: string, payload?: unknown) =>
  app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });

async function empresa(documentos: Record<string, unknown> = {}) {
  const conta = await criarConta("administrador");
  const { cookie } = await entrar(app, conta.email, conta.senha);
  const itens = Object.entries(documentos).map(([chave, v]) => ({ chave, valor: JSON.stringify(v) }));
  if (itens.length) await chamar(cookie, "POST", "/documentos/importacao", { itens });
  for (const [id, nome] of [["p-pao", "Pão de sal"], ["p-bolo", "Bolo de fubá"]]) {
    await pool.query(
      `INSERT INTO produtos (empresa_id, id, codigo_interno, nome, descricao, tipo, status, origem, papel_producao, situacao_ficha)
       VALUES ($1,$2,$2,$3,$3,'transformacao','ativo','fabricado','final','pendente')`,
      [conta.empresaId, id, nome]
    );
  }
  return { cookie, conta };
}

// A agenda tem UMA data só (16/12/2026, já virou a ocorrência ocp-1): ler os pedidos gera sozinho o pedido de toda data que já chegou,
// e uma agenda diária sem fim ganhava, a cada dia às 18:00 de Brasília, um pedido novo que o teste não espera (falhou em 17/12/2026).
const agenda = (extra: Record<string, unknown> = {}) => ({
  id: "agp-1", status: "ativa", produtoIds: ["p-pao"], quantidades: { "p-pao": 30 }, inicio: "2026-12-16", hora: "18:00",
  regra: { tipo: "diaria" }, termino: { tipo: "vezes", vezes: 1 }, excecoes: {}, janelaDe: "06:00", janelaAte: "08:00", entrega: "seguinte",
  responsavelId: "", unidadeId: "", criadaEm: "2026-12-15T10:00:00.000Z", ...extra
});
const pedido = (extra: Record<string, unknown> = {}) => ({
  id: "pp-1", numero: 1, origem: "extra", status: "rascunho", dataEntrega: "2026-12-16", janelaDe: "06:00", janelaAte: "08:00",
  responsavelId: "", unidadeId: "", itens: [{ produtoId: "p-pao", quantidade: 30 }], eventos: [], criadoEm: "2026-12-15T10:00:00.000Z", ...extra
});
const ordem = (extra: Record<string, unknown> = {}) => ({
  id: "op-1", numero: 1, pedidoId: "pp-1", origem: "pedido", aprovadoPor: null, produtoId: "p-pao", fichaId: null, quantidade: 30,
  dataEntrega: "2026-12-16", janelaDe: "06:00", janelaAte: "08:00", status: "ativa", localProducaoId: "", unidadeId: "", tratamento: "",
  criadaEm: "2026-12-15T10:05:00.000Z",
  etapas: [
    { etapaId: "e1", numero: 1, processo: "Misturar", parte: "", localId: "", instrucao: "", ingredientes: [{ produtoId: "p-farinha", quantidade: 3, unidade: "KG" }], kg: 3, lotes: 1, tempo: 12, tempoEquipe: 12, recursos: [], inicio: null, fim: null, responsavelId: null },
    { etapaId: "e2", numero: 2, processo: "Assar", parte: "", localId: "", instrucao: "", ingredientes: [], kg: 3, lotes: 2, tempo: 36, tempoEquipe: 8, recursos: [], inicio: null, fim: null, responsavelId: null }
  ],
  ...extra
});
const lote = (cookie: string, corpo: Record<string, unknown>) => chamar(cookie, "POST", "/producao/pedidos/lote", corpo);
const ler = async (cookie: string) => (await chamar(cookie, "GET", "/producao/pedidos")).json().data;

describe("pedidos de produção: a cópia única do documento antigo", () => {
  it("traz agenda, ocorrência, pedido e ordem como estavam; número repetido ganha o próximo; produto que não existe fica fora; uma vez só", async () => {
    const producao = {
      versao: 1,
      agendas: [agenda()],
      ocorrencias: [{ id: "ocp-1", agendaId: "agp-1", previsto: "2026-12-16T18:00", data: "2026-12-16", hora: "18:00", pedidoId: "pp-1", criadaEm: "2026-12-16T18:01:00.000Z" }],
      pedidos: [
        pedido({ origem: "agendamento", agendaId: "agp-1", itens: [{ produtoId: "p-pao", quantidade: 30 }, { produtoId: "p-sumiu", quantidade: 5 }] }),
        pedido({ id: "pp-2", numero: 1, status: "enviado", itens: [{ produtoId: "p-bolo", quantidade: 2, doEstoque: 0, produzir: 2, comEstoque: false, conferencia: "nenhuma", localProducaoId: "", tratamento: "" }] })
      ],
      ordens: [ordem(), ordem({ id: "op-2", numero: 1, pedidoId: "pp-2", produtoId: "p-bolo", quantidade: 2 }), ordem({ id: "op-3", numero: 3, produtoId: "p-sumiu" })]
    };
    const { cookie } = await empresa({ "cicluz-producao-v1": producao });
    const r = await ler(cookie);
    expect(r.podeLancar).toBe(true);
    expect(r.agendas.map((a: { id: string; versao: number; quantidades: unknown }) => [a.id, a.versao, a.quantidades])).toEqual([["agp-1", 1, { "p-pao": 30 }]]);
    expect(r.ocorrencias.map((o: { id: string; pedidoId: string }) => [o.id, o.pedidoId])).toEqual([["ocp-1", "pp-1"]]);
    expect(r.pedidos.map((p: { id: string; numero: number; itens: { produtoId: string }[] }) => [p.id, p.numero, p.itens.map((i) => i.produtoId)])).toEqual([
      ["pp-1", 1, ["p-pao"]],
      ["pp-2", 2, ["p-bolo"]]
    ]);
    expect(r.ordens.map((o: { id: string; numero: number; pedidoId: string }) => [o.id, o.numero, o.pedidoId])).toEqual([
      ["op-1", 1, "pp-1"],
      ["op-2", 2, "pp-2"]
    ]);
    const op1 = r.ordens[0];
    expect([op1.quantidade, op1.etapas.length, op1.etapas[1].tempo, op1.etapas[0].ingredientes[0].quantidade, op1.etapas[0].inicio]).toEqual([30, 2, 36, 3, null]);
    expect(r.pedidos[1].itens[0]).toMatchObject({ produtoId: "p-bolo", quantidade: 2, produzir: 2, comEstoque: false, conferencia: "nenhuma" });
    // O documento muda depois: a cópia não roda de novo.
    await chamar(cookie, "POST", "/documentos/importacao", { itens: [{ chave: "cicluz-producao-v1", valor: JSON.stringify({ ...producao, pedidos: [] }) }] });
    expect((await ler(cookie)).pedidos).toHaveLength(2);
  });
});

describe("pedidos de produção: o lote", () => {
  it("grava agenda, pedido e ordem; a versão sobe; versão velha recusa o lote inteiro (nada grava)", async () => {
    const { cookie } = await empresa();
    // A agenda começa num futuro distante: ler os pedidos não gera sozinho o pedido agendado (o teste fica igual em qualquer dia).
    const r1 = await lote(cookie, { agendas: [{ registro: agenda({ inicio: "2099-01-05" }), versao: null }], pedidos: [{ registro: pedido(), versao: null }] });
    expect(r1.statusCode).toBe(200);
    expect(r1.json().data).toEqual({ agendas: [{ id: "agp-1", versao: 1 }], pedidos: [{ id: "pp-1", versao: 1, numero: 1 }], ordens: [] });
    // Enviar: o pedido muda e a ordem nasce no mesmo lote.
    const enviado = pedido({ status: "enviado", enviadoEm: "2026-12-15T11:00:00.000Z", itens: [{ produtoId: "p-pao", quantidade: 30, doEstoque: 0, produzir: 30 }] });
    const r2 = await lote(cookie, { pedidos: [{ registro: enviado, versao: 1 }], ordens: [{ registro: ordem(), versao: null }] });
    expect(r2.json().data.pedidos).toEqual([{ id: "pp-1", versao: 2, numero: 1 }]);
    // Outro aparelho com a versão velha: nada grava (nem a ordem nova do mesmo lote).
    const r3 = await lote(cookie, { pedidos: [{ registro: pedido({ status: "cancelado" }), versao: 1 }], ordens: [{ registro: ordem({ id: "op-9", numero: 9 }), versao: null }] });
    expect([r3.statusCode, r3.json().error?.code ?? r3.json().code]).toEqual([409, "PEDIDO_MUDOU"]);
    const agora = await ler(cookie);
    expect(agora.pedidos.map((p: { status: string; versao: number }) => [p.status, p.versao])).toEqual([["enviado", 2]]);
    expect(agora.ordens.map((o: { id: string }) => o.id)).toEqual(["op-1"]);
    // Marcar a etapa: início e fim voltam como ISO.
    const marcada = { ...ordem(), etapas: ordem().etapas.map((e) => (e.numero === 1 ? { ...e, inicio: "2026-12-16T05:00:00.000Z", fim: "2026-12-16T05:12:00.000Z" } : e)) };
    expect((await lote(cookie, { ordens: [{ registro: marcada, versao: 1 }] })).json().data.ordens).toEqual([{ id: "op-1", versao: 2, numero: 1 }]);
    expect((await ler(cookie)).ordens[0].etapas[0]).toMatchObject({ inicio: "2026-12-16T05:00:00.000Z", fim: "2026-12-16T05:12:00.000Z" });
  });

  it("o número que já é de outro pedido troca pelo próximo livre (dois aparelhos)", async () => {
    const { cookie } = await empresa();
    await lote(cookie, { pedidos: [{ registro: pedido(), versao: null }] });
    const r = await lote(cookie, { pedidos: [{ registro: pedido({ id: "pp-2", numero: 1 }), versao: null }] });
    expect(r.json().data.pedidos).toEqual([{ id: "pp-2", versao: 1, numero: 2 }]);
  });

  it("um pedido por estoque de horário e dia; a mesma data da agenda não vira dois pedidos", async () => {
    const { cookie } = await empresa();
    const doEstoque = (id: string) => pedido({ id, origem: "estoque_horario", estoqueHorarioId: "eh-manha", estoqueHorarioNome: "Manhã", horarioLimite: "05:00" });
    expect((await lote(cookie, { pedidos: [{ registro: doEstoque("pp-a"), versao: null }] })).statusCode).toBe(200);
    expect((await lote(cookie, { pedidos: [{ registro: doEstoque("pp-b"), versao: null }] })).statusCode).toBe(409);
    await lote(cookie, { agendas: [{ registro: agenda(), versao: null }] });
    const oc = (id: string) => ({ id, agendaId: "agp-1", previsto: "2026-12-16T18:00", data: "2026-12-16", hora: "18:00", pedidoId: id });
    expect((await lote(cookie, { ocorrencias: [oc("ocp-1")] })).statusCode).toBe(200);
    // O mesmo id de novo (a resposta se perdeu e a tela mandou de novo): não muda nada.
    expect((await lote(cookie, { ocorrencias: [oc("ocp-1")] })).statusCode).toBe(200);
    const r = await lote(cookie, { pedidos: [{ registro: pedido({ id: "pp-c", numero: 7 }), versao: null }], ocorrencias: [oc("ocp-2")] });
    expect(r.statusCode).toBe(409);
    expect((await ler(cookie)).pedidos.map((p: { id: string }) => p.id)).toEqual(["pp-a"]);
  });

  it("recusa produto ou ficha que não existe, produto repetido no pedido e quantidade negativa", async () => {
    const { cookie } = await empresa();
    expect((await lote(cookie, { pedidos: [{ registro: pedido({ itens: [{ produtoId: "p-nao-existe", quantidade: 1 }] }), versao: null }] })).statusCode).toBe(400);
    expect((await lote(cookie, { pedidos: [{ registro: pedido({ itens: [{ produtoId: "p-pao", quantidade: 1 }, { produtoId: "p-pao", quantidade: 2 }] }), versao: null }] })).statusCode).toBe(400);
    expect((await lote(cookie, { pedidos: [{ registro: pedido({ itens: [{ produtoId: "p-pao", quantidade: -1 }] }), versao: null }] })).statusCode).toBe(400);
    await lote(cookie, { pedidos: [{ registro: pedido(), versao: null }] });
    expect((await lote(cookie, { ordens: [{ registro: ordem({ fichaId: "ft-nao-existe" }), versao: null }] })).statusCode).toBe(400);
    expect((await ler(cookie)).ordens).toEqual([]);
  });

  it("quem só vê a produção lê mas não grava (lançar pedido e ordem); outra empresa não vê", async () => {
    const { cookie, conta } = await empresa();
    await lote(cookie, { pedidos: [{ registro: pedido(), versao: null }] });
    const semAcesso = await criarConta("usuario", conta.empresaNome);
    // Pela tela Permissões: só "Ver a produção" (sem "Lançar pedido e ordem de produção").
    const excecao = await app.inject({ method: "PUT", url: `/api/usuarios/${semAcesso.usuarioId}/acessos`, headers: comSessao(cookie), payload: { excecoes: { producao_visualizar: true, producao_lancar: false } } });
    expect(excecao.statusCode).toBe(200);
    const s = await entrar(app, semAcesso.email, semAcesso.senha);
    const lido = (await chamar(s.cookie, "GET", "/producao/pedidos")).json().data;
    expect([lido.pedidos.length, lido.podeLancar]).toEqual([1, false]);
    expect((await lote(s.cookie, { pedidos: [{ registro: pedido({ id: "pp-x", numero: 5 }), versao: null }] })).statusCode).toBe(403);
    const outra = await empresa();
    expect((await ler(outra.cookie)).pedidos).toEqual([]);
  });
});
