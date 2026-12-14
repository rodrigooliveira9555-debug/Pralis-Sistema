import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";
import { comoVeio, corpoDoFabricado, criarFabricado, editarFabricado, type Chamar } from "./fabricado.ts";

// Ficha do Produto: o fabricado e o Como se pede (a Etapa 1 de antes, migration 0026). Desde o Bloco B (B1-B7, migration 0066) o fabricado
// nasce no cadastro de produtos, que grava o Como se pede junto; a Ficha só lê. Exemplos do documento do Rodrigo; dados 100% fictícios.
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

/** Empresa com os grupos de fabricação, o processo Assa e o forno turbo com assadeiras (8 de 70x60 por ciclo). */
async function cozinha(grupos: unknown = GRUPOS) {
  const admin = await criarConta("administrador");
  const { cookie } = await entrar(app, admin.email, admin.senha);
  const chamar: Chamar = (method, url, payload) =>
    app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
  await chamar("POST", "/documentos/importacao", { itens: [{ chave: "cicluz-financial-hierarchy-v1", valor: JSON.stringify(grupos) }] });
  const assa = (await chamar("POST", "/patrimonio/tipos-processo", { nome: "Assa" })).json().data;
  const frita = (await chamar("POST", "/patrimonio/tipos-processo", { nome: "Frita" })).json().data;
  const bem = (id: string, extra: Record<string, unknown>) => chamar("POST", "/patrimonio/bens", { id, numero: null, nome: id, categoria: "MAC", situacao: "ativo", localId: null, processoIds: [], utensilioIds: [], dados: {}, ...extra });
  await bem("bem-7030", { categoria: "UTS", nome: "ASSADEIRA 70X30" });
  await bem("bem-6060", { categoria: "UTS", nome: "ASSADEIRA 70X60", dados: { equivalencias: [{ utensilioId: "bem-7030", quantidade: 2 }] } });
  await bem("bem-forno", { nome: "FORNO TURBO", processoIds: [assa.id], utensilioIds: ["bem-6060", "bem-7030"], dados: { energia: "gas", consumoGas: { valor: 1, unidade: "kg/h" }, ciclos: [{ tipo: "discreto", unidade: "UTS", utensilioId: "bem-6060", maximo: 8 }] } });
  await bem("bem-fritadeira", { nome: "FRITADEIRA", processoIds: [frita.id], dados: { energia: "eletrica", potenciaW: 3000, ciclos: [{ tipo: "continuo", unidade: "UN", maximo: 50, tempoMin: 60 }] } });
  await bem("bem-sem-ciclo", { nome: "FORNO VELHO", processoIds: [assa.id], dados: { usadoNaProducao: true, energia: "gas" } });
  return { admin, cookie, chamar, assa, frita };
}

const paoDeSal = (assaId: string, extra: Record<string, unknown> = {}) => ({
  nome: "Pão de sal", papel: "final" as const, processoId: assaId, equipamentoId: "bem-forno",
  utensilios: [{ utensilioId: "bem-6060", quantidade: 30 }, { utensilioId: "bem-7030", quantidade: 15 }],
  minimo: 30, utensilioPadraoId: "bem-6060", multiplo: true, maximo: 600, modelo: "estoque", modoEstoque: "automatico", estoqueMin: 60, estoqueMax: 300, ...extra
});

