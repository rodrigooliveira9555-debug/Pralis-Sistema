import { diaNegocio } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";
import { comoVeio, criarFabricado } from "./fabricado.ts";

// Ficha do Produto, passo 6: Etapas 2 a 4 (Loja, Promoção, Fiscal) no cadastro de produtos atual (P-72 resposta 8, opção a) e os
// locais de venda vindos do Patrimônio (migration 0027). Dados 100% fictícios.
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
    { id: "g10", name: "FAB. PRÓPRIA PROD FINAL", papelProducao: "final", active: true, icon: 0, children: [{ id: "g10s0", name: "PANIFICAÇÃO", active: true, icon: 0 }, { id: "g10s1", name: "CONFEITARIA", active: true, icon: 0 }] },
    { id: "g11", name: "FAB. PRÓPRIA PROD BASE", papelProducao: "base", active: true, icon: 0, children: [] },
    { id: "g3", name: "BEBIDAS", active: true, icon: 0, children: [] }
  ],
  despesas: [], vendas: [], retiradas: [], "tipos-venda": [], bandeiras: [], operadoras: []
};
const VITRINES = "ret-g0s8";
const PROMO = { tipo: "valor", valor: 0.5, descontoFracao: null, agendada: false, dataInicio: "", horaInicio: "", horaFim: "", dias: [true, true, true, true, true, true, true], validaAte: "", repeticao: { tipo: "diaria", intervalo: 1 } };

async function loja() {
  const admin = await criarConta("administrador");
  const { cookie } = await entrar(app, admin.email, admin.senha);
  const chamar = (method: "GET" | "POST" | "PUT" | "DELETE", url: string, payload?: unknown) =>
    app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
  await chamar("POST", "/documentos/importacao", { itens: [{ chave: "cicluz-financial-hierarchy-v1", valor: JSON.stringify(GRUPOS) }] });
  const bem = (id: string, extra: Record<string, unknown>) =>
    chamar("POST", "/patrimonio/bens", { id, numero: null, nome: id, categoria: "MOB", situacao: "ativo", localId: null, processoIds: [], utensilioIds: [], dados: {}, ...extra });
  await bem("bem-vasca", { nome: "VASCA DE PÃO", dados: { grupoRetId: "ret-g0", subgrupoRetId: VITRINES } });
  await bem("bem-vitrine", { nome: "VITRINE REFRIGERADA", dados: { grupoRetId: "ret-g0", subgrupoRetId: VITRINES } });
  await bem("bem-velha", { nome: "VITRINE VELHA", situacao: "baixado", dados: { grupoRetId: "ret-g0", subgrupoRetId: VITRINES, baixa: { motivo: "descarte", data: "2026-12-01" } } });
  await bem("bem-forno", { nome: "FORNO", categoria: "MAC", dados: { grupoRetId: "ret-g0", subgrupoRetId: "ret-g0s1" } });
  const assa = (await chamar("POST", "/patrimonio/tipos-processo", { nome: "Assa" })).json().data;
  return { admin, cookie, chamar, assa };
}

/** Fabricado pelo cadastro de produtos (montado, sem equipamento: o Como se pede mais simples). */
async function fabricado(chamar: Awaited<ReturnType<typeof loja>>["chamar"], nome: string, papel: "final" | "base" = "final") {
  const ficha = { nome, papel, montagem: true, baseDoEstoque: true, minimo: 1, multiplo: true, ...(papel === "final" ? { modelo: "direto" } : {}), estoqueMin: 5, estoqueMax: 20 };
  const { r } = await criarFabricado(chamar, ficha);
  expect(r.statusCode).toBe(201);
  return (await chamar("GET", `/produtos/item/${r.json().data.id}`)).json().data;
}

