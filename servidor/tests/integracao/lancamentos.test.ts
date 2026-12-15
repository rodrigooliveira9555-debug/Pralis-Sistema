import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { diaNegocio, somarDias } from "@cicluz/shared";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

let app: FastifyInstance;

beforeAll(async () => {
  app = await criarApp();
});

afterAll(async () => {
  await app.close();
  const { pool } = await import("../../api/src/banco/conexao.ts");
  await pool.end();
});

const hoje = () => diaNegocio(new Date());

// Empresa com cadastro financeiro e contas, como sairia das telas do site.
async function empresaPronta() {
  const admin = await criarConta("administrador");
  const { cookie } = await entrar(app, admin.email, admin.senha);
  const financeiro = {
    mercadorias: [{ id: "g0", name: "Cigarros", active: true, icon: 0, children: [] }],
    despesas: [
      { id: "g1", name: "Energia", active: true, icon: 0, children: [{ id: "g1s0", name: "Luz da loja", active: true, icon: 0 }] }
    ],
    vendas: [],
    retiradas: [{ id: "ret-g0", name: "Sócios", active: true, icon: 0, children: [] }],
    "tipos-venda": [],
    bandeiras: [],
    operadoras: []
  };
  await app.inject({
    method: "POST",
    url: "/api/documentos/importacao",
    headers: comSessao(cookie),
    payload: {
      itens: [
        { chave: "cicluz-financial-hierarchy-v1", valor: JSON.stringify(financeiro) },
        { chave: "cicluz-ti-groups-v1", valor: JSON.stringify({ contas: ["CNT Cofre"] }) }
      ]
    }
  });
  return { ...admin, cookie };
}

function lancar(cookie: string, categoria: string, corpo: Record<string, unknown>) {
  return app.inject({ method: "POST", url: `/api/lancamentos/${categoria}`, headers: comSessao(cookie), payload: corpo });
}

const base = () => ({
  dataReferencia: hoje(),
  dataVencimento: somarDias(hoje(), 10),
  observacao: "Conta de luz",
  valorOriginal: "300.00",
  contaNome: "CNT Cofre",
  grupoId: "g1s0"
});

