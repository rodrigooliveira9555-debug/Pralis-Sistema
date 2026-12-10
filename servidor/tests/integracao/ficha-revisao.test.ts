import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Revisão de 04/12/2026 (Ficha, cadastro de produtos, Patrimônio e estoque de horário): um teste por defeito corrigido, para não voltar.
// Dados 100% fictícios.
let app: FastifyInstance;

beforeAll(async () => {
  app = await criarApp();
});

afterAll(async () => {
  await app.close();
  const { pool } = await import("../../api/src/banco/conexao.ts");
  await pool.end();
});

const WJ = "⁠";
const GRUPOS = {
  mercadorias: [
    { id: "g10", name: "FAB. PRÓPRIA PROD FINAL", papelProducao: "final", active: true, icon: 0, children: [] },
    { id: "g11", name: "FAB. PRÓPRIA PROD BASE", papelProducao: "base", active: true, icon: 0, children: [] },
    { id: "g3", name: "BEBIDAS", active: true, icon: 0, children: [] }
  ],
  despesas: [], vendas: [], retiradas: [], "tipos-venda": [], bandeiras: [], operadoras: []
};
const SO_DA_RESPOSTA = ["id", "codigoInterno", "semGrupo", "semLocal", "origem", "papelProducao", "situacaoFicha", "nomeComNumero", "barrasRepetido", "appId", "atualizadoEm", "locaisVendaIds"];
const comoVeio = (p: Record<string, unknown>, mudancas: Record<string, unknown> = {}) => ({
  ...Object.fromEntries(Object.entries(p).filter(([k]) => !SO_DA_RESPOSTA.includes(k))),
  ...mudancas
});

/** Empresa com os grupos, o processo Assa, o forno turbo com assadeiras, uma masseira sem utensílio e uma vitrine. */
async function cozinha() {
  const admin = await criarConta("administrador");
  const { cookie } = await entrar(app, admin.email, admin.senha);
  const chamar = (method: "GET" | "POST" | "PUT" | "DELETE", url: string, payload?: unknown) =>
    app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
  await chamar("POST", "/documentos/importacao", { itens: [{ chave: "cicluz-financial-hierarchy-v1", valor: JSON.stringify(GRUPOS) }] });
  const assa = (await chamar("POST", "/patrimonio/tipos-processo", { nome: "Assa" })).json().data;
  const mistura = (await chamar("POST", "/patrimonio/tipos-processo", { nome: "Mistura" })).json().data;
  const bem = (id: string, extra: Record<string, unknown>) =>
    chamar("POST", "/patrimonio/bens", { id, numero: null, nome: id, categoria: "MAC", situacao: "ativo", localId: null, processoIds: [], utensilioIds: [], dados: {}, ...extra });
  await bem("bem-6060", { categoria: "UTS", nome: "ASSADEIRA 70X60" });
  await bem("bem-forno", { nome: "FORNO TURBO", processoIds: [assa.id], utensilioIds: ["bem-6060"], dados: { energia: "gas", consumoGas: { valor: 1, unidade: "kg/h" }, ciclos: [{ tipo: "discreto", unidade: "UTS", utensilioId: "bem-6060", maximo: 8 }] } });
  await bem("bem-masseira", { nome: "MASSEIRA", processoIds: [mistura.id], dados: { energia: "gas", consumoGas: { valor: 1, unidade: "kg/h" }, ciclos: [{ tipo: "discreto", unidade: "KG", maximo: 40 }] } });
  await bem("bem-vitrine", { categoria: "MOB", nome: "VITRINE", dados: { grupoRetId: "ret-g0", subgrupoRetId: "ret-g0s8" } });
  // Marcado "não é utilizado na produção": não aparece na Ficha, mesmo sendo MAC e com ciclo (P-76).
  await bem("bem-forno-velho", { nome: "FORNO VELHO", processoIds: [assa.id], dados: { usadoNaProducao: false, energia: "gas", consumoGas: { valor: 1, unidade: "kg/h" }, ciclos: [{ tipo: "continuo", maximo: 10 }] } });
  return { cookie, chamar, assa, mistura };
}

