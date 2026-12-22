import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { gerarAutomaticos } from "../../api/src/producao/pedidos-envio.service.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";
import { comSubetapas } from "./etapa-antiga.ts";
import { criarFabricado } from "./fabricado.ts";

// P-97, entrega 6, parte 4: o envio do pedido, o pedido extra, a prévia do motor, o cancelamento e a reposição automática, calculados no
// servidor (as contas são as do site antigo: comparadas lado a lado no fluxo completo). Dados 100% fictícios.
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

async function cozinha(comoSePede: Record<string, unknown> = {}) {
  const admin = await criarConta("administrador");
  const { cookie } = await entrar(app, admin.email, admin.senha);
  const chamar = (method: Metodo, url: string, payload?: unknown) =>
    app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
  await chamar("POST", "/documentos/importacao", { itens: [{ chave: "cicluz-financial-hierarchy-v1", valor: JSON.stringify(GRUPOS) }] });
  await pool.query(`INSERT INTO agenda_estado (empresa_id) VALUES ($1)`, [admin.empresaId]);
  const bem = (id: string, extra: Record<string, unknown>) =>
    chamar("POST", "/patrimonio/bens", { id, numero: null, nome: id, categoria: "MAC", situacao: "ativo", localId: null, processoIds: [], utensilioIds: [], dados: {}, ...extra });
  await bem("bem-6060", { categoria: "UTS", nome: "ASSADEIRA 70X60" });
  await bem("bem-forno", {
    nome: "FORNO TURBO", processoIds: ["proc-assar"], utensilioIds: ["bem-6060"],
    dados: { energia: "gas", consumoGas: { valor: 1, unidade: "kg/h" }, ciclos: [{ id: "c1", tipo: "discreto", unidade: "UTS", utensilioId: "bem-6060", minimo: 2, maximo: 8, tempoMin: 25, tempoPor: "ciclo" }] }
  });
  await pool.query(
    `INSERT INTO produtos (empresa_id, id, codigo_interno, nome, descricao, tipo, status, origem, dados) VALUES ($1,'far','far','Farinha','FARINHA','revenda','ativo','comprado','{"unidade":"KG"}')`,
    [admin.empresaId]
  );
  const pao = (await criarFabricado(chamar, {
    nome: "Pão de sal", papel: "final", processoId: "proc-assar", equipamentoId: "bem-forno", utensilios: [{ utensilioId: "bem-6060", quantidade: 30 }],
    minimo: 30, utensilioPadraoId: "bem-6060", multiplo: true, maximo: 600, modelo: "direto", modoEstoque: null, estoqueMin: null, estoqueMax: null, ...comoSePede
  })).r.json().data;
  const f = await chamar("POST", "/producao/fichas-tecnicas", {
    produtoId: pao.id, nome: "Do zero", padrao: true, ativa: true, rende: 30, producaoDe: null, producaoAte: null, pesoFinalKg: null, pesoUnitarioG: 50, porcaoG: null,
    estrutura: [{ id: "x1", componenteId: "comp-ingrediente", produtoId: "far", quantidade: 1.5, unidade: "KG" }],
    etapas: [comSubetapas({
      id: "e1", automatica: null, processoId: "proc-assar", processoAntigo: null, alvoComponenteId: null, localId: null, instrucao: "Assar", faixaDe: null, faixaAte: null,
      gargalo: true, capacidadeMin: null, capacidadeMax: null, capacidadeUnidade: null, tempoMin: 0, acompanhamento: "com", minutosPresos: null, nivelMinimo: null,
      cargoKey: null, cargoNome: null, cargosAlternativos: [], itens: ["x1"], apoio: [],
      bens: [{ bemId: "bem-forno", papel: "equipamento", principal: true, tempoMin: 25, tempoModo: "por_ciclo", acompanhamento: "parcial", minutosPresos: 5 }]
    })]
  });
  expect(f.statusCode, f.body).toBe(201);
  const perfil = (await chamar("GET", "/sessao")).json().data.perfil;
  return { chamar, admin, pao: pao.id as string, ficha: f.json().data.id as string, perfil, cookie };
}
const hoje = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const extra = (pao: string, quantidade: number, responsavelId: string) => ({ dataEntrega: hoje(), janelaDe: "06:00", janelaAte: "08:00", itens: [{ produtoId: pao, quantidade }], responsavelId, observacao: "", unidadeId: "" });

