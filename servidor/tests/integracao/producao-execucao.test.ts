import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";
import { comSubetapas } from "./etapa-antiga.ts";
import { criarFabricado } from "./fabricado.ts";

// P-97, entrega 8: a execução da ordem no servidor (o Mapa de Produção). Iniciar, concluir e desfazer a etapa, com quem fez; a ordem pronta
// baixa os ingredientes do estoque do Compras na mesma transação, o pedido fica pronto e a tarefa "Lançar a produção" é concluída.
// Dados 100% fictícios.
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
  // O Compras: a farinha tem 10 kg no saldo.
  await chamar("POST", "/documentos/importacao", {
    itens: [
      { chave: "cicluz-financial-hierarchy-v1", valor: JSON.stringify(GRUPOS) },
      { chave: "cicluz-compras-v1", valor: JSON.stringify({ empresas: [], produtos: [{ id: "far", saldo: 10, vendas3m: 0, compras3m: 0, lucro3m: 0 }], movimentos: [] }) }
    ]
  });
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
    minimo: 30, utensilioPadraoId: "bem-6060", multiplo: true, maximo: 600, modelo: "direto", modoEstoque: null, estoqueMin: null, estoqueMax: null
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
  const extra = async (quantidade: number) => {
    const r = await chamar("POST", "/producao/pedidos/extra", { dataEntrega: hoje(), janelaDe: "06:00", janelaAte: "23:00", itens: [{ produtoId: pao.id, quantidade }], responsavelId: admin.usuarioId, observacao: "", unidadeId: "" });
    expect(r.statusCode, r.body).toBe(200);
    return r.json().data.pedido.id as string;
  };
  const ler = async () => (await chamar("GET", "/producao/pedidos")).json().data;
  const saldoFarinha = async () => {
    const r = await pool.query(`SELECT valor FROM documentos WHERE empresa_id = $1 AND chave = 'cicluz-compras-v1'`, [admin.empresaId]);
    const doc = JSON.parse(r.rows[0]["valor"] as string) as { produtos: { id: string; saldo: number }[]; movimentos: { tipo: string; entrada: number; ordemProducaoId: string }[] };
    return { saldo: doc.produtos.find((p) => p.id === "far")?.saldo, movimentos: doc.movimentos };
  };
  return { chamar, admin, extra, ler, saldoFarinha };
}

describe("execução da ordem no servidor (Mapa de Produção)", () => {
  it("iniciar e concluir com quem fez; a ordem pronta baixa a farinha do Compras, o pedido fica pronto e a tarefa de lançar é concluída", async () => {
    const { chamar, admin, extra, ler, saldoFarinha } = await cozinha();
    const pedidoId = await extra(60);
    const o = (await ler()).ordens[0];
    const marcar = (numero: number, acao: string, responsavelId?: string) =>
      chamar("POST", `/producao/ordens/${o.id}/etapas/${numero}`, { acao, ...(responsavelId ? { responsavelId } : {}) });
    expect((await marcar(1, "iniciar")).statusCode).toBe(200);
    expect((await marcar(1, "iniciar")).json().title).toMatch(/já foi marcada/);
    let ordem = (await ler()).ordens[0];
    expect([Boolean(ordem.etapas[0].inicio), ordem.etapas[0].responsavelId]).toEqual([true, admin.usuarioId]);
    // A pessoa escolhida no Mapa (iPad compartilhado) fica como responsável da etapa seguinte.
    expect((await marcar(1, "concluir")).statusCode).toBe(200);
    const ultima = ordem.etapas.length;
    for (let n = 2; n <= ultima; n++) {
      const r = await marcar(n, "concluir", "pessoa-escolhida");
      expect(r.statusCode, r.body).toBe(200);
    }
    const d = await ler();
    ordem = d.ordens[0];
    expect(ordem.etapas.slice(1).every((e: { responsavelId: string; fim: string }) => e.responsavelId === "pessoa-escolhida" && e.fim)).toBe(true);
    expect(Boolean(ordem.estoqueLancado)).toBe(true);
    expect(d.pedidos.find((p: { id: string }) => p.id === pedidoId).status).toBe("pronto");
    // 60 pães = 3 kg de farinha: o saldo vai de 10 para 7, com o movimento da ordem (uma vez).
    const s = await saldoFarinha();
    expect([s.saldo, s.movimentos.map((m) => [m.tipo, m.entrada, m.ordemProducaoId])]).toEqual([7, [["consumo_producao", -3, ordem.id]]]);
    const t = await pool.query(`SELECT concluida FROM agenda_compromissos WHERE empresa_id = $1 AND vinculo_ref = $2`, [admin.empresaId, "producao:lancar:" + pedidoId]);
    expect(t.rows.map((x) => x["concluida"])).toEqual([true]);
    // Lançada no estoque: não dá mais para desfazer.
    expect((await marcar(ultima, "desfazer")).json().title).toMatch(/lançada no estoque/);
    expect((await saldoFarinha()).saldo).toBe(7);
  });

  // Demanda de 21/12, entrega 5: o passo a passo de cada sub-etapa, gravado na ordem no envio e mostrado no Mapa com o tempo do pedido.
  it("o Mapa mostra o passo a passo de cada sub-etapa, com o tempo deste pedido", async () => {
    const { chamar, extra } = await cozinha();
    await extra(60);
    const mapa = (await chamar("GET", "/producao/mapa")).json().data;
    const assar = mapa.tarefas.find((t: { processoNome: string }) => t.processoNome === "Assar");
    expect(assar.passos).toHaveLength(2);
    // 60 pães cabem numa fornada (8 assadeiras de 30): 1 ciclo de 25 min.
    expect(assar.passos[0]).toMatch(/^Na etapa de assar, quem faz deverá separar: forno turbo\. Vocês têm 25 min por ciclo\. Fique junto 5 min; o resto o equipamento faz sozinho\. Neste pedido \(60 [^)]+\): 25 min\.$/);
    expect(assar.passos[1]).toBe("Na etapa de assar, quem faz deverá separar os ingredientes: farinha.");
    // A ordem guarda o texto do envio: mudar a ficha depois não mexe na produção em andamento.
    const ordem = (await chamar("GET", "/producao/pedidos")).json().data.ordens[0];
    expect(ordem.etapas.flatMap((e: { recursos: { passo?: string }[] }) => e.recursos.map((r) => r.passo)).filter(Boolean)).toHaveLength(3);
  });

  it("desfazer antes de terminar volta a etapa; quem só vê a produção não marca", async () => {
    const { chamar, admin, extra, ler, saldoFarinha } = await cozinha();
    await extra(30);
    const o = (await ler()).ordens[0];
    expect((await chamar("POST", `/producao/ordens/${o.id}/etapas/1`, { acao: "concluir" })).statusCode).toBe(200);
    expect((await chamar("POST", `/producao/ordens/${o.id}/etapas/1`, { acao: "desfazer" })).statusCode).toBe(200);
    expect((await ler()).ordens[0].etapas[0]).toMatchObject({ inicio: null, fim: null, responsavelId: null });
    expect((await saldoFarinha()).saldo).toBe(10);
    const pessoa = await criarConta("usuario", admin.empresaNome);
    await chamar("PUT", `/usuarios/${pessoa.usuarioId}/acessos`, { excecoes: { producao_visualizar: true, producao_lancar: false } });
    const s = await entrar(app, pessoa.email, pessoa.senha);
    const r = await app.inject({ method: "POST", url: `/api/producao/ordens/${o.id}/etapas/1`, headers: comSessao(s.cookie), payload: { acao: "iniciar" } });
    expect(r.statusCode).toBe(403);
  });
});
