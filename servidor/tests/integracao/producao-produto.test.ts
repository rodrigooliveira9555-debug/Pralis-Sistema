import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";
import { criarFabricado, editarFabricado } from "./fabricado.ts";

// MER - Produção do Produto na tabela (0028) e estoques de horário (0029, documento da Ficha 8.3). Dados 100% fictícios.
let app: FastifyInstance;

beforeAll(async () => {
  app = await criarApp();
});

afterAll(async () => {
  await app.close();
  const { pool } = await import("../../api/src/banco/conexao.ts");
  await pool.end();
});

const GRUPOS = {
  mercadorias: [
    { id: "g10", name: "FAB. PRÓPRIA PROD FINAL", papelProducao: "final", active: true, icon: 0, children: [] },
    { id: "g11", name: "FAB. PRÓPRIA PROD BASE", papelProducao: "base", active: true, icon: 0, children: [] }
  ],
  despesas: [], vendas: [], retiradas: [], "tipos-venda": [], bandeiras: [], operadoras: []
};

async function loja() {
  const admin = await criarConta("administrador");
  const { cookie } = await entrar(app, admin.email, admin.senha);
  const chamar = (method: "GET" | "POST" | "PUT", url: string, payload?: unknown) =>
    app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
  const doc = (chave: string, valor: unknown) => ({ chave, valor: JSON.stringify(valor) });
  await chamar("POST", "/documentos/importacao", { itens: [
    doc("cicluz-financial-hierarchy-v1", GRUPOS),
    doc("cicluz-compras-v1", { empresas: [{ id: "emp-m", nomeFantasia: "Matriz" }, { id: "emp-f", nomeFantasia: "Filial" }] })
  ] });
  // Fabricado pelo cadastro de produtos (Bloco B), com o Como se pede mais simples (montado, base do estoque).
  const ficha = async (nome: string, extra: Record<string, unknown> = {}) => {
    const { r, ficha: f } = await criarFabricado(chamar, { nome, papel: "final", montagem: true, baseDoEstoque: true, modelo: "direto", ...extra });
    return { statusCode: r.statusCode, json: () => (f ? { data: f } : r.json()) };
  };
  return { admin, chamar, ficha };
}

