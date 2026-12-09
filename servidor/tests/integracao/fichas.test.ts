import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Ficha do Produto de Produção — Etapa 1 (passo 4, migration 0026). Exemplos do documento do Rodrigo; dados 100% fictícios.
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
    { id: "g10", name: "FAB. PRÓPRIA PROD FINAL", papelProducao: "final", active: true, icon: 0, children: [{ id: "g10s0", name: "PANIFICAÇÃO", active: true, icon: 0 }] },
    { id: "g11", name: "FAB. PRÓPRIA PROD BASE", papelProducao: "base", active: true, icon: 0, children: [] },
    { id: "g3", name: "BEBIDAS", active: true, icon: 0, children: [] }
  ],
  despesas: [], vendas: [], retiradas: [], "tipos-venda": [], bandeiras: [], operadoras: []
};

const chamar = (cookie: string, method: "GET" | "POST" | "PUT", url: string, payload?: unknown) =>
  app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });

/** Empresa com os grupos de fabricação, o processo Assa e o forno turbo com assadeiras (8 de 70x60 por ciclo). */
async function cozinha(grupos: unknown = GRUPOS) {
  const admin = await criarConta("administrador");
  const { cookie } = await entrar(app, admin.email, admin.senha);
  await chamar(cookie, "POST", "/documentos/importacao", { itens: [{ chave: "cicluz-financial-hierarchy-v1", valor: JSON.stringify(grupos) }] });
  const assa = (await chamar(cookie, "POST", "/patrimonio/tipos-processo", { nome: "Assa" })).json().data;
  const frita = (await chamar(cookie, "POST", "/patrimonio/tipos-processo", { nome: "Frita" })).json().data;
  const bem = (id: string, extra: Record<string, unknown>) => chamar(cookie, "POST", "/patrimonio/bens", { id, numero: null, nome: id, categoria: "MAC", situacao: "ativo", localId: null, processoIds: [], utensilioIds: [], dados: {}, ...extra });
  await bem("bem-7030", { categoria: "UTS", nome: "ASSADEIRA 70X30" });
  await bem("bem-6060", { categoria: "UTS", nome: "ASSADEIRA 70X60", dados: { equivalencias: [{ utensilioId: "bem-7030", quantidade: 2 }] } });
  await bem("bem-forno", { nome: "FORNO TURBO", processoIds: [assa.id], utensilioIds: ["bem-6060", "bem-7030"], dados: { energia: "gas", consumoGas: { valor: 1, unidade: "kg/h" }, ciclos: [{ tipo: "discreto", unidade: "UTS", utensilioId: "bem-6060", maximo: 8 }] } });
  await bem("bem-fritadeira", { nome: "FRITADEIRA", processoIds: [frita.id], dados: { energia: "eletrica", potenciaW: 3000, ciclos: [{ tipo: "continuo", unidade: "UN", maximo: 50, tempoMin: 60 }] } });
  await bem("bem-sem-ciclo", { nome: "FORNO VELHO", processoIds: [assa.id], dados: { usadoNaProducao: true, energia: "gas" } });
  return { admin, cookie, assa, frita };
}

const paoDeSal = (assaId: string, extra: Record<string, unknown> = {}) => ({
  nome: "Pão de sal", papel: "final", processoId: assaId, equipamentoId: "bem-forno",
  utensilios: [{ utensilioId: "bem-6060", quantidade: 30 }, { utensilioId: "bem-7030", quantidade: 15 }],
  minimo: 30, utensilioPadraoId: "bem-6060", multiplo: true, maximo: 600, modelo: "estoque", modoEstoque: "automatico", estoqueMin: 60, estoqueMax: 300, ...extra
});

