import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";
import { comSubetapas } from "./etapa-antiga.ts";
import { criarFabricado } from "./fabricado.ts";

// P-97, entrega 7: os relatórios da produção no servidor (por produto, por dia, por profissional e as estimativas), com o tempo gasto das
// etapas marcadas no Mapa e o custo pela conta da Ficha Técnica na quantidade da ordem. Dados 100% fictícios.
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

async function cozinha() {
  const admin = await criarConta("administrador");
  const { cookie } = await entrar(app, admin.email, admin.senha);
  const chamar = (method: Metodo, url: string, payload?: unknown) =>
    app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
  await chamar("POST", "/documentos/importacao", { itens: [{ chave: "cicluz-financial-hierarchy-v1", valor: JSON.stringify(GRUPOS) }] });
  const bem = (id: string, extra: Record<string, unknown>) =>
    chamar("POST", "/patrimonio/bens", { id, numero: null, nome: id, categoria: "MAC", situacao: "ativo", localId: null, processoIds: [], utensilioIds: [], dados: {}, ...extra });
  await bem("bem-6060", { categoria: "UTS", nome: "ASSADEIRA 70X60" });
  await bem("bem-forno", {
    nome: "FORNO TURBO", processoIds: ["proc-assar"], utensilioIds: ["bem-6060"],
    dados: { energia: "gas", consumoGas: { valor: 1, unidade: "kg/h" }, ciclos: [{ id: "c1", tipo: "discreto", unidade: "UTS", utensilioId: "bem-6060", minimo: 2, maximo: 8, tempoMin: 25, tempoPor: "ciclo" }] }
  });
  await pool.query(
    `INSERT INTO produtos (empresa_id, id, codigo_interno, nome, descricao, tipo, status, origem, custo, dados) VALUES ($1,'far','far','Farinha','FARINHA','revenda','ativo','comprado',5,'{"unidade":"KG"}')`,
    [admin.empresaId]
  );
  const pao = (await criarFabricado(chamar, {
    nome: "Pão de sal", papel: "final", processoId: "proc-assar", equipamentoId: "bem-forno", utensilios: [{ utensilioId: "bem-6060", quantidade: 30 }],
    minimo: 30, utensilioPadraoId: "bem-6060", multiplo: true, maximo: 600, modelo: "direto", modoEstoque: null, estoqueMin: null, estoqueMax: null
  })).r.json().data;
  const f = await chamar("POST", "/producao/fichas-tecnicas", {
    produtoId: pao.id, nome: "Do zero", padrao: true, ativa: true, rende: 30, producaoDe: null, producaoAte: null, pesoFinalKg: null, pesoUnitarioG: 50, porcaoG: null,
    estrutura: [{ id: "x1", componenteId: "comp-ingrediente", produtoId: "far", quantidade: 1.5, unidade: "KG" }],
    etapas: [comSubetapas({
      id: "e1", automatica: null, processoId: "proc-assar", processoAntigo: null, alvoComponenteId: null, localId: null, instrucao: "Assar", faixaDe: null, faixaAte: null,
      gargalo: true, capacidadeMin: null, capacidadeMax: null, capacidadeUnidade: null, tempoMin: 0, acompanhamento: "com", minutosPresos: null, nivelMinimo: "intermediario",
      cargoKey: null, cargoNome: null, cargosAlternativos: [], itens: ["x1"], apoio: [],
      bens: [{ bemId: "bem-forno", papel: "equipamento", principal: true, tempoMin: 25, tempoModo: "por_ciclo", acompanhamento: "parcial", minutosPresos: 5 }]
    })]
  });
  expect(f.statusCode, f.body).toBe(201);
  return { chamar, admin, pao: pao.id as string };
}
const extra = (pao: string, quantidade: number, responsavelId: string, janelaDe: string) => ({ dataEntrega: hoje(), janelaDe, janelaAte: "23:00", itens: [{ produtoId: pao, quantidade }], responsavelId, observacao: "", unidadeId: "" });