describe("MER - Produção do Produto na tabela (0028)", () => {
  it("copia o que estava no documento da Produção uma vez; grava com versão; confere cozinha e unidades", async () => {
    const { chamar, ficha } = await loja();
    const pao = (await ficha("Pão de sal")).json().data.produto;
    // O que a tela antiga tinha guardado no documento (cozinha, conferência e por unidade).
    const producao = { versao: 1, produtos: [{ produtoId: pao.id, localProducaoId: "lp-1", localEstoqueId: "", conferencia: "2", porUnidade: { "emp-f": { comEstoque: false, conferencia: "" } }, formato: { antigo: true } }],
      locaisProducao: [{ id: "lp-1", nome: "Cozinha Central", ativo: true }, { id: "lp-2", nome: "Cozinha Velha", ativo: false }], fichas: [], agendas: [], ocorrencias: [], pedidos: [], ordens: [], ingredientes: [] };
    await chamar("PUT", "/documentos", { itens: [{ chave: "cicluz-producao-v1", valor: JSON.stringify(producao), versaoBase: 0 }] });
    const r1 = (await chamar("GET", "/fichas/resumo")).json().data.find((x: { produtoId: string }) => x.produtoId === pao.id);
    expect([r1.producao, r1.versaoProducao]).toEqual([{ localProducaoId: "lp-1", localEstoqueId: null, conferencia: "2", porUnidade: { "emp-f": { comEstoque: false, conferencia: "" } } }, 1]);
    // Grava com a versão; a regra vazia por unidade não é guardada e empresa que não existe é ignorada.
    const g = await chamar("PUT", `/fichas/item/${pao.id}/producao`, { producao: { localProducaoId: "lp-1", conferencia: "1", porUnidade: { "emp-m": { comEstoque: null, conferencia: "" }, "emp-x": { comEstoque: true, conferencia: "" } } }, versao: 1 });
    expect([g.statusCode, g.json().data.versao, g.json().data.producao.porUnidade]).toEqual([200, 2, {}]);
    expect((await chamar("PUT", `/fichas/item/${pao.id}/producao`, { producao: { conferencia: "2" }, versao: 1 })).json().code).toBe("CADASTRO_ALTERADO");
    // Cozinha inativa não pode ser escolhida; cozinha que não existe também não.
    expect((await chamar("PUT", `/fichas/item/${pao.id}/producao`, { producao: { localProducaoId: "lp-2" }, versao: 2 })).json().title).toBe("O local de produção escolhido está inativo.");
    expect((await chamar("PUT", `/fichas/item/${pao.id}/producao`, { producao: { localProducaoId: "lp-9" }, versao: 2 })).json().title).toBe("O local de produção escolhido não existe mais.");
    // A cópia do documento é uma vez só: o que foi gravado na tabela vale (o documento fica como estava).
    const r2 = (await chamar("GET", "/fichas/resumo")).json().data.find((x: { produtoId: string }) => x.produtoId === pao.id);
    expect([r2.producao.conferencia, r2.versaoProducao]).toEqual(["1", 2]);
  });

  it("sem a Etapa 1 da Ficha não há Produção do Produto; outra empresa não grava no produto desta", async () => {
    const a = await loja();
    const b = await loja();
    const pao = (await a.ficha("Pão francês")).json().data.produto;
    const r = await b.chamar("PUT", `/fichas/item/${pao.id}/producao`, { producao: { conferencia: "1" }, versao: null });
    expect([r.statusCode, r.json().title]).toEqual([400, "Faça antes a Etapa 1 da Ficha do Produto (como se pede)."]);
    expect((await a.chamar("PUT", `/fichas/item/${pao.id}/producao`, { producao: { conferencia: "1" }, versao: null })).statusCode).toBe(200);
  });
});