describe("pedidos de produção: o envio no servidor", () => {
  it("pedido extra: a ordem nasce com as etapas da ficha padrão; a tarefa de lançar vai para a Agenda; quantidade fora da regra é recusada", async () => {
    const { chamar, admin, pao, ficha } = await cozinha();
    const ruim = await chamar("POST", "/producao/pedidos/extra", extra(pao, 45, admin.usuarioId));
    expect([ruim.statusCode, ruim.json().title]).toEqual([400, expect.stringMatching(/múltiplo|30/i)]);
    const r = await chamar("POST", "/producao/pedidos/extra", extra(pao, 60, admin.usuarioId));
    expect(r.statusCode, r.body).toBe(200);
    expect(r.json().data.pedido).toMatchObject({ numero: 1, status: "enviado" });
    const d = (await chamar("GET", "/producao/pedidos")).json().data;
    expect(d.pedidos[0].itens[0]).toMatchObject({ produtoId: pao, quantidade: 60, doEstoque: 0, produzir: 60, comEstoque: false });
    expect(d.ordens.map((o: { origem: string; quantidade: number; fichaId: string; etapas: { processo: string; ingredientes: { quantidade: number }[] }[] }) => [o.origem, o.quantidade, o.fichaId, o.etapas.length])).toEqual([["pedido", 60, ficha, expect.any(Number)]]);
    const assar = d.ordens[0].etapas.find((e: { processo: string }) => e.processo === "proc-assar");
    // 60 pães: 2 assadeiras de 30, cabem 8 por fornada: 1 fornada de 25 min; a farinha escala de 1,5 kg (30) para 3 kg.
    expect([assar.lotes, assar.tempo, assar.ingredientes[0]?.quantidade]).toEqual([1, 25, 3]);
    const t = await pool.query(`SELECT titulo FROM agenda_compromissos WHERE empresa_id = $1 AND vinculo_ref = $2`, [admin.empresaId, "producao:lancar:" + d.pedidos[0].id]);
    expect(t.rows.map((x) => x["titulo"])).toEqual(["Lançar a produção do pedido nº 1"]);
    // O painel da tela: o produto com a regra, o pedido com o andamento, o prazo pelo cronograma e a ordem do item.
    const painel = (await chamar("GET", "/producao/pedidos/painel")).json().data;
    expect(painel.produtos.find((x: { produtoId: string }) => x.produtoId === pao)).toMatchObject({ regra: "De 30 em 30 un · máximo 600 · ASSADEIRA 70X60", motivo: "", comEstoque: false });
    const pp = painel.pedidos[0];
    expect([pp.origemTexto, pp.progresso, pp.itens[0].ordem.situacao, Boolean(pp.prontoPorVoltaDe)]).toEqual(["Pedido extra", "0 de 1 produto(s) pronto(s)", "Aguardando", true]);
    expect(pp.motorTexto).toMatch(/^Massa: .* 3 kg/);
    // Cancelar: o pedido e a ordem; a tarefa de lançar sai da Agenda.
    expect((await chamar("POST", `/producao/pedidos/${d.pedidos[0].id}/cancelar`)).statusCode).toBe(200);
    const depois = (await chamar("GET", "/producao/pedidos")).json().data;
    expect([depois.pedidos[0].status, depois.ordens[0].status]).toEqual(["cancelado", "cancelada"]);
    expect((await chamar("POST", `/producao/pedidos/${d.pedidos[0].id}/cancelar`)).json().title).toMatch(/ainda não ficou pronto/);
  });

  it("enviar o pedido agendado: conclui a tarefa de fazer o pedido; a prévia do motor é a do envio", async () => {
    const { chamar, admin, pao } = await cozinha();
    const agenda = (await chamar("POST", "/producao/agendas", {
      produtoIds: [pao], quantidades: { [pao]: 90 }, inicio: "2030-01-07", hora: "18:00", regra: { tipo: "diaria" }, termino: { tipo: "nunca" },
      janelaDe: "06:00", janelaAte: "08:00", entrega: "seguinte", responsavelId: admin.usuarioId, unidadeId: ""
    })).json().data.id;
    await chamar("POST", `/producao/agendas/${agenda}/gerar`, { previsto: "2030-01-07" });
    const p = (await chamar("GET", "/producao/pedidos")).json().data.pedidos[0];
    const previa = (await chamar("POST", "/producao/pedidos/previa", { itens: [{ produtoId: pao, quantidade: 90 }], unidadeId: "", pedidoId: p.id })).json().data;
    expect(previa.grupos[0]).toMatchObject({ kg: 4.5, kgConhecido: true });
    const r = await chamar("POST", `/producao/pedidos/${p.id}/enviar`, { itens: [{ produtoId: pao, quantidade: 90 }], responsavelId: admin.usuarioId });
    expect(r.statusCode, r.body).toBe(200);
    expect(r.json().data.pedido.status).toBe("enviado");
    const t = await pool.query(`SELECT concluida FROM agenda_compromissos WHERE empresa_id = $1 AND vinculo_ref = $2`, [admin.empresaId, "producao:pp:" + p.id]);
    expect(t.rows.map((x) => x["concluida"])).toEqual([true]);
    // Enviar de novo: recusa (já enviado).
    expect((await chamar("POST", `/producao/pedidos/${p.id}/enviar`, { itens: [{ produtoId: pao, quantidade: 90 }], responsavelId: admin.usuarioId })).statusCode).toBe(400);
  });

  it("reposição automática: abaixo do mínimo, a ordem sai sozinha uma vez (o mesmo pedido não repete)", async () => {
    const { chamar, pao, perfil } = await cozinha({ modelo: "estoque", modoEstoque: "automatico" });
    const produto = (await chamar("GET", `/produtos/item/${pao}`)).json().data;
    await chamar("PUT", `/produtos/item/${pao}`, { ...Object.fromEntries(Object.entries(produto).filter(([k]) => !["id", "codigoInterno", "semGrupo", "semLocal", "origem", "papelProducao", "situacaoFicha", "nomeComNumero", "barrasRepetido", "appId", "atualizadoEm", "locaisVendaIds"].includes(k))), dados: { ...produto.dados, estoqueMin: 60, estoqueMax: 120 } });
    const regra = (await chamar("GET", "/fichas/resumo")).json().data.find((x: { produtoId: string }) => x.produtoId === pao);
    const r1 = await gerarAutomaticos(perfil, new Date(), { forcar: true });
    const ordens = (await chamar("GET", "/producao/pedidos")).json().data.ordens.filter((o: { origem: string }) => o.origem === "reposicao");
    // A ficha técnica padrão completa a Ficha do Produto: a ordem automática pode sair (B7).
    expect(regra.situacaoFicha).toBe("completa");
    expect([r1.ordens, ordens.length, ordens[0]?.quantidade, ordens[0]?.aprovadoPor, ordens[0]?.dataEntrega]).toEqual([1, 1, 120, "automatico", hoje()]);
    expect((await gerarAutomaticos(perfil, new Date(), { forcar: true })).ordens).toBe(0);
  });

  it("quem só vê a produção não envia nem pede extra", async () => {
    const { chamar, admin, pao } = await cozinha();
    const pessoa = await criarConta("usuario", admin.empresaNome);
    await chamar("PUT", `/usuarios/${pessoa.usuarioId}/acessos`, { excecoes: { producao_visualizar: true, producao_lancar: false } });
    const s = await entrar(app, pessoa.email, pessoa.senha);
    const r = await app.inject({ method: "POST", url: "/api/producao/pedidos/extra", headers: comSessao(s.cookie), payload: extra(pao, 60, pessoa.usuarioId) });
    expect(r.statusCode).toBe(403);
  });
});