describe("Ficha do Produto, Bloco B: o fabricado nasce no cadastro de produtos", () => {
  it("B1: o pão de sal nasce no cadastro: fabricado final, ficha pendente, no grupo PROD FINAL, com o Como se pede e os utensílios", async () => {
    const { admin, chamar, assa } = await cozinha();
    const { r, ficha: f } = await criarFabricado(chamar, paoDeSal(assa.id));
    expect(r.statusCode).toBe(201);
    expect([f.produto.nome, f.produto.papel, f.produto.situacaoFicha, f.produto.prazoFicha, f.versaoRegra]).toEqual(["PÃO DE SAL", "final", "pendente", null, 1]);
    expect(f.comoSePede.utensilios).toEqual([{ utensilioId: "bem-6060", quantidade: 30, unidade: "un" }, { utensilioId: "bem-7030", quantidade: 15, unidade: "un" }]);
    expect([f.comoSePede.minimo, f.comoSePede.maximo, f.comoSePede.modoEstoque, f.comoSePede.papel]).toEqual([30, 600, "automatico", "final"]);
    const produto = r.json().data;
    expect([produto.origem, produto.grupoId, produto.tipo, produto.liberadoCompra, produto.dados.estoqueMax, produto.vendido, produto.insumo]).toEqual(["fabricado", "g10", "transformacao", false, 300, true, false]);
    const lista = (await chamar("GET", "/fichas")).json().data;
    expect(lista).toEqual([{ id: produto.id, codigoInterno: produto.codigoInterno, nome: "PÃO DE SAL", papel: "final", situacaoFicha: "pendente", prazoFicha: null, ativo: true, temComoSePede: true }]);
    // Opções: o forno sem ciclo fica pendente (RI05); o forno turbo dá 8 de 70x60 ou 16 de 70x30 por ciclo; a marca é a da empresa.
    const op = (await chamar("GET", "/fichas/opcoes")).json().data;
    const forno = op.equipamentos.find((e: { id: string }) => e.id === "bem-forno");
    expect(forno.utensilios.map((u: { nome: string; porCiclo: number }) => [u.nome, u.porCiclo])).toEqual([["ASSADEIRA 70X60", 8], ["ASSADEIRA 70X30", 16]]);
    expect(op.equipamentos.find((e: { id: string }) => e.id === "bem-sem-ciclo").faltas.length).toBeGreaterThan(0);
    expect(op.marcaPadrao).toBe(admin.empresaNome);
    // A Ficha não cria nem grava produto: sai o caminho antigo (um caminho só).
    expect((await chamar("POST", "/fichas", paoDeSal(assa.id))).statusCode).toBe(404);
    expect((await chamar("PUT", `/fichas/item/${produto.id}`, { ficha: paoDeSal(assa.id), versaoProduto: 1, versaoRegra: 1 })).statusCode).toBe(404);
  });

  it("B1: o fabricado pode nascer sem o Como se pede (vendido antes de ter a ficha) e ganha a regra depois", async () => {
    const { chamar, assa } = await cozinha();
    const sem = corpoDoFabricado({ nome: "Broa", papel: "final" });
    const r = await chamar("POST", "/produtos", { ...sem, precoVenda: 4.5, dados: { ...sem.dados } });
    expect(r.statusCode).toBe(201);
    const p = r.json().data;
    expect([p.origem, p.papelProducao, p.situacaoFicha, p.precoVenda, p.liberadoCompra]).toEqual(["fabricado", "final", "pendente", "4.50", false]);
    const ficha = (await chamar("GET", `/fichas/item/${p.id}`)).json().data;
    expect([ficha.comoSePede, ficha.versaoRegra]).toEqual([null, null]);
    expect((await chamar("GET", "/fichas")).json().data[0].temComoSePede).toBe(false);
    // RN01: sem o Como se pede a Produção não o recebe.
    expect((await chamar("GET", "/fichas/resumo")).json().data).toEqual([]);
    const { r: e, ficha: f } = await editarFabricado(chamar, p.id, paoDeSal(assa.id, { nome: "Broa" }));
    expect([e.statusCode, f.versaoRegra, f.comoSePede.minimo]).toEqual([200, 1, 30]);
  });

  it("recusa o que a regra não deixa: processo que o equipamento não faz, equipamento pendente, utensílio de fora, mínimo solto, base com pedido", async () => {
    const { chamar, assa, frita } = await cozinha();
    const resposta = async (extra: Record<string, unknown>) => (await criarFabricado(chamar, paoDeSal(assa.id, extra))).r.json();
    expect((await resposta({ processoId: frita.id })).title).toMatch(/não faz nenhum dos processos escolhidos/);
    expect((await resposta({ equipamentoId: "bem-sem-ciclo" })).title).toMatch(/pendente/);
    // P-92: o equipamento marcado Não em "entra na matriz da ficha técnica?" não é a referência do pedido.
    await chamar("POST", "/patrimonio/bens", { id: "bem-armario", numero: null, nome: "ARMARIO DE APOIO", categoria: "MAC", situacao: "ativo", localId: null, processoIds: [assa.id], utensilioIds: ["bem-6060"], dados: { energia: "nenhuma", chaveFicha: false, ciclos: [{ tipo: "discreto", unidade: "UTS", utensilioId: "bem-6060", maximo: 20 }] } });
    const opcoes = (await chamar("GET", "/fichas/opcoes")).json().data;
    expect((opcoes.equipamentos as { id: string; chave: boolean }[]).filter((e) => ["bem-forno", "bem-armario"].includes(e.id)).map((e) => [e.id, e.chave]).sort()).toEqual([["bem-armario", false], ["bem-forno", true]]);
    expect((await resposta({ equipamentoId: "bem-armario", utensilios: [{ utensilioId: "bem-6060", quantidade: 30 }] })).title).toMatch(/não é chave/);
    expect((await resposta({ utensilios: [{ utensilioId: "bem-forno", quantidade: 3 }], utensilioPadraoId: "bem-forno", minimo: 3 })).title).toMatch(/não é deste equipamento/);
    expect((await resposta({ minimo: 20 })).title).toMatch(/cabe em um dos utensílios/);
    expect((await resposta({ maximo: 610 })).code).toBe("VALIDATION_ERROR"); // máximo fora dos múltiplos: a própria validação recusa
    expect((await resposta({ nome: "Pão de sal 50g" })).details.campo).toBe("nome"); // RN03 no cadastro
    // D1 (11/12/2026): a base trabalha com estoque ou é produzida direto; o estoque de horário é só do final.
    expect((await resposta({ papel: "base", modelo: "estoque_horario" })).code).toBe("VALIDATION_ERROR");
    const comEstoque = await criarFabricado(chamar, paoDeSal(assa.id, { nome: "Massa base teste", papel: "base", modelo: "estoque", modoEstoque: null }));
    expect([comEstoque.r.statusCode, comEstoque.ficha?.comoSePede.modelo]).toEqual([201, "estoque"]);
    // O papel do Como se pede é o do grupo: final no grupo do base é recusado.
    const trocado = corpoDoFabricado(paoDeSal(assa.id));
    expect((await chamar("POST", "/produtos", { ...trocado, grupoId: "g11" })).json().details.campo).toBe("papel");
    // Nada foi criado nas recusas (só a base com estoque, que é aceita).
    expect((await chamar("GET", "/fichas")).json().data.map((x: { nome: string }) => x.nome)).toEqual(["MASSA BASE TESTE"]);
  });

  it("contínuo pede a capacidade por hora, sem utensílios", async () => {
    const { chamar, frita } = await cozinha();
    const coxinha = { nome: "Coxinha", papel: "final" as const, processoId: frita.id, equipamentoId: "bem-fritadeira", utensilios: [], capacidadeHora: 120, minimo: 10, multiplo: true, modelo: "direto", janelaInicio: "06:00", janelaFim: "09:00", horarioLimite: "04:30" };
    const { r, ficha } = await criarFabricado(chamar, coxinha);
    expect(r.statusCode).toBe(201);
    expect([ficha.comoSePede.capacidadeHora, ficha.comoSePede.janelaFim, ficha.comoSePede.horarioLimite]).toEqual([120, "09:00", "04:30"]);
    expect((await criarFabricado(chamar, { ...coxinha, nome: "Pastel", capacidadeHora: null })).r.json().title).toMatch(/capacidade por hora/);
  });

  it("montado: base do estoque sai de 1 em 1; base feita na hora herda o mínimo e os múltiplos dela", async () => {
    const { chamar, assa } = await cozinha();
    const lo = (await criarFabricado(chamar, { ...paoDeSal(assa.id), nome: "Pão de ló", papel: "base", utensilios: [{ utensilioId: "bem-6060", quantidade: 5 }], minimo: 5, maximo: null, modelo: null, modoEstoque: null })).ficha;
    expect(lo.produto.papel).toBe("base");
    const torta = { nome: "Torta confeitada", papel: "final" as const, montagem: true, processoId: null, equipamentoId: null, utensilios: [], modelo: "direto" };
    const doEstoque = (await criarFabricado(chamar, { ...torta, baseDoEstoque: true })).ficha;
    expect([doEstoque.comoSePede.montagem, doEstoque.comoSePede.minimo, doEstoque.comoSePede.multiplo]).toEqual([true, 1, true]);
    const naHora = (await criarFabricado(chamar, { ...torta, nome: "Torta de brigadeiro", baseDoEstoque: false, baseProdutoId: lo.produto.id })).ficha;
    expect([naHora.comoSePede.minimo, naHora.comoSePede.multiplo, naHora.comoSePede.baseProdutoId]).toEqual([5, true, lo.produto.id]);
    const produtoBase = (await chamar("GET", `/produtos/item/${lo.produto.id}`)).json().data;
    expect([produtoBase.grupoId, produtoBase.papelProducao, produtoBase.insumo, produtoBase.vendido]).toEqual(["g11", "base", true, false]);
  });

  it("editar: versão velha recusada; trocar o grupo final por base troca o papel e pede o Como se pede junto; fabricado antigo ganha a regra", async () => {
    const { chamar, assa } = await cozinha();
    const { r } = await criarFabricado(chamar, paoDeSal(assa.id));
    const id = r.json().data.id;
    const ok = await editarFabricado(chamar, id, paoDeSal(assa.id, { maximo: 900 }));
    expect([ok.r.statusCode, ok.ficha.comoSePede.maximo, ok.ficha.versaoRegra]).toEqual([200, 900, 2]);
    expect((await editarFabricado(chamar, id, paoDeSal(assa.id), 1)).r.json().code).toBe("PRODUTO_ALTERADO");
    // Final → base sem revisar o Como se pede: recusado (o base não tem modelo de pedido).
    const atual = (await chamar("GET", `/produtos/item/${id}`)).json().data;
    const semRegra = await chamar("PUT", `/produtos/item/${id}`, comoVeio(atual, { grupoId: "g11", subgrupoId: null }));
    expect([semRegra.statusCode, semRegra.json().details.campo]).toEqual([400, "comoSePede"]);
    const virouBase = await editarFabricado(chamar, id, { ...paoDeSal(assa.id), papel: "base", modelo: null, modoEstoque: null });
    expect([virouBase.r.statusCode, virouBase.ficha.produto.papel, virouBase.ficha.comoSePede.modelo]).toEqual([200, "base", null]);
    const p = (await chamar("GET", `/produtos/item/${id}`)).json().data;
    expect([p.grupoId, p.vendido, p.insumo, p.dados.vinculoManual.grupo]).toEqual(["g11", false, true, true]);

    // Fabricado que veio de antes (transferido do aparelho, grupo de fabricação): aparece sem o Como se pede e a primeira gravação o cria.
    const lote = { produtos: [{ id: "p-broa", codigoInterno: "13500", nome: "BROA", descricao: "BROA", tipo: "transformacao", status: "ativo", liberadoCompra: true, calculoAutomatico: false, grupoId: "g10", dados: {} }], maiorCodigo: 13500 };
    expect((await chamar("POST", "/produtos/transferencia", lote)).statusCode).toBe(200);
    expect((await chamar("GET", "/fichas")).json().data.find((x: { id: string }) => x.id === "p-broa").temComoSePede).toBe(false);
    expect((await chamar("GET", "/fichas/item/p-broa")).json().data.versaoRegra).toBeNull();
    const criada = await editarFabricado(chamar, "p-broa", paoDeSal(assa.id, { nome: "Broa" }));
    expect([criada.r.statusCode, criada.ficha.versaoRegra, criada.ficha.comoSePede.minimo]).toEqual([200, 1, 30]);
  });

  it("B2: nome, marca, foto, situação e gramatura do fabricado mudam no cadastro; comprado e fabricado não trocam de lado pelo grupo", async () => {
    const { chamar, assa } = await cozinha();
    const id = (await criarFabricado(chamar, paoDeSal(assa.id))).r.json().data.id;
    const p = (await chamar("GET", `/produtos/item/${id}`)).json().data;
    const r = await chamar("PUT", `/produtos/item/${id}`, comoVeio(p, {
      nome: "PÃO FRANCÊS", descricao: "PÃO FRANCÊS 50 G", marca: "PRÓPRIA", status: "inativo", subgrupoId: "g10s0",
      dados: { ...p.dados, fotoUrl: "data:image/png;base64,AA", quantidadeIndividual: 50, unidadeIndividual: "G" }
    }));
    expect(r.statusCode).toBe(200);
    const salvo = r.json().data;
    expect([salvo.nome, salvo.marca, salvo.status, salvo.subgrupoId, salvo.dados.fotoUrl, salvo.dados.quantidadeIndividual]).toEqual(["PÃO FRANCÊS", "PRÓPRIA", "inativo", "g10s0", "data:image/png;base64,AA", 50]);
    expect(salvo.dados.historicoNomes.at(-1).nomeAnterior).toBe("PÃO DE SAL");
    // Fabricado → comprado e comprado → fabricado pelo grupo: continua recusado.
    const paraComprado = await chamar("PUT", `/produtos/item/${id}`, comoVeio(salvo, { grupoId: "g3", subgrupoId: null }));
    expect([paraComprado.statusCode, paraComprado.json().code]).toEqual([409, "ORIGEM_NAO_MUDA"]);
    const agua = (await chamar("POST", "/produtos", { nome: "ÁGUA", descricao: "ÁGUA", tipo: "revenda", status: "ativo", liberadoCompra: true, calculoAutomatico: false, grupoId: "g3", dados: {} })).json().data;
    const paraFabricado = await chamar("PUT", `/produtos/item/${agua.id}`, comoVeio(agua, { grupoId: "g10" }));
    expect([paraFabricado.statusCode, paraFabricado.json().code]).toEqual([409, "ORIGEM_NAO_MUDA"]);
    // O comprado não tem Como se pede nem prazo; devolver o prazo vazio que veio na resposta passa.
    expect((await chamar("PUT", `/produtos/item/${agua.id}`, comoVeio(agua, { prazoFicha: "2026-12-31" }))).json().details.campo).toBe("comoSePede");
    expect((await chamar("PUT", `/produtos/item/${agua.id}`, comoVeio(agua, { custo: 1 }))).statusCode).toBe(200);
    // Final ainda sem preço (null): a tela manda 0 ao salvar o Como se pede; "sem preço" não é trocar o preço (E2.04 não dispara).
    const semPreco = (await chamar("GET", `/produtos/item/${id}`)).json().data;
    expect((await chamar("PUT", `/produtos/item/${id}`, comoVeio(semPreco, { precoVenda: 0 }))).statusCode).toBe(200);
    const comZero = (await chamar("GET", `/produtos/item/${id}`)).json().data;
    expect((await chamar("PUT", `/produtos/item/${id}`, comoVeio(comZero, { precoVenda: 2.5 }))).statusCode).toBe(200);
    const deVolta = (await chamar("GET", `/produtos/item/${id}`)).json().data;
    expect((await chamar("PUT", `/produtos/item/${id}`, comoVeio(deVolta, { precoVenda: 0 }))).json().details.campo).toBe("pontual");
  });

  it("RN02/B5: completa com o Como se pede e a ficha técnica ativa; B6: o prazo fica gravado; o resumo entrega a regra pronta para o motor", async () => {
    const { chamar, assa } = await cozinha();
    const { r, ficha: f } = await criarFabricado(chamar, { ...paoDeSal(assa.id), prazoFicha: "2026-12-31" });
    expect([f.produto.situacaoFicha, f.produto.prazoFicha, r.json().data.prazoFicha]).toEqual(["pendente", "2026-12-31", "2026-12-31"]);
    expect((await chamar("GET", "/fichas")).json().data[0].prazoFicha).toBe("2026-12-31");
    // A ficha técnica (hoje no documento da Produção) chega: o servidor recalcula ao gravar o documento.
    const doc = (fichas: unknown[]) => JSON.stringify({ versao: 1, produtos: [], fichas, agendas: [], ocorrencias: [], pedidos: [], ordens: [], ingredientes: [], locaisProducao: [] });
    const g1 = await chamar("PUT", "/documentos", { itens: [{ chave: "cicluz-producao-v1", valor: doc([{ id: "ft-1", produtoId: f.produto.id, quantidadeBase: 10, padrao: true, ativa: true, etapas: [] }]), versaoBase: 0 }] });
    expect(g1.statusCode).toBeLessThan(300);
    expect((await chamar("GET", `/fichas/item/${f.produto.id}`)).json().data.produto.situacaoFicha).toBe("completa");
    // Ficha técnica desativada: volta a pendente. A "básica" espera a pergunta 5 (ninguém fica básica sozinho).
    await chamar("PUT", "/documentos", { itens: [{ chave: "cicluz-producao-v1", valor: doc([{ id: "ft-1", produtoId: f.produto.id, quantidadeBase: 10, padrao: true, ativa: false, etapas: [] }]), versaoBase: 1 }] });
    expect((await chamar("GET", `/fichas/item/${f.produto.id}`)).json().data.produto.situacaoFicha).toBe("pendente");
    // O prazo muda e sai pelo cadastro (null = sem prazo); sem o campo, fica.
    const semPrazo = await editarFabricado(chamar, f.produto.id, { ...paoDeSal(assa.id), prazoFicha: null });
    expect(semPrazo.ficha.produto.prazoFicha).toBeNull();
    expect((await chamar("POST", "/produtos", { ...corpoDoFabricado(paoDeSal(assa.id, { nome: "Broa" })), prazoFicha: "31/12/2026" })).json().code).toBe("VALIDATION_ERROR");

    const resumo = (await chamar("GET", "/fichas/resumo")).json().data;
    expect(resumo).toEqual([{
      produtoId: f.produto.id, nome: "PÃO DE SAL", papel: "final", situacaoFicha: "pendente", montagem: false, baseDoEstoque: null, baseProdutoId: null,
      equipamentoId: "bem-forno", unidade: "un", minimo: 30, multiplo: true, maximo: 600, utensilioPadraoId: "bem-6060", porUtensilio: 30,
      utensiliosPorCiclo: 8, capacidadeHora: null, modelo: "estoque", modoEstoque: "automatico", pedidoLoja: null, setorResponsavelId: null, setorResponsavelNome: null, producao: null, versaoProducao: null, estoquesHorario: []
    }]);
  });

  it("sem o grupo de fabricação o Como se pede é recusado; outra empresa não vê; quem não altera produtos não cria", async () => {
    const semGrupo = await cozinha({ ...GRUPOS, mercadorias: [GRUPOS.mercadorias[2]] });
    const r = await criarFabricado(semGrupo.chamar, paoDeSal(semGrupo.assa.id));
    expect([r.r.statusCode, r.r.json().details.campo]).toEqual([400, "comoSePede"]);
    expect((await semGrupo.chamar("GET", "/produtos?status=todos")).json().data.total).toBe(0);

    const { admin, cookie, chamar, assa } = await cozinha();
    const id = (await criarFabricado(chamar, paoDeSal(assa.id))).r.json().data.id;
    const outra = await cozinha();
    expect((await outra.chamar("GET", `/fichas/item/${id}`)).statusCode).toBe(404);

    const cargo = (await chamar("POST", "/cargos-acesso", { nome: "Só ver compras", permissoes: ["compras_visualizar"] })).json().data;
    const consulta = await criarConta("usuario", admin.empresaNome);
    await app.inject({ method: "PATCH", url: `/api/usuarios/${consulta.usuarioId}`, headers: comSessao(cookie), payload: { cargos: [cargo.id] } });
    const c = (await entrar(app, consulta.email, consulta.senha)).cookie;
    const deConsulta: Chamar = (method, url, payload) => app.inject({ method, url: "/api" + url, headers: comSessao(c), ...(payload === undefined ? {} : { payload: payload as object }) });
    expect((await deConsulta("GET", "/fichas")).statusCode).toBe(200);
    expect((await criarFabricado(deConsulta, paoDeSal(assa.id, { nome: "Broa" }))).r.statusCode).toBe(403);
  });
});