describe("relatórios da produção", () => {
  it("por dia, por profissional, por produto e as estimativas, com o tempo gasto e o custo pela ficha", async () => {
    const { chamar, admin, pao } = await cozinha();
    expect((await chamar("POST", "/producao/pedidos/extra", extra(pao, 60, admin.usuarioId, "06:00"))).statusCode).toBe(200);
    expect((await chamar("POST", "/producao/pedidos/extra", extra(pao, 30, admin.usuarioId, "07:00"))).statusCode).toBe(200);
    // O Mapa marcou a etapa da primeira ordem: começou e terminou 30 minutos depois, feita pela conta logada.
    const d = (await chamar("GET", "/producao/pedidos")).json().data;
    const o = d.ordens.find((x: { quantidade: number }) => x.quantidade === 60);
    const fim = new Date();
    const inicio = new Date(fim.getTime() - 30 * 60000);
    const etapas = o.etapas.map((e: Record<string, unknown>) => ({ ...e, inicio: inicio.toISOString(), fim: fim.toISOString(), responsavelId: admin.usuarioId }));
    const { versao, ...registro } = o;
    const lote = await chamar("POST", "/producao/pedidos/lote", { agendas: [], ocorrencias: [], pedidos: [], ordens: [{ registro: { ...registro, etapas }, versao }] });
    expect(lote.statusCode, lote.body).toBe(200);

    const r = (await chamar("GET", `/producao/relatorio?de=${hoje()}&ate=${hoje()}`)).json().data;
    expect([r.de, r.ate, r.comCusto]).toEqual([hoje(), hoje(), true]);
    // Por dia: a ordem de 60 ficou pronta hoje, 30 minutos em cada etapa; o custo é o da ficha para 60 (farinha 3 kg × R$ 5 = R$ 15 de ingredientes).
    expect(r.porDia).toHaveLength(1);
    expect(r.porDia[0]).toMatchObject({ dia: hoje(), ordens: 1, produtos: [{ produtoId: pao, quantidade: 60 }], tempoGastoMin: 30 * etapas.length, semCusto: 0 });
    expect(r.porDia[0].custo.ingredientes).toBe(15);
    // Por profissional: a etapa feita pela conta logada, com o tempo gasto e o custo da etapa.
    expect(r.porProfissional.map((x: { pessoaId: string; etapas: unknown[]; tempoGastoMin: number }) => [x.pessoaId, x.etapas.length, x.tempoGastoMin])).toEqual([
      [admin.usuarioId, etapas.length, 30 * etapas.length]
    ]);
    expect(r.porProfissional[0].custo.ingredientes).toBe(15);
    // Por produto: produzido 60 (o que ficou pronto), pedido 90 (os dois pedidos enviados).
    expect(r.porProduto.find((x: { produtoId: string }) => x.produtoId === pao)).toMatchObject({ produzido: 60, pedido: 90 });
    // Estimativas: a ordem de 30 ainda aberta pede 1,5 kg de farinha e o tempo do nível intermediário.
    expect(r.estimativas).toHaveLength(1);
    expect(r.estimativas[0]).toMatchObject({ dia: hoje(), ordens: 1, ingredientes: [{ produtoId: "far", quantidade: 1.5 }] });
    expect(r.estimativas[0].porNivel.map((x: { nivel: string }) => x.nivel)).toEqual(["intermediario"]);
    expect(r.nomes[pao].nome).toMatch(/^PÃO DE SAL/);
    // Período fora: nada pronto.
    expect((await chamar("GET", "/producao/relatorio?de=2020-01-01&ate=2020-01-31")).json().data.porDia).toEqual([]);
    expect((await chamar("GET", "/producao/relatorio?de=2026-02-01&ate=2026-01-01")).statusCode).toBe(400);
  });

  it("quem não tem acesso à produção não vê o relatório", async () => {
    const { chamar, admin } = await cozinha();
    const pessoa = await criarConta("usuario", admin.empresaNome);
    await chamar("PUT", `/usuarios/${pessoa.usuarioId}/acessos`, { excecoes: { producao_visualizar: false, producao_lancar: false } });
    const s = await entrar(app, pessoa.email, pessoa.senha);
    const r = await app.inject({ method: "GET", url: "/api/producao/relatorio", headers: comSessao(s.cookie) });
    expect(r.statusCode, r.body).toBe(403);
  });});