describe("Ficha do Produto, Etapa 1", () => {
  it("o pão de sal nasce na Ficha: fabricado final, ficha pendente, no grupo PROD FINAL, com a regra e os utensílios", async () => {
    const { admin, cookie, assa } = await cozinha();
    const r = await chamar(cookie, "POST", "/fichas", paoDeSal(assa.id));
    expect(r.statusCode).toBe(201);
    const f = r.json().data;
    expect([f.produto.nome, f.produto.papel, f.produto.situacaoFicha, f.versaoRegra]).toEqual(["PÃO DE SAL", "final", "pendente", 1]);
    expect(f.ficha.marca).toBeNull();
    expect(f.ficha.utensilios).toEqual([{ utensilioId: "bem-6060", quantidade: 30, unidade: "un" }, { utensilioId: "bem-7030", quantidade: 15, unidade: "un" }]);
    expect([f.ficha.minimo, f.ficha.maximo, f.ficha.modoEstoque, f.ficha.estoqueMin]).toEqual([30, 600, "automatico", 60]);
    const produto = (await chamar(cookie, "GET", `/produtos/item/${f.produto.id}`)).json().data;
    expect([produto.origem, produto.grupoId, produto.tipo, produto.liberadoCompra, produto.dados.estoqueMax]).toEqual(["fabricado", "g10", "transformacao", false, 300]);
    const lista = (await chamar(cookie, "GET", "/fichas")).json().data;
    expect(lista).toEqual([{ id: f.produto.id, codigoInterno: f.produto.codigoInterno, nome: "PÃO DE SAL", papel: "final", situacaoFicha: "pendente", ativo: true, temEtapa1: true }]);
    // Opções: o forno sem ciclo fica pendente (RI05); o forno turbo dá 8 de 70x60 ou 16 de 70x30 por ciclo; a marca é a da empresa.
    const op = (await chamar(cookie, "GET", "/fichas/opcoes")).json().data;
    const forno = op.equipamentos.find((e: { id: string }) => e.id === "bem-forno");
    expect(forno.utensilios.map((u: { nome: string; porCiclo: number }) => [u.nome, u.porCiclo])).toEqual([["ASSADEIRA 70X60", 8], ["ASSADEIRA 70X30", 16]]);
    expect(op.equipamentos.find((e: { id: string }) => e.id === "bem-sem-ciclo").faltas.length).toBeGreaterThan(0);
    expect(op.marcaPadrao).toBe(admin.empresaNome);
  });

  it("recusa o que a regra não deixa: processo que o equipamento não faz, equipamento pendente, utensílio de fora, mínimo solto, base com pedido", async () => {
    const { cookie, assa, frita } = await cozinha();
    const codigo = async (extra: Record<string, unknown>) => (await chamar(cookie, "POST", "/fichas", paoDeSal(assa.id, extra))).json();
    expect((await codigo({ processoId: frita.id })).title).toMatch(/não faz o processo/);
    expect((await codigo({ equipamentoId: "bem-sem-ciclo" })).title).toMatch(/pendente/);
    expect((await codigo({ utensilios: [{ utensilioId: "bem-forno", quantidade: 3 }], utensilioPadraoId: "bem-forno", minimo: 3 })).title).toMatch(/não é deste equipamento/);
    expect((await codigo({ minimo: 20 })).title).toMatch(/cabe em um dos utensílios/);
    expect((await codigo({ maximo: 610 })).code).toBe("VALIDATION_ERROR"); // máximo fora dos múltiplos: a própria validação recusa
    expect((await codigo({ nome: "Pão de sal 50g" })).code).toBe("VALIDATION_ERROR");
    expect((await codigo({ papel: "base" })).code).toBe("VALIDATION_ERROR"); // base não tem modelo de pedido
    // Nada foi criado nas recusas.
    expect((await chamar(cookie, "GET", "/fichas")).json().data).toEqual([]);
  });

  it("contínuo pede a capacidade por hora, sem utensílios", async () => {
    const { cookie, frita } = await cozinha();
    const coxinha = { nome: "Coxinha", papel: "final", processoId: frita.id, equipamentoId: "bem-fritadeira", utensilios: [], capacidadeHora: 120, minimo: 10, multiplo: true, modelo: "direto", janelaInicio: "06:00", janelaFim: "09:00", horarioLimite: "04:30" };
    const r = await chamar(cookie, "POST", "/fichas", coxinha);
    expect(r.statusCode).toBe(201);
    expect([r.json().data.ficha.capacidadeHora, r.json().data.ficha.janelaFim, r.json().data.ficha.horarioLimite]).toEqual([120, "09:00", "04:30"]);
    expect((await chamar(cookie, "POST", "/fichas", { ...coxinha, capacidadeHora: null })).json().title).toMatch(/capacidade por hora/);
  });

  it("montado: base do estoque sai de 1 em 1; base feita na hora herda o mínimo e os múltiplos dela", async () => {
    const { cookie, assa } = await cozinha();
    const paoDeLo = (await chamar(cookie, "POST", "/fichas", { ...paoDeSal(assa.id), nome: "Pão de ló", papel: "base", utensilios: [{ utensilioId: "bem-6060", quantidade: 5 }], minimo: 5, maximo: null, modelo: null, modoEstoque: null })).json().data;
    expect(paoDeLo.produto.papel).toBe("base");
    const torta = { nome: "Torta confeitada", papel: "final", montagem: true, processoId: null, equipamentoId: null, utensilios: [], modelo: "direto" };
    const doEstoque = (await chamar(cookie, "POST", "/fichas", { ...torta, baseDoEstoque: true })).json().data;
    expect([doEstoque.ficha.montagem, doEstoque.ficha.minimo, doEstoque.ficha.multiplo]).toEqual([true, 1, true]);
    const naHora = (await chamar(cookie, "POST", "/fichas", { ...torta, nome: "Torta de brigadeiro", baseDoEstoque: false, baseProdutoId: paoDeLo.produto.id })).json().data;
    expect([naHora.ficha.minimo, naHora.ficha.multiplo, naHora.ficha.baseProdutoId]).toEqual([5, true, paoDeLo.produto.id]);
    const produtoBase = (await chamar(cookie, "GET", `/produtos/item/${paoDeLo.produto.id}`)).json().data;
    expect([produtoBase.grupoId, produtoBase.papelProducao]).toEqual(["g11", "base"]);
  });

  it("editar: versão velha recusada; trocar final por base troca o grupo; fabricado antigo sem Etapa 1 ganha a regra", async () => {
    const { cookie, assa } = await cozinha();
    const f = (await chamar(cookie, "POST", "/fichas", paoDeSal(assa.id))).json().data;
    const editar = (ficha: Record<string, unknown>, versaoProduto: number, versaoRegra: number | null) => chamar(cookie, "PUT", `/fichas/item/${f.produto.id}`, { ficha, versaoProduto, versaoRegra });
    const ok = await editar({ ...paoDeSal(assa.id), maximo: 900 }, f.produto.versao, f.versaoRegra);
    expect([ok.statusCode, ok.json().data.ficha.maximo, ok.json().data.versaoRegra]).toEqual([200, 900, 2]);
    expect((await editar(paoDeSal(assa.id), f.produto.versao, f.versaoRegra)).json().code).toBe("FICHA_ALTERADA");
    const atual = ok.json().data;
    const virouBase = await editar({ ...paoDeSal(assa.id), papel: "base", modelo: null, modoEstoque: null }, atual.produto.versao, atual.versaoRegra);
    expect(virouBase.json().data.produto.papel).toBe("base");
    expect((await chamar(cookie, "GET", `/produtos/item/${f.produto.id}`)).json().data.grupoId).toBe("g11");

    // Fabricado que veio de antes da Ficha (transferido do aparelho, grupo de fabricação): aparece sem a Etapa 1 e a primeira gravação a cria.
    const lote = { produtos: [{ id: "p-broa", codigoInterno: "13500", nome: "BROA", descricao: "BROA", tipo: "transformacao", status: "ativo", liberadoCompra: true, calculoAutomatico: false, grupoId: "g10", dados: {} }], maiorCodigo: 13500 };
    expect((await chamar(cookie, "POST", "/produtos/transferencia", lote)).statusCode).toBe(200);
    const antigo = { id: "p-broa" };
    expect((await chamar(cookie, "GET", "/fichas")).json().data.find((x: { id: string }) => x.id === antigo.id).temEtapa1).toBe(false);
    const semRegra = (await chamar(cookie, "GET", `/fichas/item/${antigo.id}`)).json().data;
    expect(semRegra.versaoRegra).toBeNull();
    const criada = await chamar(cookie, "PUT", `/fichas/item/${antigo.id}`, { ficha: { ...paoDeSal(assa.id), nome: "Broa" }, versaoProduto: semRegra.produto.versao, versaoRegra: null });
    expect([criada.statusCode, criada.json().data.versaoRegra, criada.json().data.ficha.minimo]).toEqual([200, 1, 30]);
  });

  it("RN02: a ficha fica completa com a Etapa 1 e a ficha técnica ativa; o resumo entrega a regra pronta para o motor", async () => {
    const { cookie, assa } = await cozinha();
    const f = (await chamar(cookie, "POST", "/fichas", paoDeSal(assa.id))).json().data;
    expect(f.produto.situacaoFicha).toBe("pendente");
    // A ficha técnica (hoje no documento da Produção) chega: o servidor recalcula ao gravar o documento.
    const doc = (fichas: unknown[]) => JSON.stringify({ versao: 1, produtos: [], fichas, agendas: [], ocorrencias: [], pedidos: [], ordens: [], ingredientes: [], locaisProducao: [] });
    const g1 = await chamar(cookie, "PUT", "/documentos", { itens: [{ chave: "cicluz-producao-v1", valor: doc([{ id: "ft-1", produtoId: f.produto.id, padrao: true, ativa: true, etapas: [] }]), versaoBase: 0 }] });
    expect(g1.statusCode).toBeLessThan(300);
    expect((await chamar(cookie, "GET", `/fichas/item/${f.produto.id}`)).json().data.produto.situacaoFicha).toBe("completa");
    // Ficha técnica desativada: volta a pendente.
    await chamar(cookie, "PUT", "/documentos", { itens: [{ chave: "cicluz-producao-v1", valor: doc([{ id: "ft-1", produtoId: f.produto.id, padrao: true, ativa: false, etapas: [] }]), versaoBase: 1 }] });
    expect((await chamar(cookie, "GET", `/fichas/item/${f.produto.id}`)).json().data.produto.situacaoFicha).toBe("pendente");

    const resumo = (await chamar(cookie, "GET", "/fichas/resumo")).json().data;
    expect(resumo).toEqual([{
      produtoId: f.produto.id, nome: "PÃO DE SAL", papel: "final", situacaoFicha: "pendente", montagem: false, baseDoEstoque: null, baseProdutoId: null,
      equipamentoId: "bem-forno", unidade: "un", minimo: 30, multiplo: true, maximo: 600, utensilioPadraoId: "bem-6060", porUtensilio: 30,
      utensiliosPorCiclo: 8, capacidadeHora: null, modelo: "estoque", modoEstoque: "automatico", pedidoLoja: null, setorResponsavelId: null, setorResponsavelNome: null, producao: null, versaoProducao: null, estoquesHorario: []
    }]);
  });

  it("sem o grupo de fabricação, a Ficha avisa e não cria nada; outra empresa não vê; quem não altera produtos não cria", async () => {
    const semGrupo = await cozinha({ ...GRUPOS, mercadorias: [GRUPOS.mercadorias[2]] });
    const r = await chamar(semGrupo.cookie, "POST", "/fichas", paoDeSal(semGrupo.assa.id));
    expect([r.statusCode, r.json().code]).toEqual([409, "GRUPO_DE_FABRICACAO_FALTA"]);
    expect((await chamar(semGrupo.cookie, "GET", "/produtos?status=todos")).json().data.total).toBe(0);

    const { admin, cookie, assa } = await cozinha();
    const f = (await chamar(cookie, "POST", "/fichas", paoDeSal(assa.id))).json().data;
    const outra = await cozinha();
    expect((await chamar(outra.cookie, "GET", `/fichas/item/${f.produto.id}`)).statusCode).toBe(404);

    const cargo = (await chamar(cookie, "POST", "/cargos-acesso", { nome: "Só ver compras", permissoes: ["compras_visualizar"] })).json().data;
    const consulta = await criarConta("usuario", admin.empresaNome);
    await chamar(cookie, "PATCH" as "PUT", `/usuarios/${consulta.usuarioId}`, { cargos: [cargo.id] });
    const c = (await entrar(app, consulta.email, consulta.senha)).cookie;
    expect((await chamar(c, "GET", "/fichas")).statusCode).toBe(200);
    expect((await chamar(c, "POST", "/fichas", paoDeSal(assa.id))).statusCode).toBe(403);
  });
});