describe("Ficha do Produto, passo 6: Loja, Promoção e Fiscal no cadastro de produtos", () => {
  it("fabricado (Bloco B, B2): identidade, loja, promoção, fiscal e subgrupo mudam no cadastro; o grupo não vira de comprado", async () => {
    const { chamar } = await loja();
    let p = await fabricado(chamar, "Sonho");
    const salvar = (mudancas: Record<string, unknown>) => chamar("PUT", `/produtos/item/${p.id}`, comoVeio(p, mudancas));
    // Antes eram recusadas com CAMPO_DA_FICHA (a Etapa 1 morava na Ficha). Desde o Bloco B, o cadastro é o lugar delas.
    type Produto = typeof p;
    const mudancas = [(): Record<string, unknown> => ({ nome: "SONHO DE CREME" }), () => ({ marca: "OUTRA" }), (x: Produto = p) => ({ dados: { ...x.dados, estoqueMin: 9 } }), (x: Produto = p) => ({ dados: { ...x.dados, fotoUrl: "data:image/png;base64,AA" } })];
    for (const fazer of mudancas) {
      const mudanca = fazer();
      const r = await salvar(mudanca);
      expect(r.statusCode, JSON.stringify(mudanca)).toBe(200);
      p = r.json().data;
    }
    expect([p.nome, p.marca, p.dados.estoqueMin, p.dados.fotoUrl]).toEqual(["SONHO DE CREME", "OUTRA", 9, "data:image/png;base64,AA"]);
    expect((await salvar({ dados: { ...p.dados, estoqueMin: 30 } })).json().details.campo).toBe("estoqueMax"); // mínimo menor que o máximo (20)
    expect((await salvar({ grupoId: "g3" })).json().code).toBe("ORIGEM_NAO_MUDA");
    const ok = await salvar({
      subgrupoId: "g10s1", precoVenda: "7.35", custo: "2.10", locaisVendaIds: ["bem-vitrine", "bem-vasca"],
      dados: { ...p.dados, promocoes: [PROMO], fiscal: { ncm: "19059090" } }
    });
    expect(ok.statusCode).toBe(200);
    const salvo = ok.json().data;
    expect([salvo.subgrupoId, salvo.precoVenda, salvo.locaisVendaIds, salvo.dados.promocoes.length, salvo.dados.fiscal.ncm, salvo.origem]).toEqual(["g10s1", "7.35", ["bem-vitrine", "bem-vasca"], 1, "19059090", "fabricado"]);
    // A ordem é a da lista: trocar a ordem troca o primário.
    const trocou = (await chamar("PUT", `/produtos/item/${p.id}`, comoVeio(salvo, { locaisVendaIds: ["bem-vasca", "bem-vitrine"] }))).json().data;
    expect(trocou.locaisVendaIds).toEqual(["bem-vasca", "bem-vitrine"]);
    // Sem o campo, os locais ficam (quem não conhece o campo não apaga).
    const semCampo = (await chamar("PUT", `/produtos/item/${p.id}`, comoVeio(trocou, { custo: "2.20" }))).json().data;
    expect(semCampo.locaisVendaIds).toEqual(["bem-vasca", "bem-vitrine"]);
    // O resumo (que a tela guarda no aparelho) leva os locais.
    const doResumo = (await chamar("GET", "/produtos/resumo")).json().data.produtos.find((x: { id: string }) => x.id === p.id);
    expect(doResumo.locaisVendaIds).toEqual(["bem-vasca", "bem-vitrine"]);
  });

  it("produto base não é vendido: sem promoção e sem local de venda; comprado de transformação sem promoção", async () => {
    const { chamar } = await loja();
    const base = await fabricado(chamar, "Massa de sonho", "base");
    const comPromo = await chamar("PUT", `/produtos/item/${base.id}`, comoVeio(base, { dados: { ...base.dados, promocoes: [PROMO] } }));
    expect([comPromo.statusCode, comPromo.json().title]).toEqual([400, "O produto base não é vendido: não tem promoção."]);
    const comLocal = await chamar("PUT", `/produtos/item/${base.id}`, comoVeio(base, { locaisVendaIds: ["bem-vasca"] }));
    expect([comLocal.statusCode, comLocal.json().title]).toEqual([400, "O produto base não é vendido: não tem local de venda."]);
    // O fiscal do base continua no cadastro.
    expect((await chamar("PUT", `/produtos/item/${base.id}`, comoVeio(base, { dados: { ...base.dados, fiscal: { ncm: "19012000" } } }))).statusCode).toBe(200);
    const novo = { nome: "FARINHA", descricao: "FARINHA", tipo: "transformacao", status: "ativo", liberadoCompra: true, calculoAutomatico: false, grupoId: "g3", dados: { promocoes: [PROMO] } };
    expect((await chamar("POST", "/produtos", novo)).json().title).toBe("Promoção vale só para produto de revenda ou fabricado final.");
    expect((await chamar("POST", "/produtos", { ...novo, tipo: "revenda" })).statusCode).toBe(201);
  });

  it("locais de venda: só balcões e vitrines em uso do Patrimônio; o baixado que o produto já tinha continua; bem em uso não é excluído", async () => {
    const { chamar } = await loja();
    const novo = { nome: "ÁGUA", descricao: "ÁGUA", tipo: "revenda", status: "ativo", liberadoCompra: true, calculoAutomatico: false, grupoId: "g3", dados: {} };
    expect((await chamar("POST", "/produtos", { ...novo, locaisVendaIds: ["bem-forno"] })).json().title).toMatch(/FORNO não é um balcão ou vitrine/);
    expect((await chamar("POST", "/produtos", { ...novo, locaisVendaIds: ["bem-velha"] })).json().title).toMatch(/VITRINE VELHA não é um balcão ou vitrine/);
    expect((await chamar("POST", "/produtos", { ...novo, locaisVendaIds: ["bem-nao-existe"] })).json().title).toMatch(/não existe mais/);
    expect((await chamar("POST", "/produtos", { ...novo, locaisVendaIds: ["bem-vasca", "bem-vasca"] })).json().code).toBe("VALIDATION_ERROR");
    const criado = await chamar("POST", "/produtos", { ...novo, locaisVendaIds: ["bem-vitrine"] });
    expect([criado.statusCode, criado.json().data.locaisVendaIds]).toEqual([201, ["bem-vitrine"]]);
    // A vitrine é baixada depois: o produto continua com ela e salva normalmente (só não dá para escolher de novo).
    const vitrine = (await chamar("GET", "/patrimonio/bens/bem-vitrine")).json().data;
    expect((await chamar("PUT", "/patrimonio/bens/bem-vitrine", { ...vitrine, situacao: "baixado", dados: { ...vitrine.dados, baixa: { motivo: "descarte", data: "2026-12-01" } } })).statusCode).toBe(200);
    const p = criado.json().data;
    const resalvo = await chamar("PUT", `/produtos/item/${p.id}`, comoVeio(p, { custo: "1.00", locaisVendaIds: ["bem-vitrine", "bem-vasca"] }));
    expect([resalvo.statusCode, resalvo.json().data.locaisVendaIds]).toEqual([200, ["bem-vitrine", "bem-vasca"]]);
    // Excluir o balcão que é local de venda: recusado com o nome do produto.
    const vasca = (await chamar("GET", "/patrimonio/bens/bem-vasca")).json().data;
    const excluir = await chamar("DELETE", `/patrimonio/bens/bem-vasca?versao=${vasca.versao}`);
    expect([excluir.statusCode, excluir.json().code, excluir.json().title]).toEqual([409, "BEM_EM_USO", "Este bem é local de venda de: ÁGUA. Inative-o em vez de excluir."]);
  });

  it("o servidor confere as regras do cadastro com a mesma fonte da tela: promoções sobrepostas, balança e estoque pela embalagem", async () => {
    const { chamar } = await loja();
    const novo = { nome: "LEITE", descricao: "LEITE", tipo: "revenda", status: "ativo", liberadoCompra: true, calculoAutomatico: false, grupoId: "g3" };
    expect((await chamar("POST", "/produtos", { ...novo, dados: { promocoes: [PROMO, PROMO] } })).json().title).toBe("Promoções 1 e 2 se sobrepõem no mesmo dia e horário.");
    expect((await chamar("POST", "/produtos", { ...novo, dados: { pesavel: true } })).json().title).toBe("Informe a validade da balança em dias (0 a 999).");
    expect((await chamar("POST", "/produtos", { ...novo, dados: { qtdEmbalagem: 12, estoqueMin: 10, estoqueMax: 48 } })).json().title).toMatch(/não pode ser menor que a Qt. embalagem \(12\)/);
    expect((await chamar("POST", "/produtos", { ...novo, dados: { qtdEmbalagem: 12, estoqueMin: 12, estoqueMax: 48, pesavel: true, validadeBalanca: 15, promocoes: [PROMO] } })).statusCode).toBe(201);
  });

  it("promoção agendada vira compromisso na Agenda pelo servidor; inativar o produto tira; o nome trocado fica no histórico", async () => {
    const { admin, chamar } = await loja();
    const { pool } = await import("../../api/src/banco/conexao.ts");
    await pool.query(`INSERT INTO agenda_estado (empresa_id) VALUES ($1)`, [admin.empresaId]); // a Agenda da empresa já está no servidor
    const hoje = new Date();
    const iso = hoje.getFullYear() + "-" + String(hoje.getMonth() + 1).padStart(2, "0") + "-" + String(hoje.getDate()).padStart(2, "0");
    const agendada = { ...PROMO, agendada: true, dataInicio: iso, horaInicio: "08:00", horaFim: "10:00", repeticao: { tipo: "diaria", intervalo: 1 } };
    const novo = { nome: "CAFÉ", descricao: "CAFÉ", tipo: "revenda", status: "ativo", liberadoCompra: true, calculoAutomatico: false, grupoId: "g3", dados: { promocoes: [agendada] } };
    const r = await chamar("POST", "/produtos", novo);
    expect(r.statusCode).toBe(201);
    const p = r.json().data;
    expect(p.agenda).toEqual({ total: 1, falhas: [] });
    const [idAgenda] = p.dados.promocoes[0].agendaItemIds;
    const compromisso = (await chamar("GET", `/agenda/compromissos/${idAgenda}`)).json().data;
    expect([compromisso.titulo, compromisso.data, compromisso.hora]).toEqual(["Promoção: CAFÉ por R$ 0,50", iso, "08:00"]);
    // Trocar o nome atualiza o mesmo compromisso e fica no histórico de nomes do produto.
    const renomeado = (await chamar("PUT", `/produtos/item/${p.id}`, comoVeio(p, { nome: "CAFÉ TORRADO", descricao: "CAFÉ TORRADO" }))).json().data;
    expect(renomeado.dados.promocoes[0].agendaItemIds).toEqual([idAgenda]);
    expect((await chamar("GET", `/agenda/compromissos/${idAgenda}`)).json().data.titulo).toBe("Promoção: CAFÉ TORRADO por R$ 0,50");
    expect(renomeado.dados.historicoNomes.map((h: { nomeAnterior: string; nomeNovo: string }) => [h.nomeAnterior, h.nomeNovo])).toEqual([["CAFÉ", "CAFÉ TORRADO"]]);
    // Inativar o produto tira o compromisso da Agenda e a ligação.
    const inativo = (await chamar("PUT", `/produtos/item/${p.id}`, comoVeio(renomeado, { status: "inativo", liberadoCompra: false }))).json().data;
    expect([inativo.agenda.total, inativo.dados.promocoes[0].agendaItemIds]).toEqual([0, undefined]);
    expect((await chamar("GET", `/agenda/compromissos/${idAgenda}`)).statusCode).toBe(404);
  });

  it("cadastrar e inativar produto contam para a atividade da Agenda pelo servidor (vale para a tela nova e para a lista)", async () => {
    const { admin, chamar } = await loja();
    const { pool } = await import("../../api/src/banco/conexao.ts");
    await pool.query(`INSERT INTO agenda_estado (empresa_id) VALUES ($1)`, [admin.empresaId]);
    const criada = (await chamar("POST", "/agenda/grupos", { id: "lista-" + admin.empresaId.slice(0, 8), nome: "Loja", cor: "#2563eb" })).json();
    const lista = { id: criada.data?.grupo?.id ?? criada.data?.id };
    expect(lista.id, JSON.stringify(criada)).toBeTruthy();
    // O dia da Agenda é o de Brasília (horaLocal no servidor); com o dia da máquina, a CI (UTC) falhava depois das 21h.
    const iso = diaNegocio(new Date());
    const idTarefa = "ag-" + admin.empresaId.slice(0, 8);
    const criadaTarefa = await chamar("POST", "/agenda/compromissos", {
      id: idTarefa, grupoId: lista.id, titulo: "Cuidar do mix", data: iso, pessoas: [{ id: admin.usuarioId, ver: true }],
      vinculoTela: "#/saidas-mercadorias/cadastros-geral/compras-produtos", vinculoTitulo: "MER - Produtos",
      subtarefas: [{ titulo: "Cadastrar e inativar", executorId: admin.usuarioId, acoes: [{ acao: "produtos:cadastrar", quantidade: 1 }, { acao: "produtos:excluir", quantidade: 1 }] }]
    });
    expect(criadaTarefa.statusCode, criadaTarefa.body).toBeLessThan(300);
    const novo = { nome: "CHÁ", descricao: "CHÁ", tipo: "revenda", status: "ativo", liberadoCompra: true, calculoAutomatico: false, grupoId: "g3", dados: {} };
    const p = (await chamar("POST", "/produtos", novo)).json().data;
    await chamar("PUT", `/produtos/item/${p.id}`, comoVeio(p, { status: "inativo", liberadoCompra: false }));
    const depois = (await chamar("GET", `/agenda/compromissos/${idTarefa}`)).json().data;
    expect(depois.subtarefas[0].acoes.map((a: { acao: string; feitas: number }) => [a.acao, a.feitas])).toEqual([["produtos:cadastrar", 1], ["produtos:excluir", 1]]);
  });

  it("outra empresa não usa os balcões desta nem vê os locais dela", async () => {
    const a = await loja();
    const b = await loja();
    const novo = { nome: "SUCO", descricao: "SUCO", tipo: "revenda", status: "ativo", liberadoCompra: true, calculoAutomatico: false, grupoId: "g3", dados: {} };
    const pa = (await a.chamar("POST", "/produtos", { ...novo, locaisVendaIds: ["bem-vasca"] })).json().data;
    // Mesmos ids de bem nas duas empresas (cada uma tem o seu): o da B não aparece no produto da A, e o produto da B começa vazio.
    const pb = (await b.chamar("POST", "/produtos", novo)).json().data;
    expect(pb.locaisVendaIds).toEqual([]);
    expect((await a.chamar("GET", `/produtos/item/${pa.id}`)).json().data.locaisVendaIds).toEqual(["bem-vasca"]);
    expect((await b.chamar("GET", `/produtos/item/${pa.id}`)).statusCode).toBe(404);
    // A B apaga a vasca dela: a da A continua.
    const vascaB = (await b.chamar("GET", "/patrimonio/bens/bem-vasca")).json().data;
    expect((await b.chamar("DELETE", `/patrimonio/bens/bem-vasca?versao=${vascaB.versao}`)).statusCode).toBe(200);
    expect((await a.chamar("GET", `/produtos/item/${pa.id}`)).json().data.locaisVendaIds).toEqual(["bem-vasca"]);
  });
});