describe("lançamentos", () => {
  it("cria despesa com juros calculado pelo servidor (2% sobre o valor, um arredondamento)", async () => {
    const admin = await empresaPronta();
    const resposta = await lancar(admin.cookie, "despesas", { ...base(), valorOriginal: "333.33", jurosTipo: "percentual", jurosValorInformado: "2" });
    expect(resposta.statusCode).toBe(201);
    const { id } = resposta.json().data;
    const detalhe = (await app.inject({ method: "GET", url: `/api/lancamentos/item/${id}`, headers: comSessao(admin.cookie) })).json().data;
    expect(detalhe).toMatchObject({ valorAcrescimo: "6.67", valorTotal: "340.00", grupoNome: "Luz da loja", pendenteDiscriminacao: true });
  });

  it("observação, conta e grupo do cadastro são conferidos", async () => {
    const admin = await empresaPronta();
    expect((await lancar(admin.cookie, "despesas", { ...base(), observacao: " " })).statusCode).toBe(400);
    expect((await lancar(admin.cookie, "despesas", { ...base(), contaNome: "Conta que não existe" })).json().code).toBe("CONTA_DESCONHECIDA");
    // Grupo de retirada não serve para despesa.
    expect((await lancar(admin.cookie, "despesas", { ...base(), grupoId: "ret-g0" })).json().code).toBe("GRUPO_DESCONHECIDO");
  });

  it("discriminação: soma diferente do valor bloqueia (D5) e o desconto geral é rateado com sobra no último (D4)", async () => {
    const admin = await empresaPronta();
    const itens = [
      { descricao: "Lâmpada", quantidade: "1", valorUnitario: "100" },
      { descricao: "Reator", quantidade: "1", valorUnitario: "100" },
      { descricao: "Fio", quantidade: "1", valorUnitario: "100" }
    ];
    const divergente = await lancar(admin.cookie, "despesas", { ...base(), valorOriginal: "299.00", itens });
    expect(divergente.statusCode).toBe(422);
    expect(divergente.json()).toMatchObject({ code: "DISCRIMINACAO_DIVERGENTE", details: { diferenca: "1.00", linhaProvavel: 1 } });

    const certo = await lancar(admin.cookie, "despesas", { ...base(), itens, descontoGeralTipo: "valor", descontoGeralValor: "10" });
    expect(certo.statusCode).toBe(201);
    const detalhe = (await app.inject({ method: "GET", url: `/api/lancamentos/item/${certo.json().data.id}`, headers: comSessao(admin.cookie) })).json().data;
    expect(detalhe.valorDesconto).toBe("10.00");
    expect(detalhe.valorTotal).toBe("290.00");
    expect(detalhe.itens.map((i: { valorTotalComDesconto: string }) => i.valorTotalComDesconto)).toEqual(["96.67", "96.67", "96.66"]);
  });

  it("retirada não tem discriminação nem desconto (D12)", async () => {
    const admin = await empresaPronta();
    const resposta = await lancar(admin.cookie, "retiradas", { ...base(), grupoId: "ret-g0", itens: [{ descricao: "x", valorUnitario: "300" }] });
    expect(resposta.statusCode).toBe(400);
  });

  it("data de pagamento: despesa retroativa só o administrador; retirada retroativa ninguém; usuário não paga", async () => {
    const admin = await empresaPronta();
    const ontem = somarDias(hoje(), -1);
    expect((await lancar(admin.cookie, "despesas", { ...base(), dataPagamento: ontem })).statusCode).toBe(201);
    expect((await lancar(admin.cookie, "retiradas", { ...base(), grupoId: "ret-g0", dataPagamento: ontem })).statusCode).toBe(400);

    const colega = await criarConta("usuario", admin.empresaNome);
    const { cookie } = await entrar(app, colega.email, colega.senha);
    expect((await lancar(cookie, "despesas", base())).statusCode).toBe(201);
    expect((await lancar(cookie, "despesas", { ...base(), dataPagamento: hoje() })).statusCode).toBe(403);
  });

  it("recorrência mensal cria a série inteira; só o administrador; cancelar apaga só as futuras não pagas", async () => {
    const admin = await empresaPronta();
    const corpo = { ...base(), dataVencimento: hoje(), dataPagamento: hoje(), recorrencia: { frequencia: "mes", repeticoes: 24 } };
    const criada = await lancar(admin.cookie, "despesas", corpo);
    expect(criada.statusCode).toBe(201);
    // Teto de 12 meses (D3): 24 pedidas → 13 datas (hoje + 12 meses).
    expect(criada.json().data).toMatchObject({ serie: 13, serieLimitada: true });

    const lista = (await app.inject({ method: "GET", url: "/api/lancamentos/despesas?pageSize=100", headers: comSessao(admin.cookie) })).json().data;
    expect(lista.total).toBe(13);
    const recorrenciaId = lista.lancamentos[0].recorrenciaId;

    const colega = await criarConta("usuario", admin.empresaNome);
    const { cookie } = await entrar(app, colega.email, colega.senha);
    expect((await lancar(cookie, "despesas", corpo)).statusCode).toBe(403);

    const cancelada = await app.inject({ method: "PATCH", url: `/api/lancamentos/series/${recorrenciaId}/cancelar`, headers: comSessao(admin.cookie) });
    expect(cancelada.json().data.removidas).toBe(12);
    const depois = (await app.inject({ method: "GET", url: "/api/lancamentos/despesas", headers: comSessao(admin.cookie) })).json().data;
    expect(depois.total).toBe(1);
  });

  it("lançamento pago: o usuário não edita; o administrador edita", async () => {
    const admin = await empresaPronta();
    const { id } = (await lancar(admin.cookie, "despesas", { ...base(), dataPagamento: hoje() })).json().data;
    const colega = await criarConta("usuario", admin.empresaNome);
    const { cookie } = await entrar(app, colega.email, colega.senha);
    const editar = (c: string) =>
      app.inject({ method: "PUT", url: `/api/lancamentos/item/${id}`, headers: comSessao(c), payload: { ...base(), dataPagamento: hoje(), observacao: "Luz corrigida" } });
    expect((await editar(cookie)).statusCode).toBe(403);
    expect((await editar(admin.cookie)).statusCode).toBe(200);
  });

  it("discriminar depois confere contra o valor já gravado; outra empresa não enxerga", async () => {
    const admin = await empresaPronta();
    const { id } = (await lancar(admin.cookie, "mercadorias", { ...base(), grupoId: "g0", valorOriginal: "50" })).json().data;
    const discriminar = (itens: unknown[]) =>
      app.inject({ method: "PATCH", url: `/api/lancamentos/item/${id}/discriminar`, headers: comSessao(admin.cookie), payload: { itens } });
    expect((await discriminar([{ descricao: "Maço", quantidade: "4", valorUnitario: "12" }])).statusCode).toBe(422);
    expect((await discriminar([{ descricao: "Maço", quantidade: "4", valorUnitario: "12.5", grupoId: "g0" }])).statusCode).toBe(200);

    const outra = await empresaPronta();
    const visto = await app.inject({ method: "GET", url: `/api/lancamentos/item/${id}`, headers: comSessao(outra.cookie) });
    expect(visto.statusCode).toBe(404);
  });

  it("valores fora do contrato voltam 400 (nada de 500 nem de casa cortada calada)", async () => {
    const admin = await empresaPronta();
    for (const ruim of [{ valorOriginal: -5 }, { valorOriginal: "10.999" }, { valorOriginal: 1e-7 }, { valorOriginal: 1e15 }]) {
      const resposta = await lancar(admin.cookie, "despesas", { ...base(), ...ruim });
      expect(resposta.statusCode, JSON.stringify(ruim)).toBe(400);
    }
    const itemRuim = await lancar(admin.cookie, "despesas", {
      ...base(),
      valorOriginal: "10",
      itens: [{ descricao: "x", quantidade: "0", valorUnitario: "10" }]
    });
    expect(itemRuim.statusCode).toBe(400);
    const jurosEmReaisComTresCasas = await lancar(admin.cookie, "despesas", { ...base(), jurosTipo: "valor", jurosValorInformado: "1.234" });
    expect(jurosEmReaisComTresCasas.statusCode).toBe(400);
  });

  it("edição concorrente: quem salva com a versão velha recebe 409 e nada se perde", async () => {
    const admin = await empresaPronta();
    const { id } = (await lancar(admin.cookie, "despesas", base())).json().data;
    const aberto = (await app.inject({ method: "GET", url: `/api/lancamentos/item/${id}`, headers: comSessao(admin.cookie) })).json().data;
    // Outra pessoa discrimina primeiro.
    const discriminou = await app.inject({
      method: "PATCH",
      url: `/api/lancamentos/item/${id}/discriminar`,
      headers: comSessao(admin.cookie),
      payload: { itens: [{ descricao: "Luz", valorUnitario: "300" }], atualizadoEmBase: aberto.atualizadoEm }
    });
    expect(discriminou.statusCode).toBe(200);
    // A primeira tela, ainda com a versão antiga, tenta salvar sem itens.
    const atrasada = await app.inject({
      method: "PUT",
      url: `/api/lancamentos/item/${id}`,
      headers: comSessao(admin.cookie),
      payload: { ...base(), observacao: "Luz", atualizadoEmBase: aberto.atualizadoEm }
    });
    expect(atrasada.statusCode).toBe(409);
    expect(atrasada.json().code).toBe("LANCAMENTO_ALTERADO");
    const depois = (await app.inject({ method: "GET", url: `/api/lancamentos/item/${id}`, headers: comSessao(admin.cookie) })).json().data;
    expect(depois.itens).toHaveLength(1);
  });

  it("lista por período e situação com total", async () => {
    const admin = await empresaPronta();
    await lancar(admin.cookie, "despesas", { ...base(), valorOriginal: "10" });
    await lancar(admin.cookie, "despesas", { ...base(), valorOriginal: "20", dataPagamento: hoje() });
    const pendentes = (await app.inject({ method: "GET", url: "/api/lancamentos/despesas?situacao=pendentes", headers: comSessao(admin.cookie) })).json().data;
    expect(pendentes).toMatchObject({ total: 1, valorTotal: "10.00" });
    const todos = (await app.inject({ method: "GET", url: "/api/lancamentos/despesas", headers: comSessao(admin.cookie) })).json().data;
    expect(todos).toMatchObject({ total: 2, valorTotal: "30.00" });
  });
});

