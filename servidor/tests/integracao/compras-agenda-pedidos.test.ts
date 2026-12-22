import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// MER - Agenda de Pedidos (migração para React, entrega 14; sem migration: o servidor grava no documento do Compras). Dados 100% fictícios.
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
const dia = (n: number) => new Date(Date.parse(HOJE + "T12:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const AMANHA = dia(1);

/** Documento do Compras de uma empresa que ainda não levou o catálogo ao servidor (os produtos completos no documento). */
const COMPRAS = () => ({
  versao: 1,
  produtos: [
    { id: "p-refri-t", descricao: "REFRIGERANTE TESTE", status: "ativo", liberadoCompra: true, unidade: "UN", grupoId: "g3", subgrupoId: "g3s0", setorEstoque: "BEBIDAS", localVenda1: "Geladeira", estoqueMin: 20, estoqueMax: 40, saldo: 18, vendas3m: 100 },
    { id: "p-agua-t", descricao: "AGUA TESTE", status: "ativo", liberadoCompra: true, unidade: "UN", grupoId: "g3", subgrupoId: "g3s0", codigoInterno: "A-77", saldo: 5 },
    { id: "p-bloq-t", descricao: "BLOQUEADO TESTE", status: "ativo", liberadoCompra: false, unidade: "UN", grupoId: "g3", subgrupoId: "g3s0", saldo: 1 },
    { id: "p-inat-t", descricao: "INATIVO TESTE", status: "inativo", liberadoCompra: true, unidade: "UN", grupoId: "g3", saldo: 2 }
  ],
  agendas: [],
  ocorrencias: [],
  solicitacoes: [],
  pedidos: [{ id: "ped-1", numero: 41 }],
  catalogo: [{ id: "v-1", fornecedorId: "f-a", produtoId: "p-refri-t", origem: "compras", status: "aprovado" }]
});
const HIERARQUIA = { mercadorias: [{ id: "g3", name: "BEBIDAS TESTE", children: [{ id: "g3s0", name: "REFRIGERANTES" }] }] };
async function empresa(compras: Record<string, unknown> | null = COMPRAS()) {
  const conta = await criarConta("administrador");
  const { cookie } = await entrar(app, conta.email, conta.senha);
  // A Agenda da empresa já está no servidor (como a transferência deixa): a tarefa do pedido entra nela.
  const { pool } = await import("../../api/src/banco/conexao.ts");
  await pool.query(`INSERT INTO agenda_estado (empresa_id) VALUES ($1)`, [conta.empresaId]);
  if (compras) {
    const itens = [
      { chave: "cicluz-compras-v1", valor: JSON.stringify(compras) },
      { chave: "cicluz-financial-hierarchy-v1", valor: JSON.stringify(HIERARQUIA) }
    ];
    const imp = await chamar(cookie, "POST", "/documentos/importacao", { itens });
    expect(imp.statusCode, imp.body).toBeLessThan(300);
  }
  return { cookie, conta };
}
type Doc = {
  agendas: { id: string; status: string; inicio: string; termino: { tipo: string; data?: string }; hora: string; serieAnteriorId?: string; excecoes: Record<string, unknown>; produtoIds: string[] }[];
  ocorrencias: { id: string; agendaId: string; previsto: string; situacao: string; solicitacaoId: string }[];
  solicitacoes: { id: string; origem: string; status: string; itens: unknown[]; agendaId: string }[];
  pedidos: unknown[];
  catalogo: unknown[];
};
const docDe = async (cookie: string) => {
  const d = (await chamar(cookie, "GET", "/documentos?chaves=cicluz-compras-v1")).json().data.documentos[0];
  return { versao: d.versao as number, doc: JSON.parse(d.valor) as Doc };
};
type Resposta = {
  agendas: { id: string; proximas: { previsto: string; data: string; hora: string; movida: boolean }[]; resumo: string; produtoIds: string[] }[];
  produtos: { id: string; pode: boolean; codigoInterno: string }[];
  locaisDeVenda: string[];
  podeEditar: boolean;
};
const agendas = async (cookie: string) => (await chamar(cookie, "GET", "/compras/agendas-pedidos")).json().data as Resposta;
const agenda = (responsavelId: string, x: Record<string, unknown> = {}) => ({
  grupoId: "g3",
  subgrupoId: "g3s0",
  produtoIds: ["p-refri-t", "p-agua-t"],
  inicio: AMANHA,
  hora: "08:00",
  regra: { tipo: "diaria" },
  termino: { tipo: "nunca" },
  responsavelId,
  prazoHoras: 24,
  recebimentoInicio: "07:00",
  recebimentoFim: "11:00",
  margemPct: 10,
  ...x
});
const tarefas = async (cookie: string) =>
  ((await chamar(cookie, "GET", "/agenda")).json().data.compromissos as { vinculoRef?: string; titulo: string; vinculoTela?: string }[]).filter((c) =>
    String(c.vinculoRef ?? "").startsWith("compras:oc:")
  );

describe("agenda de pedidos: o servidor grava no documento do Compras", () => {
  it("agendar, ver as próximas datas, mover e excluir uma data, gerar agora e a tarefa na Agenda do responsável", async () => {
    const { cookie, conta } = await empresa();
    const quem = conta.usuarioId;
    // As mesmas recusas da tela antiga; o responsável é uma pessoa ativa da empresa.
    for (const [corpo, titulo] of [
      [agenda(quem, { grupoId: "" }), "Escolha o grupo."],
      [agenda(quem, { produtoIds: [] }), "Marque ao menos um produto na lista."],
      [agenda("nao-existe"), "Escolha o responsável por executar."],
      [agenda(quem, { prazoHoras: 0 }), "O tempo de resposta deve ficar entre 1 e 720 horas."],
      [agenda(quem, { recebimentoFim: "" }), "Preencha os dois horários de recebimento ou nenhum."],
      [agenda(quem, { recebimentoFim: "06:00" }), "O fim do recebimento deve ser depois do início."],
      [agenda(quem, { produtoIds: ["p-bloq-t"] }), "Produto não liberado para compra: BLOQUEADO TESTE"],
      [agenda(quem, { produtoIds: ["p-inat-t"] }), "Produto não liberado para compra: INATIVO TESTE"],
      [agenda(quem, { produtoIds: ["p-agua-t", "p-agua-t"] }), "Um produto aparece duas vezes."],
      [agenda(quem, { inicio: "2020-01-01" }), "A data do primeiro pedido não pode estar no passado."]
    ] as const) {
      const r = await chamar(cookie, "POST", "/compras/agendas-pedidos", corpo);
      expect([r.statusCode, r.json().title], JSON.stringify(corpo)).toEqual([400, titulo]);
    }
    const antes = await docDe(cookie);
    const criada = await chamar(cookie, "POST", "/compras/agendas-pedidos", agenda(quem));
    expect(criada.statusCode, criada.body).toBe(201);
    const id = criada.json().data.id as string;
    const depois = await docDe(cookie);
    expect(depois.versao).toBe(antes.versao + 1);
    expect(depois.doc.agendas).toHaveLength(1);
    expect(depois.doc.agendas[0]).toMatchObject({ id, status: "ativa", inicio: AMANHA, hora: "08:00", produtoIds: ["p-refri-t", "p-agua-t"], excecoes: {} });
    // A tela: as próximas datas, o resumo da repetição, os produtos que podem entrar (sem o bloqueado nem o inativo) e os locais de venda.
    let r = await agendas(cookie);
    expect(r.podeEditar).toBe(true);
    expect(r.agendas[0]!.proximas.slice(0, 3).map((o) => o.data)).toEqual([dia(1), dia(2), dia(3)]);
    expect(r.agendas[0]!.resumo).toBe("Todo dia");
    expect(r.produtos.map((p) => [p.id, p.pode])).toEqual([
      ["p-agua-t", true],
      ["p-refri-t", true]
    ]);
    expect(r.locaisDeVenda).toEqual(["Geladeira"]);
    // Mover uma data e excluir outra; as demais continuam.
    expect((await chamar(cookie, "POST", `/compras/agendas-pedidos/${id}/mover-data`, { previsto: dia(2), data: dia(2), hora: "10:30" })).statusCode).toBe(200);
    expect((await chamar(cookie, "POST", `/compras/agendas-pedidos/${id}/cancelar-data`, { previsto: dia(3) })).statusCode).toBe(200);
    r = await agendas(cookie);
    expect(r.agendas[0]!.proximas.slice(0, 3).map((o) => [o.data, o.hora, o.movida])).toEqual([
      [dia(1), "08:00", false],
      [dia(2), "10:30", true],
      [dia(4), "08:00", false]
    ]);
    // Gerar o pedido agora: a ocorrência esperando envio, a solicitação sem quantidade e a tarefa na Agenda do responsável.
    const fora = await chamar(cookie, "POST", `/compras/agendas-pedidos/${id}/gerar`, { previsto: "2020-01-01" });
    expect([fora.statusCode, fora.json().title]).toEqual([400, "Esta data não está entre as próximas do agendamento."]);
    const gerado = await chamar(cookie, "POST", `/compras/agendas-pedidos/${id}/gerar`, { previsto: dia(1) });
    expect([gerado.statusCode, gerado.json().data]).toEqual([200, { criados: 1 }]);
    const { doc } = await docDe(cookie);
    expect(doc.ocorrencias).toHaveLength(1);
    expect(doc.ocorrencias[0]).toMatchObject({ agendaId: id, previsto: dia(1), situacao: "aguardando_conferencia" });
    expect(doc.solicitacoes).toEqual([expect.objectContaining({ id: doc.ocorrencias[0]!.solicitacaoId, origem: "agendamento", status: "rascunho", itens: [], agendaId: id })]);
    expect([doc.pedidos, doc.catalogo]).toEqual([COMPRAS().pedidos, COMPRAS().catalogo]);
    const t = await tarefas(cookie);
    expect(t).toEqual([
      expect.objectContaining({ vinculoRef: "compras:oc:" + doc.ocorrencias[0]!.id, titulo: "Fazer o pedido de compra: BEBIDAS TESTE", vinculoTela: "#/saidas-mercadorias/lancamentos/compras-solicitacao" })
    ]);
    // A mesma data não nasce duas vezes; a que virou pedido não pode ser excluída nem mudada.
    expect((await chamar(cookie, "POST", `/compras/agendas-pedidos/${id}/gerar`, { previsto: dia(1) })).statusCode).toBe(400);
    const naoCancela = await chamar(cookie, "POST", `/compras/agendas-pedidos/${id}/cancelar-data`, { previsto: dia(1) });
    expect([naoCancela.statusCode, naoCancela.json().title]).toEqual([400, "Esta data já virou pedido e não pode ser cancelada."]);
    expect((await agendas(cookie)).agendas[0]!.proximas[0]!.data).toBe(dia(2));
    // O agendador sem nada vencido não grava (nem cria versão nova).
    const v = (await docDe(cookie)).versao;
    expect((await chamar(cookie, "GET", "/compras/pedidos-compra")).statusCode).toBe(200);
    expect((await docDe(cookie)).versao).toBe(v);
  });

  it("o agendador: a data que chegou vira pedido ao abrir a tela ou o Pedido de Compra, uma vez só", async () => {
    const { cookie, conta } = await empresa();
    // Hoje às 00:00: a hora já passou, então o agendador cria o pedido de hoje.
    const id = (await chamar(cookie, "POST", "/compras/agendas-pedidos", agenda(conta.usuarioId, { inicio: HOJE, hora: "00:00", regra: { tipo: "nunca" } }))).json().data.id as string;
    // MER - Pedido de Compra (entrega 15) roda o agendador ao abrir: o pedido de hoje aparece para enviar, uma vez só.
    expect((await chamar(cookie, "GET", "/compras/pedidos-compra")).json().data.paraEnviar).toHaveLength(1);
    expect((await chamar(cookie, "GET", "/compras/pedidos-compra")).json().data.paraEnviar).toHaveLength(1);
    await agendas(cookie);
    const { doc } = await docDe(cookie);
    expect(doc.ocorrencias.map((o) => [o.agendaId, o.previsto])).toEqual([[id, HOJE]]);
    expect(doc.solicitacoes).toHaveLength(1);
    expect(await tarefas(cookie)).toHaveLength(1);
    // Sem repetição: depois do único pedido, nenhuma próxima data.
    expect((await agendas(cookie)).agendas[0]!.proximas).toEqual([]);
  });

  it("editar: sem 'a partir de' muda a série; com uma data depois do início, a antiga termina na véspera e uma nova continua", async () => {
    const { cookie, conta } = await empresa();
    const id = (await chamar(cookie, "POST", "/compras/agendas-pedidos", agenda(conta.usuarioId))).json().data.id as string;
    const mesma = await chamar(cookie, "PUT", `/compras/agendas-pedidos/${id}`, agenda(conta.usuarioId, { hora: "09:00" }));
    expect([mesma.statusCode, mesma.json().data]).toEqual([200, { id }]);
    expect((await docDe(cookie)).doc.agendas.map((a) => [a.id, a.hora])).toEqual([[id, "09:00"]]);
    const nova = await chamar(cookie, "PUT", `/compras/agendas-pedidos/${id}`, agenda(conta.usuarioId, { hora: "10:00", produtoIds: ["p-agua-t"], aPartirDe: dia(5) }));
    expect(nova.statusCode, nova.body).toBe(200);
    const novaId = nova.json().data.id as string;
    expect(novaId).not.toBe(id);
    const { doc } = await docDe(cookie);
    expect(doc.agendas.map((a) => [a.id, a.inicio, a.hora, a.termino, a.serieAnteriorId ?? ""])).toEqual([
      [id, AMANHA, "09:00", { tipo: "data", data: dia(4) }, ""],
      [novaId, dia(5), "10:00", { tipo: "nunca" }, id]
    ]);
    // Encerrar ("Excluir todas as futuras"): some da tela; o documento guarda a série encerrada.
    expect((await chamar(cookie, "POST", `/compras/agendas-pedidos/${novaId}/encerrar`)).statusCode).toBe(200);
    expect((await agendas(cookie)).agendas.map((a) => a.id)).toEqual([id]);
    expect((await docDe(cookie)).doc.agendas.find((a) => a.id === novaId)!.status).toBe("encerrada");
    expect((await chamar(cookie, "POST", `/compras/agendas-pedidos/${novaId}/encerrar`)).statusCode).toBe(404);
    expect((await chamar(cookie, "PUT", `/compras/agendas-pedidos/nao-existe`, agenda(conta.usuarioId))).statusCode).toBe(404);
    expect((await chamar(cookie, "PUT", `/compras/agendas-pedidos/${novaId}`, agenda(conta.usuarioId))).statusCode).toBe(404);
  });

  it("cada empresa vê só o seu; quem só vê compras lê e não grava; sem login, 401", async () => {
    const a = await empresa();
    const b = await empresa(null);
    const vazia = await agendas(b.cookie);
    expect([vazia.agendas, vazia.produtos]).toEqual([[], []]);
    // Sem documento do Compras, a gravação é recusada (como na Contagem de Estoque e no Catálogo).
    expect((await chamar(b.cookie, "POST", "/compras/agendas-pedidos", agenda(b.conta.usuarioId))).statusCode).toBe(409);
    const idA = (await chamar(a.cookie, "POST", "/compras/agendas-pedidos", agenda(a.conta.usuarioId))).json().data.id as string;
    expect((await agendas(b.cookie)).agendas).toEqual([]);
    expect((await chamar(b.cookie, "POST", `/compras/agendas-pedidos/${idA}/encerrar`)).statusCode).toBe(404);
    const cargo = (await chamar(a.cookie, "POST", "/cargos-acesso", { nome: "Só ver compras", permissoes: ["compras_visualizar"] })).json().data;
    const consulta = await criarConta("usuario", a.conta.empresaNome);
    await chamar(a.cookie, "PATCH", `/usuarios/${consulta.usuarioId}`, { cargos: [cargo.id] });
    const { cookie: c } = await entrar(app, consulta.email, consulta.senha);
    const lida = await agendas(c);
    expect([lida.podeEditar, lida.agendas.map((x) => x.id)]).toEqual([false, [idA]]);
    expect((await chamar(c, "POST", "/compras/agendas-pedidos", agenda(a.conta.usuarioId))).statusCode).toBe(403);
    expect((await chamar(c, "POST", `/compras/agendas-pedidos/${idA}/gerar`, { previsto: AMANHA })).statusCode).toBe(403);
    expect((await chamar(c, "GET", "/compras/pedidos-compra")).json().data.podeEnviar).toBe(false);
    const outroCargo = (await chamar(a.cookie, "POST", "/cargos-acesso", { nome: "Só lançamentos", permissoes: ["lancamentos_visualizar"] })).json().data;
    const semNada = await criarConta("usuario", a.conta.empresaNome);
    await chamar(a.cookie, "PATCH", `/usuarios/${semNada.usuarioId}`, { cargos: [outroCargo.id] });
    const { cookie: s } = await entrar(app, semNada.email, semNada.senha);
    expect((await chamar(s, "GET", "/compras/agendas-pedidos")).statusCode).toBe(403);
    expect((await app.inject({ method: "GET", url: "/api/compras/agendas-pedidos" })).statusCode).toBe(401);
  });
});