describe("Estoques de horário (0029)", () => {
  it("cadastro: janela com fim depois do início, nome único; a Ficha liga os estoques ao produto sem janelas que se cruzam", async () => {
    const { chamar, ficha } = await loja();
    const criar = (e: Record<string, unknown>) => chamar("POST", "/estoques-horario", { forma: "manual", regraSobra: "proximo", ...e });
    const p1 = (await criar({ nome: "Pães 1", janelaInicio: "06:00", janelaFim: "09:00", forma: "automatico" })).json().data;
    const p2 = (await criar({ nome: "Pães 2", janelaInicio: "09:00", janelaFim: "12:00", regraSobra: "reaproveitamento" })).json().data;
    const p3 = (await criar({ nome: "Pães 3", janelaInicio: "08:00", janelaFim: "10:00", regraSobra: "perda" })).json().data;
    expect((await criar({ nome: "pães 1", janelaInicio: "13:00", janelaFim: "15:00" })).json().code).toBe("NOME_EM_USO");
    expect((await criar({ nome: "Tarde", janelaInicio: "15:00", janelaFim: "14:00" })).json().code).toBe("VALIDATION_ERROR");
    const base = { modelo: "estoque_horario", montagem: false, baseDoEstoque: null };
    // Montado do estoque: mínimo 1 em múltiplos; o automático pede a quantidade fixa diária (EH.04).
    const semQtd = await ficha("Pão de sal", { ...base, montagem: true, baseDoEstoque: true, estoquesHorario: [{ estoqueId: p1.id }] });
    expect(semQtd.json().title).toBe("Informe a quantidade fixa diária de Pães 1 (pedido automático).");
    const cruzando = await ficha("Pão de sal", { ...base, montagem: true, baseDoEstoque: true, estoquesHorario: [{ estoqueId: p1.id, quantidadePadrao: 20 }, { estoqueId: p3.id }] });
    expect(cruzando.json().title).toBe("As janelas de Pães 1 e Pães 3 se cruzam: o mesmo produto não pode ter dois estoques ao mesmo tempo.");
    const okFicha = await ficha("Pão de sal", { ...base, montagem: true, baseDoEstoque: true, estoquesHorario: [{ estoqueId: p1.id, quantidadePadrao: 20, horarioLimite: "04:30" }, { estoqueId: p2.id }] });
    expect(okFicha.statusCode).toBe(201);
    const pao = okFicha.json().data;
    expect(pao.comoSePede.estoquesHorario).toEqual([{ estoqueId: p1.id, quantidadePadrao: 20, horarioLimite: "04:30" }, { estoqueId: p2.id, quantidadePadrao: null, horarioLimite: null }]);
    const resumo = (await chamar("GET", "/fichas/resumo")).json().data[0];
    expect(resumo.estoquesHorario.map((e: { nome: string; forma: string; regraSobra: string }) => [e.nome, e.forma, e.regraSobra])).toEqual([["Pães 1", "automatico", "proximo"], ["Pães 2", "manual", "reaproveitamento"]]);
    // A lista do cadastro conta os produtos de cada estoque.
    const lista = (await chamar("GET", "/estoques-horario")).json().data;
    expect(lista.map((e: { nome: string; produtos: number }) => [e.nome, e.produtos])).toEqual([["Pães 1", 1], ["Pães 3", 0], ["Pães 2", 1]]);
    // Mudar a janela de Pães 2 para cruzar a de Pães 1 (do mesmo produto) é recusado; sem cruzar, passa.
    const cruza = await chamar("PUT", `/estoques-horario/${p2.id}`, { estoque: { nome: "Pães 2", janelaInicio: "08:30", janelaFim: "12:00", forma: "manual", regraSobra: "reaproveitamento" }, versao: p2.versao });
    expect(cruza.json().title).toBe("Com esta janela, um produto deste estoque fica com a janela cruzando a de Pães 1.");
    const muda = await chamar("PUT", `/estoques-horario/${p2.id}`, { estoque: { nome: "Pães 2", janelaInicio: "09:30", janelaFim: "12:00", forma: "manual", regraSobra: "perda", ativo: false }, versao: p2.versao });
    expect([muda.statusCode, muda.json().data.regraSobra, muda.json().data.ativo]).toEqual([200, "perda", false]);
    // Estoque inativo que o produto já tinha continua; trocar o modelo tira a ligação.
    const fichaAtual = (await chamar("GET", `/fichas/item/${pao.produto.id}`)).json().data;
    const outra = await editarFabricado(chamar, pao.produto.id, { nome: "Pão de sal", ...fichaAtual.comoSePede, modelo: "direto", estoquesHorario: [] });
    expect([outra.r.statusCode, outra.ficha.comoSePede.estoquesHorario]).toEqual([200, []]);
  });

  it("outra empresa não vê nem usa os estoques desta", async () => {
    const a = await loja();
    const b = await loja();
    const e = (await a.chamar("POST", "/estoques-horario", { nome: "Pães 1", janelaInicio: "06:00", janelaFim: "09:00", forma: "manual", regraSobra: "perda" })).json().data;
    expect((await b.chamar("GET", "/estoques-horario")).json().data).toEqual([]);
    const r = await b.ficha("Broa", { modelo: "estoque_horario", montagem: true, baseDoEstoque: true, estoquesHorario: [{ estoqueId: e.id }] });
    expect(r.json().title).toBe("Um dos estoques de horário não existe mais ou está inativo.");
    expect((await b.chamar("PUT", `/estoques-horario/${e.id}`, { estoque: { nome: "X", janelaInicio: "06:00", janelaFim: "09:00", forma: "manual", regraSobra: "perda" }, versao: 1 })).statusCode).toBe(404);
  });
});