// Credor Colaborador da Despesa (0087, 15/12/2026): DES - Despesas Colaboradores. Dados fictícios, direto no banco (o cadastro do DP tem
// teste próprio).
describe("lançamentos: credor Colaborador", () => {
  async function colaborador(empresaId: string, id: string, nome: string, situacao = "ativo") {
    const { pool } = await import("../../api/src/banco/conexao.ts");
    await pool.query(
      `INSERT INTO colaboradores (empresa_id, id, situacao, nome, cpf_cifrado, cpf_hash) VALUES ($1, $2, $3, $4, 'ficticio', $5)`,
      [empresaId, id, situacao, nome, "hash-" + id]
    );
  }
  const doColaborador = (cookie: string, id: string) =>
    app.inject({ method: "GET", url: `/api/lancamentos/despesas?credorTipo=colaborador&credorId=${id}`, headers: comSessao(cookie) });

  it("grava o colaborador com o nome do cadastro, lista só as despesas dele e a série leva o credor", async () => {
    const admin = await empresaPronta();
    await colaborador(admin.empresaId, "col-a", "Pessoa Fictícia A");
    await colaborador(admin.empresaId, "col-b", "Pessoa Fictícia B");
    const r = await lancar(admin.cookie, "despesas", { ...base(), valorOriginal: "45.50", credor: { tipo: "colaborador", id: "col-a" } });
    expect(r.statusCode).toBe(201);
    await lancar(admin.cookie, "despesas", { ...base(), credor: { tipo: "colaborador", id: "col-b" } });
    await lancar(admin.cookie, "despesas", base());
    await lancar(admin.cookie, "despesas", {
      ...base(),
      valorOriginal: "10",
      credor: { tipo: "colaborador", id: "col-a" },
      recorrencia: { frequencia: "mes", repeticoes: 2, diasSemana: [] }
    });
    const lista = (await doColaborador(admin.cookie, "col-a")).json().data;
    expect(lista).toMatchObject({ total: 3, valorTotal: "65.50" });
    expect(lista.lancamentos.every((l: { credorNome: string }) => l.credorNome === "Pessoa Fictícia A")).toBe(true);
    const detalhe = (await app.inject({ method: "GET", url: `/api/lancamentos/item/${r.json().data.id}`, headers: comSessao(admin.cookie) })).json().data;
    expect(detalhe).toMatchObject({ credorTipo: "colaborador", credorId: "col-a", credorNome: "Pessoa Fictícia A" });
    // Tipo sem id (ou id sem tipo) no filtro: 400.
    expect((await app.inject({ method: "GET", url: "/api/lancamentos/despesas?credorId=col-a", headers: comSessao(admin.cookie) })).statusCode).toBe(400);
  });

  it("colaborador de outra empresa, inexistente ou cancelado não vira credor; só a Despesa grava", async () => {
    const admin = await empresaPronta();
    const outra = await empresaPronta();
    await colaborador(outra.empresaId, "col-x", "Pessoa de Outra Empresa");
    await colaborador(admin.empresaId, "col-c", "Pessoa Cancelada", "cancelado");
    await colaborador(admin.empresaId, "col-d", "Pessoa Desligada", "inativo");
    const com = (id: string) => ({ ...base(), credor: { tipo: "colaborador", id } });
    expect((await lancar(admin.cookie, "despesas", com("col-x"))).json().code).toBe("CREDOR_DESCONHECIDO");
    expect((await lancar(admin.cookie, "despesas", com("nao-existe"))).json().code).toBe("CREDOR_DESCONHECIDO");
    expect((await lancar(admin.cookie, "despesas", com("col-c"))).json().code).toBe("CREDOR_DESCONHECIDO");
    // Desligado continua recebendo despesa (ex.: rescisão).
    expect((await lancar(admin.cookie, "despesas", com("col-d"))).statusCode).toBe(201);
    const mercadoria = await lancar(admin.cookie, "mercadorias", { ...base(), grupoId: "g0", credor: { tipo: "colaborador", id: "col-d" } });
    expect(mercadoria.json().code).toBe("CREDOR_SO_NA_DESPESA");
    expect((await lancar(admin.cookie, "despesas", { ...base(), credor: { tipo: "fornecedor", id: "f1" } })).statusCode).toBe(400);
  });

  it("edição: sem o campo o credor fica; null tira; trocar confere de novo", async () => {
    const admin = await empresaPronta();
    await colaborador(admin.empresaId, "col-e", "Pessoa Fictícia E");
    await colaborador(admin.empresaId, "col-f", "Pessoa Fictícia F");
    const id = (await lancar(admin.cookie, "despesas", { ...base(), credor: { tipo: "colaborador", id: "col-e" } })).json().data.id;
    const editar = (corpo: Record<string, unknown>) =>
      app.inject({ method: "PUT", url: `/api/lancamentos/item/${id}`, headers: comSessao(admin.cookie), payload: { ...base(), ...corpo } });
    const ler = async () => (await app.inject({ method: "GET", url: `/api/lancamentos/item/${id}`, headers: comSessao(admin.cookie) })).json().data;
    expect((await editar({ observacao: "Vale-transporte" })).statusCode).toBe(200);
    expect(await ler()).toMatchObject({ credorId: "col-e", observacao: "Vale-transporte" });
    expect((await editar({ credor: { tipo: "colaborador", id: "col-f" } })).statusCode).toBe(200);
    expect(await ler()).toMatchObject({ credorId: "col-f", credorNome: "Pessoa Fictícia F" });
    expect((await editar({ credor: null })).statusCode).toBe(200);
    expect(await ler()).toMatchObject({ credorTipo: null, credorId: null, credorNome: null });
  });

  it("cadastro cancelado depois: a despesa dele continua editável, mas ninguém troca PARA ele; outra empresa não acha pelo filtro", async () => {
    const admin = await empresaPronta();
    const outra = await empresaPronta();
    await colaborador(admin.empresaId, "col-g", "Pessoa Fictícia G");
    await colaborador(admin.empresaId, "col-h", "Pessoa Fictícia H", "cancelado");
    const id = (await lancar(admin.cookie, "despesas", { ...base(), credor: { tipo: "colaborador", id: "col-g" } })).json().data.id;
    const { pool } = await import("../../api/src/banco/conexao.ts");
    await pool.query(`UPDATE colaboradores SET situacao = 'cancelado' WHERE empresa_id = $1 AND id = 'col-g'`, [admin.empresaId]);
    const editar = (credorId: string) =>
      app.inject({
        method: "PUT",
        url: `/api/lancamentos/item/${id}`,
        headers: comSessao(admin.cookie),
        payload: { ...base(), observacao: "Vale", credor: { tipo: "colaborador", id: credorId } }
      });
    expect((await editar("col-g")).statusCode).toBe(200);
    expect((await editar("col-h")).json().code).toBe("CREDOR_DESCONHECIDO");
    expect((await doColaborador(outra.cookie, "col-g")).json().data).toMatchObject({ total: 0 });
  });

  it("sem acesso ao DP: não vê de quem é, não filtra, não liga e a edição não apaga o credor (Marco, 15/12/2026)", async () => {
    const admin = await empresaPronta();
    await colaborador(admin.empresaId, "col-i", "Pessoa Fictícia I");
    const id = (await lancar(admin.cookie, "despesas", { ...base(), credor: { tipo: "colaborador", id: "col-i" } })).json().data.id;
    // Usuário com Lançamentos e sem DP (como o cargo Caixa).
    const { pool } = await import("../../api/src/banco/conexao.ts");
    const u = await criarConta("usuario", admin.empresaNome);
    await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [u.usuarioId]);
    const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, 'Só lançamentos') RETURNING id`, [admin.empresaId]);
    for (const permissao of ["lancamentos_visualizar", "lancamentos_criar", "lancamentos_editar"]) {
      await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, $2)`, [rows[0]!.id, permissao]);
    }
    await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [u.usuarioId, rows[0]!.id]);
    const { cookie } = await entrar(app, u.email, u.senha);
    const detalhe = (await app.inject({ method: "GET", url: `/api/lancamentos/item/${id}`, headers: comSessao(cookie) })).json().data;
    expect(detalhe).toMatchObject({ credorTipo: "colaborador", credorId: null, credorNome: null });
    const lista = (await app.inject({ method: "GET", url: "/api/lancamentos/despesas", headers: comSessao(cookie) })).json().data;
    expect(lista.lancamentos[0]).toMatchObject({ credorId: null, credorNome: null });
    expect((await doColaborador(cookie, "col-i")).json().code).toBe("CREDOR_SO_DP");
    expect((await lancar(cookie, "despesas", { ...base(), credor: { tipo: "colaborador", id: "col-i" } })).json().code).toBe("CREDOR_SO_DP");
    const editar = (credor: unknown) =>
      app.inject({ method: "PUT", url: `/api/lancamentos/item/${id}`, headers: comSessao(cookie), payload: { ...base(), observacao: "Vale", credor } });
    expect((await editar(null)).statusCode).toBe(200);
    const visto = (await app.inject({ method: "GET", url: `/api/lancamentos/item/${id}`, headers: comSessao(admin.cookie) })).json().data;
    expect(visto).toMatchObject({ observacao: "Vale", credorId: "col-i", credorNome: "Pessoa Fictícia I" });
    expect((await editar({ tipo: "colaborador", id: "col-i" })).json().code).toBe("CREDOR_SO_DP");
  });
});