const paoDeSal = (assaId: string, extra: Record<string, unknown> = {}) => ({
  nome: "Pão de sal", papel: "final", processoId: assaId, equipamentoId: "bem-forno", utensilios: [{ utensilioId: "bem-6060", quantidade: 30 }],
  minimo: 30, utensilioPadraoId: "bem-6060", multiplo: true, maximo: 600, modelo: "estoque", modoEstoque: "automatico", estoqueMin: 60, estoqueMax: 300, ...extra
});
const semEstoque = { modelo: "direto", modoEstoque: null, estoqueMin: null, estoqueMax: null };

describe("revisão de 04/12/2026: a Ficha e o cadastro não apagam nem desfazem dados", () => {
  it("a Ficha não apaga o estoque mín./máx. em outro modelo, e a descrição segue a regra do cadastro", async () => {
    const { chamar, assa } = await cozinha();
    const f = (await chamar("POST", "/fichas", paoDeSal(assa.id))).json().data;
    const antes = (await chamar("GET", `/produtos/item/${f.produto.id}`)).json().data;
    expect(antes.descricao).toBe("PÃO DE SAL UN");
    expect(antes.dados.unidade).toBe("UN");
    const r = await chamar("PUT", `/fichas/item/${f.produto.id}`, { ficha: paoDeSal(assa.id, semEstoque), versaoProduto: f.produto.versao, versaoRegra: f.versaoRegra });
    expect(r.statusCode).toBe(200);
    const depois = (await chamar("GET", `/produtos/item/${f.produto.id}`)).json().data;
    expect([depois.dados.estoqueMin, depois.dados.estoqueMax, depois.descricao]).toEqual([60, 300, "PÃO DE SAL UN"]);
  });

  it("E1.13: quanto cabe em un ou kg por utensílio; o pedido sai na unidade do utensílio do mínimo", async () => {
    const { chamar, assa } = await cozinha();
    const r = await chamar("POST", "/fichas", paoDeSal(assa.id, { nome: "Massa crua", utensilios: [{ utensilioId: "bem-6060", quantidade: 2.5, unidade: "kg" }], minimo: 2.5, maximo: null }));
    expect(r.statusCode).toBe(201);
    const f = r.json().data;
    expect([f.ficha.utensilios[0].unidade, f.ficha.unidade]).toEqual(["kg", "kg"]);
    const resumo = (await chamar("GET", "/fichas/resumo")).json().data;
    expect(resumo.find((x: { produtoId: string }) => x.produtoId === f.produto.id).unidade).toBe("kg");
  });

  it("trocar final por base com local de venda pede para tirar antes", async () => {
    const { chamar, assa } = await cozinha();
    const f = (await chamar("POST", "/fichas", paoDeSal(assa.id, semEstoque))).json().data;
    const p = (await chamar("GET", `/produtos/item/${f.produto.id}`)).json().data;
    expect((await chamar("PUT", `/produtos/item/${p.id}`, comoVeio(p, { locaisVendaIds: ["bem-vitrine"] }))).statusCode).toBe(200);
    const atual = (await chamar("GET", `/fichas/item/${f.produto.id}`)).json().data;
    const base = { ...paoDeSal(assa.id), papel: "base", modelo: null, modoEstoque: null, estoqueMin: null, estoqueMax: null };
    const r = await chamar("PUT", `/fichas/item/${f.produto.id}`, { ficha: base, versaoProduto: atual.produto.versao, versaoRegra: atual.versaoRegra });
    expect([r.statusCode, r.json().code]).toEqual([409, "BASE_COM_VENDA"]);
  });

  it("importar do app e Revincular não desfazem o fabricado nem apagam o que só o S2 tem", async () => {
    const { chamar, assa } = await cozinha();
    const f = (await chamar("POST", "/fichas", paoDeSal(assa.id))).json().data;
    const doApp = (codigo: string, extra: Record<string, unknown> = {}) => ({
      appId: "app-" + codigo, appLojaId: null, codigoInterno: codigo, nome: "PRODUTO " + codigo, descricao: "PRODUTO " + codigo, tipo: "revenda", status: "ativo",
      calculoAutomatico: false, custo: 1, precoVenda: 2, origemGrupo: "MER " + WJ + "BEBIDAS", origemLocais: [], dados: { unidade: "UN" }, ...extra
    });
    const importar = (produtos: unknown[]) => chamar("POST", "/produtos/importacao", { produtos, maiorCodigoApp: 90000 });
    expect((await importar([doApp("80001", { dados: { unidade: "UN", embalagem: "CX" } })])).statusCode).toBe(200);
    const comprado = (await chamar("GET", "/produtos/item/pi-80001")).json().data;
    expect((await chamar("PUT", "/produtos/item/pi-80001", comoVeio(comprado, { dados: { ...comprado.dados, precosCanal: { ifood: 3.5 } } }))).statusCode).toBe(200);
    // Reimporta os dois: o comprado e, com o mesmo código interno, o fabricado.
    expect((await importar([doApp("80001"), doApp(f.produto.codigoInterno)])).statusCode).toBe(200);
    const reimportado = (await chamar("GET", "/produtos/item/pi-80001")).json().data;
    // O que só o S2 tem fica; o que o app apagou (a embalagem) sai também no S2.
    expect([reimportado.dados.precosCanal, reimportado.dados.embalagem]).toEqual([{ ifood: 3.5 }, undefined]);
    const fab = (await chamar("GET", `/produtos/item/${f.produto.id}`)).json().data;
    expect([fab.nome, fab.grupoId, fab.origem, fab.papelProducao, fab.dados.estoqueMax]).toEqual(["PÃO DE SAL", "g10", "fabricado", "final", 300]);
    expect((await chamar("POST", "/produtos/revincular")).statusCode).toBe(200);
    expect((await chamar("GET", `/produtos/item/${f.produto.id}`)).json().data.grupoId).toBe("g10");
  });

  it("P-76: masseira (ciclo em kg) não usa utensílio, pede o mínimo digitado; só entra o que é usado na produção", async () => {
    const { chamar, mistura } = await cozinha();
    const op = (await chamar("GET", "/fichas/opcoes")).json().data;
    const masseira = op.equipamentos.find((e: { id: string }) => e.id === "bem-masseira");
    expect([masseira.faltas, masseira.modo, masseira.porBatida]).toEqual([[], "batida", { maximo: 40, unidade: "KG" }]);
    const ids = op.equipamentos.map((e: { id: string }) => e.id);
    expect([ids.includes("bem-forno-velho"), ids.includes("bem-vitrine"), ids.includes("bem-6060")]).toEqual([false, false, false]);
    const massa = { nome: "Massa de pão", papel: "base", processoId: mistura.id, equipamentoId: "bem-masseira", utensilios: [], unidade: "kg", minimo: 5, multiplo: false, maximo: 120 };
    const r = await chamar("POST", "/fichas", massa);
    expect(r.statusCode).toBe(201);
    const f = r.json().data.ficha;
    expect([f.unidade, f.minimo, f.utensilioPadraoId, f.capacidadeHora]).toEqual(["kg", 5, null, null]);
    const comUtensilio = await chamar("POST", "/fichas", { ...massa, nome: "Massa doce", utensilios: [{ utensilioId: "bem-6060", quantidade: 5 }] });
    expect([comUtensilio.statusCode, comUtensilio.json().details.campo]).toEqual([400, "utensilios"]);
  });

  it("P-76: o peso da unidade é a gramatura do cadastro (descrição e nome final); o setor responsável vem da árvore", async () => {
    const { chamar, assa } = await cozinha();
    const arvore = [{ id: "a-prod", name: "PRODUÇÃO", children: [{ id: "s-pan", name: "PANIFICAÇÃO", children: [] }] }];
    expect((await chamar("PUT", "/documentos", { itens: [{ chave: "cicluz-location-tree-v1", valor: JSON.stringify(arvore), versaoBase: 0 }] })).statusCode).toBe(200);
    const r = await chamar("POST", "/fichas", paoDeSal(assa.id, { pesoUnidade: { quantidade: 50, medida: "G" }, setorResponsavelId: "s-pan" }));
    expect(r.statusCode).toBe(201);
    const f = r.json().data;
    expect([f.ficha.pesoUnidade, f.ficha.setorResponsavelId]).toEqual([{ quantidade: 50, medida: "G" }, "s-pan"]);
    const p = (await chamar("GET", `/produtos/item/${f.produto.id}`)).json().data;
    expect([p.descricao, p.dados.quantidadeIndividual, p.dados.unidadeIndividual, p.dados.unidade, p.setorResponsavelId]).toEqual(["PÃO DE SAL 50 G", 50, "G", "UN", "s-pan"]);
    // Sem mandar o peso (null), o que o produto tem fica; o setor que não existe é recusado.
    const e = await chamar("PUT", `/fichas/item/${f.produto.id}`, { ficha: paoDeSal(assa.id, { maximo: 900, setorResponsavelId: "s-pan" }), versaoProduto: f.produto.versao, versaoRegra: f.versaoRegra });
    expect([e.statusCode, e.json().data.ficha.pesoUnidade]).toEqual([200, { quantidade: 50, medida: "G" }]);
    const outro = await chamar("POST", "/fichas", paoDeSal(assa.id, { nome: "Broa", setorResponsavelId: "nao-existe" }));
    expect([outro.statusCode, outro.json().details.campo]).toEqual([400, "setorResponsavelId"]);
  });

  it("P-76: a loja pede ao estoque de N em N (só no pede ao estoque); o resumo leva o modo, o pedido da loja e o setor", async () => {
    const { chamar, assa } = await cozinha();
    const arvore = [{ id: "a-prod", name: "PRODUÇÃO", children: [{ id: "s-pan", name: "PANIFICAÇÃO", children: [] }] }];
    expect((await chamar("PUT", "/documentos", { itens: [{ chave: "cicluz-location-tree-v1", valor: JSON.stringify(arvore), versaoBase: 0 }] })).statusCode).toBe(200);
    const r = await chamar("POST", "/fichas", paoDeSal(assa.id, { modoEstoque: "semiautomatico", pedidoLoja: 6, setorResponsavelId: "s-pan" }));
    expect(r.statusCode).toBe(201);
    const f = r.json().data;
    expect(f.ficha.pedidoLoja).toBe(6);
    const resumo = (await chamar("GET", "/fichas/resumo")).json().data.find((x: { produtoId: string }) => x.produtoId === f.produto.id);
    expect([resumo.modoEstoque, resumo.pedidoLoja, resumo.setorResponsavelId, resumo.setorResponsavelNome]).toEqual(["semiautomatico", 6, "s-pan", "PANIFICAÇÃO"]);
    const direto = await chamar("POST", "/fichas", paoDeSal(assa.id, { nome: "Broa", ...semEstoque, pedidoLoja: 6 }));
    expect([direto.statusCode, direto.json().code]).toEqual([400, "VALIDATION_ERROR"]);
  });

  it("Patrimônio: o que a Ficha usa não se exclui; o processo conta as fichas", async () => {
    const { chamar, assa } = await cozinha();
    await chamar("POST", "/fichas", paoDeSal(assa.id));
    const forno = (await chamar("GET", "/patrimonio/bens/bem-forno")).json().data;
    const r = await chamar("DELETE", `/patrimonio/bens/bem-forno?versao=${forno.versao}`);
    expect([r.statusCode, r.json().code]).toEqual([409, "BEM_EM_USO"]);
    expect(r.json().title).toMatch(/Ficha do Produto de: PÃO DE SAL/);
    const tipos = (await chamar("GET", "/patrimonio/tipos-processo")).json().data;
    expect(tipos.find((t: { id: string }) => t.id === assa.id).fichas).toBe(1);
  });

  it("estoque de horário: virar automático pede a quantidade fixa; a do montado respeita o mínimo herdado; o resumo lê a base atual", async () => {
    const { chamar, assa } = await cozinha();
    const eh = (await chamar("POST", "/estoques-horario", { nome: "Pães 1", janelaInicio: "06:00", janelaFim: "09:00", forma: "manual", regraSobra: "perda", ativo: true })).json().data;
    const horario = { modelo: "estoque_horario", modoEstoque: null, estoqueMin: null, estoqueMax: null, estoquesHorario: [{ estoqueId: eh.id, quantidadePadrao: null, horarioLimite: null }] };
    expect((await chamar("POST", "/fichas", paoDeSal(assa.id, horario))).statusCode).toBe(201);
    const virar = await chamar("PUT", `/estoques-horario/${eh.id}`, { estoque: { nome: "Pães 1", janelaInicio: "06:00", janelaFim: "09:00", forma: "automatico", regraSobra: "perda", ativo: true }, versao: eh.versao });
    expect([virar.statusCode, virar.json().title]).toEqual([400, expect.stringMatching(/quantidade fixa diária na Ficha de: PÃO DE SAL/)]);

    const lo = (await chamar("POST", "/fichas", { ...paoDeSal(assa.id), nome: "Pão de ló", papel: "base", utensilios: [{ utensilioId: "bem-6060", quantidade: 5 }], minimo: 5, maximo: null, modelo: null, modoEstoque: null, estoqueMin: null, estoqueMax: null })).json().data;
    const torta = { nome: "Torta", papel: "final", montagem: true, processoId: null, equipamentoId: null, utensilios: [], baseDoEstoque: false, baseProdutoId: lo.produto.id, ...horario };
    const errada = await chamar("POST", "/fichas", { ...torta, estoquesHorario: [{ estoqueId: eh.id, quantidadePadrao: 7, horarioLimite: null }] });
    expect([errada.statusCode, errada.json().title]).toEqual([400, expect.stringMatching(/múltiplos de 5/)]);
    const certa = (await chamar("POST", "/fichas", { ...torta, estoquesHorario: [{ estoqueId: eh.id, quantidadePadrao: 10, horarioLimite: null }] })).json().data;
    // A base muda o que cabe por assadeira. Com 4, a quantidade fixa 10 da torta sai da regra: a base não muda calada.
    const base = (q: number) => ({ ficha: { ...paoDeSal(assa.id), nome: "Pão de ló", papel: "base", utensilios: [{ utensilioId: "bem-6060", quantidade: q }], minimo: q, maximo: null, modelo: null, modoEstoque: null, estoqueMin: null, estoqueMax: null }, versaoProduto: lo.produto.versao, versaoRegra: lo.versaoRegra });
    const recusada = await chamar("PUT", `/fichas/item/${lo.produto.id}`, base(4));
    expect([recusada.statusCode, recusada.json().code]).toEqual([409, "MONTADO_FORA_DA_REGRA"]);
    // Com 2, a torta continua certa e o resumo dela já sai com o mínimo novo.
    expect((await chamar("PUT", `/fichas/item/${lo.produto.id}`, base(2))).statusCode).toBe(200);
    const resumo = (await chamar("GET", "/fichas/resumo")).json().data;
    expect(resumo.find((x: { produtoId: string }) => x.produtoId === certa.produto.id).minimo).toBe(2);
  });
});
