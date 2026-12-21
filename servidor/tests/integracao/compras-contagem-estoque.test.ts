import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// MER - Contagem de Estoque e MER - Grupo Mercadorias (migração para React, entrega 13; sem migration: o servidor grava no documento do
// Compras). Dados 100% fictícios.
let app: FastifyInstance;
beforeAll(async () => {
  app = await criarApp();
});
afterAll(async () => {
  await app.close();
  const { pool } = await import("../../api/src/banco/conexao.ts");
  await pool.end();
});

type Metodo = "GET" | "POST" | "PUT" | "PATCH";
const chamar = (cookie: string, method: Metodo, url: string, payload?: unknown) =>
  app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
const HOJE = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const AMANHA = new Date(Date.parse(HOJE + "T12:00:00Z") + 86400000).toISOString().slice(0, 10);

/** Documento do Compras de uma empresa que ainda não levou o catálogo ao servidor (os produtos completos no documento). */
const COMPRAS = () => ({
  versao: 1,
  produtos: [
    { id: "p-coca", descricao: "REFRIGERANTE TESTE", status: "ativo", unidade: "UN", grupoId: "g3", subgrupoId: "g3s0", setorEstoque: "BEBIDAS", localVenda1: "Geladeira", custo: 49.2, qtdEmbalagem: 6, estoqueMin: 20, estoqueMax: 40, saldo: 18, vendas3m: 100 },
    { id: "p-agua", descricao: "AGUA TESTE", status: "ativo", unidade: "UN", grupoId: "g3", subgrupoId: "g3s0", setorEstoque: "Bebidas", localVenda1: "Geladeira", custo: 12, qtdEmbalagem: 12, saldo: 5 },
    { id: "p-pao", descricao: "PAO TESTE", status: "ativo", unidade: "UN", grupoId: "g1", localVenda1: "Balcão", custo: 1, estoqueMin: 5, estoqueMax: 50, saldo: 30 },
    { id: "p-velho", descricao: "PRODUTO VELHO", status: "inativo", unidade: "UN", grupoId: "g3", subgrupoId: "g3s0", saldo: 2 }
  ],
  pedidos: [{ id: "ped-1", numero: 41 }],
  movimentos: [
    { id: "m-1", em: "2026-12-02T10:00:00.000Z", produtoId: "p-coca", tipo: "recebimento_compra", pedidoId: "ped-1", entrada: 12, saldoAnterior: 6, saldoPosterior: 18, conferente: "Recebedor Teste" },
    { id: "m-2", em: "2026-12-03T10:00:00.000Z", produtoId: "p-pao", tipo: "consumo_producao", ordemNumero: 7, entrada: -2, saldoAnterior: 32, saldoPosterior: 30, conferente: "Produção" }
  ],
  conferenciaAgendas: [],
  conferencias: [],
  catalogo: [{ id: "v-1", fornecedorId: "f-a", produtoId: "p-coca", origem: "compras", status: "aprovado" }]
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
  movimentos: Record<string, unknown>[];
  conferencias: { id: string; status: string; itens: { produtoId: string; saldoSistema: number; contado: number | null; historico?: unknown[] }[]; resultado?: Record<string, number> }[];
  conferenciaAgendas: { id: string; status: string }[];
  catalogo: unknown[];
  pedidos: unknown[];
};
const docDe = async (cookie: string) => {
  const d = (await chamar(cookie, "GET", "/documentos?chaves=cicluz-compras-v1")).json().data.documentos[0];
  return { versao: d.versao as number, doc: JSON.parse(d.valor) as Doc };
};
type Conferencias = {
  agendas: { id: string; proximas: { previsto: string; data: string; hora: string }[]; resumo: string }[];
  conferencias: { id: string; agendaId: string; status: string; total: number; paraContar: { produtoId: string; valor: number | null }[] | null; conferidos: { produtoId: string; diferenca: number | null; centavos: number }[] | null; liquidoCentavos: number | null }[];
  produtos: { id: string }[];
  locaisDeVenda: string[];
  podeEditar: boolean;
};
const conferencias = async (cookie: string) => (await chamar(cookie, "GET", "/compras/conferencias")).json().data as Conferencias;
const agenda = (responsavelId: string, x: Record<string, unknown> = {}) => ({
  filtro: { grupoId: "g3", subgrupoId: "g3s0", area: "", setor: "", localVenda: "", ranking: [] },
  responsavelId,
  inicio: AMANHA,
  hora: "07:00",
  regra: { tipo: "nunca" },
  termino: { tipo: "nunca" },
  orientacao: "Contar as caixas fechadas também.",
  ...x
});

describe("estoque por produto e extrato", () => {
  it("o saldo dos produtos ativos com a situação, sem custo nem números de venda; o extrato filtrado com a origem", async () => {
    const { cookie } = await empresa();
    const r = (await chamar(cookie, "GET", "/compras/estoque")).json().data as { produtos: Record<string, unknown>[] };
    expect(r.produtos.map((p) => [p["id"], p["saldo"], p["situacao"]])).toEqual([
      ["p-agua", 5, "sem_faixa"],
      ["p-pao", 30, "regular"],
      ["p-coca", 18, "no_minimo"]
    ]);
    expect(Object.keys(r.produtos[0]!)).not.toContain("custoUnitario");
    expect(Object.keys(r.produtos[0]!)).not.toContain("vendas3m");
    const tudo = (await chamar(cookie, "GET", "/compras/estoque/extrato")).json().data as { movimentos: { id: string; origem: string }[]; produtos: { id: string }[] };
    expect(tudo.movimentos.map((m) => [m.id, m.origem])).toEqual([
      ["m-2", "consumo da produção (ordem nº 7)"],
      ["m-1", "pedido nº 41"]
    ]);
    const coca = (await chamar(cookie, "GET", "/compras/estoque/extrato?produtoId=p-coca&ate=2026-12-02")).json().data as { movimentos: { id: string }[] };
    expect(coca.movimentos.map((m) => m.id)).toEqual(["m-1"]);
    expect((await chamar(cookie, "GET", "/compras/estoque/extrato?de=02/12/2026")).statusCode).toBe(400);
  });
});

describe("contagem de estoque: o servidor grava no documento do Compras", () => {
  it("agendar, gerar, contar às cegas, recontar com motivo, outra pessoa aprova e o estoque é ajustado", async () => {
    const { cookie, conta } = await empresa();
    const outra = await criarConta("usuario", conta.empresaNome);
    const quemConta = conta.usuarioId;
    // Quem conta precisa ser uma pessoa ativa da empresa; a primeira conferência não fica no passado; o recorte precisa ter produto.
    for (const [corpo, titulo] of [
      [agenda("nao-existe"), "Escolha quem conta."],
      [agenda(quemConta, { inicio: "2020-01-01" }), "A primeira conferência não pode estar no passado."],
      [agenda(quemConta, { filtro: { grupoId: "nada", subgrupoId: "", area: "", setor: "", localVenda: "", ranking: [] } }), "Nenhum produto ativo neste recorte."]
    ] as const) {
      const r = await chamar(cookie, "POST", "/compras/conferencias/agendas", corpo);
      expect([r.statusCode, r.json().title], JSON.stringify(corpo)).toEqual([400, titulo]);
    }
    const criada = await chamar(cookie, "POST", "/compras/conferencias/agendas", agenda(quemConta));
    expect(criada.statusCode, criada.body).toBe(201);
    const agendaId = criada.json().data.id as string;
    let c = await conferencias(cookie);
    expect(c.agendas.map((a) => [a.id, a.proximas.map((o) => o.previsto)])).toEqual([[agendaId, [AMANHA]]]);
    expect(c.conferencias).toEqual([]);
    expect((await chamar(cookie, "POST", `/compras/conferencias/agendas/${agendaId}/gerar`, { previsto: "2030-01-01" })).statusCode).toBe(400);
    expect((await chamar(cookie, "POST", `/compras/conferencias/agendas/${agendaId}/gerar`, { previsto: AMANHA })).json().data).toEqual({ criadas: 1 });
    c = await conferencias(cookie);
    const conf = c.conferencias[0]!;
    // Contagem cega: a resposta não leva o saldo do sistema; o inativo fica fora do recorte.
    expect(conf.paraContar).toEqual([
      { produtoId: "p-coca", valor: null, motivo: "" },
      { produtoId: "p-agua", valor: null, motivo: "" }
    ]);
    expect(JSON.stringify(c.conferencias)).not.toContain("saldoSistema");
    expect((await docDe(cookie)).doc.conferencias[0]!.itens.map((i) => [i.produtoId, i.saldoSistema])).toEqual([
      ["p-coca", 18],
      ["p-agua", 5]
    ]);
    const contar = (valores: Record<string, number | null>, concluir: boolean, motivos: Record<string, string> = {}) =>
      chamar(cookie, "PUT", `/compras/conferencias/${conf.id}/contagem`, { valores, motivos, concluir });
    expect([(await contar({ "p-coca": -1 }, false)).statusCode]).toEqual([400]);
    expect((await contar({ "p-coca": 16, "p-agua": 5 }, true)).json().data).toEqual({ resultado: "recontagem", recontar: 1 });
    c = await conferencias(cookie);
    expect(c.conferencias[0]!.paraContar).toEqual([{ produtoId: "p-coca", valor: null, motivo: "" }]);
    const semMotivo = await contar({ "p-coca": 16 }, true);
    expect([semMotivo.statusCode, semMotivo.json().title]).toEqual([400, "A recontagem continua diferente do sistema. Explique o motivo de: REFRIGERANTE TESTE."]);
    expect((await contar({ "p-coca": 16 }, true, { "p-coca": "Duas garrafas quebradas" })).json().data).toEqual({ resultado: "concluida", recontar: 0 });
    c = await conferencias(cookie);
    expect(c.conferencias[0]).toMatchObject({ status: "concluida", paraContar: null, liquidoCentavos: -1640 });
    expect(c.conferencias[0]!.conferidos!.find((i) => i.produtoId === "p-coca")).toMatchObject({ diferenca: -2, centavos: -1640 });
    expect((await contar({ "p-coca": 1 }, false)).statusCode).toBe(400);
    // Quem contou não aprova; quem aprova é uma pessoa ativa da empresa.
    const propria = await chamar(cookie, "POST", `/compras/conferencias/${conf.id}/aprovar`, { aprovadorId: quemConta });
    expect([propria.statusCode, propria.json().title]).toEqual([400, "Quem contou não pode aprovar a própria conferência."]);
    expect((await chamar(cookie, "POST", `/compras/conferencias/${conf.id}/aprovar`, { aprovadorId: "nao-existe" })).statusCode).toBe(400);
    expect((await docDe(cookie)).doc.produtos.find((p) => p.id === "p-coca")!.saldo).toBe(18);
    const aprovada = await chamar(cookie, "POST", `/compras/conferencias/${conf.id}/aprovar`, { aprovadorId: outra.usuarioId });
    expect([aprovada.statusCode, aprovada.json().data]).toEqual([200, { ajustados: 1 }]);
    const { doc } = await docDe(cookie);
    expect(doc.produtos.find((p) => p.id === "p-coca")!.saldo).toBe(16);
    expect(doc.produtos.find((p) => p.id === "p-agua")!.saldo).toBe(5);
    expect(doc.movimentos.at(-1)).toMatchObject({ produtoId: "p-coca", tipo: "ajuste_conferencia", entrada: -2, saldoAnterior: 18, saldoPosterior: 16, aprovadorId: outra.usuarioId, motivo: "Duas garrafas quebradas", conferenciaId: conf.id });
    expect(doc.conferencias[0]).toMatchObject({ status: "aprovada", resultado: { faltas: -16.4, sobras: 0, liquido: -16.4 } });
    // O resto do documento não mudou.
    expect([doc.catalogo, doc.pedidos]).toEqual([COMPRAS().catalogo, COMPRAS().pedidos]);
    expect((await chamar(cookie, "POST", `/compras/conferencias/${conf.id}/aprovar`, { aprovadorId: outra.usuarioId })).statusCode).toBe(400);
    expect((await chamar(cookie, "POST", `/compras/conferencias/nao-existe/aprovar`, { aprovadorId: outra.usuarioId })).statusCode).toBe(404);
    const extrato = (await chamar(cookie, "GET", "/compras/estoque/extrato?produtoId=p-coca")).json().data as { movimentos: { origem: string; aprovadorId: string }[] };
    expect(extrato.movimentos[0]).toMatchObject({ origem: `ajuste da conferência de ${AMANHA.slice(8, 10)}/${AMANHA.slice(5, 7)}/${AMANHA.slice(2, 4)} (Duas garrafas quebradas)`, aprovadorId: outra.usuarioId });
  });

  it("recusar: motivo obrigatório e o estoque não muda; encerrar o agendamento", async () => {
    const { cookie, conta } = await empresa();
    const outra = await criarConta("usuario", conta.empresaNome);
    const id = (await chamar(cookie, "POST", "/compras/conferencias/agendas", agenda(conta.usuarioId))).json().data.id as string;
    await chamar(cookie, "POST", `/compras/conferencias/agendas/${id}/gerar`, { previsto: AMANHA });
    const conf = (await conferencias(cookie)).conferencias[0]!;
    await chamar(cookie, "PUT", `/compras/conferencias/${conf.id}/contagem`, { valores: { "p-coca": 18, "p-agua": 5 }, motivos: {}, concluir: true });
    const antes = await docDe(cookie);
    const sem = await chamar(cookie, "POST", `/compras/conferencias/${conf.id}/recusar`, { aprovadorId: outra.usuarioId, motivo: " " });
    expect([sem.statusCode, sem.json().title]).toEqual([400, "Explique por que a conferência foi recusada."]);
    expect((await chamar(cookie, "POST", `/compras/conferencias/${conf.id}/recusar`, { aprovadorId: outra.usuarioId, motivo: "Fora do horário" })).statusCode).toBe(200);
    const { doc } = await docDe(cookie);
    expect(doc.conferencias[0]).toMatchObject({ status: "recusada", motivoRecusa: "Fora do horário" });
    expect([doc.produtos, doc.movimentos]).toEqual([antes.doc.produtos, antes.doc.movimentos]);
    expect((await chamar(cookie, "POST", `/compras/conferencias/agendas/${id}/encerrar`)).statusCode).toBe(200);
    expect((await conferencias(cookie)).agendas).toEqual([]);
    expect((await docDe(cookie)).doc.conferenciaAgendas[0]!.status).toBe("encerrada");
    expect((await chamar(cookie, "POST", `/compras/conferencias/agendas/${id}/encerrar`)).statusCode).toBe(400);
  });

  it("o agendador cria a contagem que venceu ao abrir a tela, uma vez só; sem nada vencido, abrir não grava", async () => {
    const { cookie, conta } = await empresa();
    // Hoje às 00:00 já venceu (a primeira pode ser hoje).
    const id = (await chamar(cookie, "POST", "/compras/conferencias/agendas", agenda(conta.usuarioId, { inicio: HOJE, hora: "00:00" }))).json().data.id as string;
    const v0 = (await docDe(cookie)).versao;
    expect((await conferencias(cookie)).conferencias.map((x) => x.agendaId)).toEqual([id]);
    const v1 = (await docDe(cookie)).versao;
    expect(v1).toBeGreaterThan(v0);
    expect((await conferencias(cookie)).conferencias).toHaveLength(1);
    expect((await docDe(cookie)).versao).toBe(v1);
  });

  it("empresa com o catálogo no servidor: os produtos e o custo vêm da tabela; o saldo, do documento", async () => {
    const { cookie, conta } = await empresa({ ...COMPRAS(), produtos: [{ id: "p-tab", saldo: 10 }] });
    const { pool } = await import("../../api/src/banco/conexao.ts");
    const empresaId = (await pool.query(`SELECT empresa_id FROM perfis_usuarios WHERE usuario_id = $1`, [conta.usuarioId])).rows[0].empresa_id;
    await pool.query(
      `INSERT INTO produtos (empresa_id, id, codigo_interno, nome, descricao, tipo, status, grupo_id, subgrupo_id, custo, dados) VALUES ($1, 'p-tab', '900', 'OVO TESTE', 'OVO TESTE', 'revenda', 'ativo', 'g3', 'g3s0', 30, '{"unidade":"DZ","qtdEmbalagem":10,"localVenda1":"Geladeira"}')`,
      [empresaId]
    );
    await pool.query(`INSERT INTO produtos_codigo (empresa_id, ultimo) VALUES ($1, 900) ON CONFLICT DO NOTHING`, [empresaId]);
    expect((await chamar(cookie, "GET", "/compras/estoque")).json().data.produtos.map((p: Record<string, unknown>) => [p["id"], p["saldo"], p["unidade"]])).toEqual([["p-tab", 10, "DZ"]]);
    const id = (await chamar(cookie, "POST", "/compras/conferencias/agendas", agenda(conta.usuarioId))).json().data.id as string;
    await chamar(cookie, "POST", `/compras/conferencias/agendas/${id}/gerar`, { previsto: AMANHA });
    const conf = (await conferencias(cookie)).conferencias[0]!;
    await chamar(cookie, "PUT", `/compras/conferencias/${conf.id}/contagem`, { valores: { "p-tab": 9 }, motivos: {}, concluir: true });
    await chamar(cookie, "PUT", `/compras/conferencias/${conf.id}/contagem`, { valores: { "p-tab": 9 }, motivos: { "p-tab": "Um quebrou" }, concluir: true });
    // 1 dúzia a menos × (30 ÷ 10) = −R$ 3,00.
    expect((await conferencias(cookie)).conferencias[0]!.liquidoCentavos).toBe(-300);
  });

  it("cada empresa vê só o seu; quem só vê compras lê e não grava; sem login, 401", async () => {
    const a = await empresa();
    const b = await empresa(null);
    const vazia = await conferencias(b.cookie);
    expect([vazia.agendas, vazia.conferencias]).toEqual([[], []]);
    // Sem documento do Compras, a gravação é recusada (como no Catálogo e no Abastecimento).
    expect((await chamar(b.cookie, "POST", "/compras/conferencias/agendas", agenda(b.conta.usuarioId))).statusCode).toBe(409);
    const cargo = (await chamar(a.cookie, "POST", "/cargos-acesso", { nome: "Só ver compras", permissoes: ["compras_visualizar"] })).json().data;
    const consulta = await criarConta("usuario", a.conta.empresaNome);
    await chamar(a.cookie, "PATCH", `/usuarios/${consulta.usuarioId}`, { cargos: [cargo.id] });
    const { cookie: c } = await entrar(app, consulta.email, consulta.senha);
    expect((await conferencias(c)).podeEditar).toBe(false);
    expect((await chamar(c, "GET", "/compras/estoque")).statusCode).toBe(200);
    expect((await chamar(c, "POST", "/compras/conferencias/agendas", agenda(a.conta.usuarioId))).statusCode).toBe(403);
    const outroCargo = (await chamar(a.cookie, "POST", "/cargos-acesso", { nome: "Só lançamentos", permissoes: ["lancamentos_visualizar"] })).json().data;
    const semNada = await criarConta("usuario", a.conta.empresaNome);
    await chamar(a.cookie, "PATCH", `/usuarios/${semNada.usuarioId}`, { cargos: [outroCargo.id] });
    const { cookie: s } = await entrar(app, semNada.email, semNada.senha);
    expect((await chamar(s, "GET", "/compras/conferencias")).statusCode).toBe(403);
    expect((await chamar(s, "GET", "/compras/estoque")).statusCode).toBe(403);
    expect((await app.inject({ method: "GET", url: "/api/compras/conferencias" })).statusCode).toBe(401);
  });
});
