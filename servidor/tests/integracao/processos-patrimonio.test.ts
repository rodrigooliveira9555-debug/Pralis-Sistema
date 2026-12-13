import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";
import { criarFabricado } from "./fabricado.ts";

// Ficha do Produto — Estrutura e Processos, Bloco A (10/12/2026): catálogo único de processos (A1), utensílios do equipamento (A3),
// usado não exclui (A5) e o aviso das fichas quando a capacidade muda (A6). Dados 100% fictícios.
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
  mercadorias: [{ id: "g10", name: "FAB. PRÓPRIA PROD FINAL", papelProducao: "final", active: true, icon: 0, children: [] }],
  despesas: [], vendas: [], retiradas: [], "tipos-venda": [], bandeiras: [], operadoras: []
};
const gas = { energia: "gas", consumoGas: { valor: 1, unidade: "kg/h" } };

/** Empresa com assadeiras, um forno de 8 assadeiras 70x60 e uma masseira; as fichas técnicas do site antigo vão no documento da Produção. */
async function cozinha(fichasTecnicas: unknown[] = []) {
  const admin = await criarConta("administrador");
  const { cookie } = await entrar(app, admin.email, admin.senha);
  const chamar = (method: "GET" | "POST" | "PUT" | "DELETE", url: string, payload?: unknown) =>
    app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
  await chamar("POST", "/documentos/importacao", {
    itens: [
      { chave: "cicluz-financial-hierarchy-v1", valor: JSON.stringify(GRUPOS) },
      { chave: "cicluz-producao-v1", valor: JSON.stringify({ versao: 1, produtos: [], fichas: fichasTecnicas, pedidos: [] }) }
    ]
  });
  const bem = (id: string, extra: Record<string, unknown>) =>
    chamar("POST", "/patrimonio/bens", { id, numero: null, nome: id, categoria: "MAC", situacao: "ativo", localId: null, processoIds: [], utensilioIds: [], dados: {}, ...extra });
  await bem("bem-6060", { categoria: "UTS", nome: "ASSADEIRA 70X60" });
  await bem("bem-3570", { categoria: "UTS", nome: "ASSADEIRA 35X70" });
  await bem("bem-bacia", { categoria: "UTS", nome: "BACIA", situacao: "inativo" });
  await bem("bem-solto", { categoria: "UTS", nome: "BANDEJA SOLTA" });
  const forno = await bem("bem-forno", {
    nome: "FORNO TURBO",
    processoIds: ["proc-assar"],
    utensilioIds: ["bem-6060", "bem-3570", "bem-bacia"],
    dados: { ...gas, ciclos: [{ id: "c1", tipo: "discreto", unidade: "UTS", utensilioId: "bem-6060", minimo: 2, maximo: 8, tempoMin: 25, tempoPor: "ciclo" }] }
  });
  expect(forno.statusCode).toBe(201);
  await bem("bem-masseira", { nome: "MASSEIRA", processoIds: ["proc-misturar"], dados: { ...gas, ciclos: [{ id: "c1", tipo: "discreto", unidade: "KG", maximo: 40 }] } });
  // Os produtos das fichas técnicas antigas (a ficha de produto que não existe mais fica só no documento).
  const { pool } = await import("../../api/src/banco/conexao.ts");
  for (const [id, nome] of [["p-1", "PAO UM"], ["p-2", "PAO DOIS"], ["p-x", "PAO X"]])
    await pool.query(
      `INSERT INTO produtos (empresa_id, id, codigo_interno, nome, descricao, tipo, status, origem, papel_producao, situacao_ficha) VALUES ($1,$2,$2,$3,$3,'transformacao','ativo','fabricado','final','pendente')`,
      [admin.empresaId, id, nome]
    );
  return { chamar, conta: admin };
}

describe("catálogo de processos e Patrimônio (Bloco A)", () => {
  it("A1: a lista conta as fichas técnicas do site antigo por processo (a etapa antiga conta no par do catálogo)", async () => {
    const { chamar } = await cozinha([
      { id: "ft-1", produtoId: "p-1", nome: "Do zero", quantidadeBase: 10, etapas: [{ processo: "misturar", recursos: [] }, { processo: "proc-assar", recursos: [] }, { processo: "assar", recursos: [] }] },
      { id: "ft-2", produtoId: "p-2", nome: "Com kit", quantidadeBase: 10, etapas: [{ processo: "finalizar", recursos: [] }, { processo: "receber", recursos: [] }] }
    ]);
    const tipos = (await chamar("GET", "/patrimonio/tipos-processo")).json().data as { id: string; fichasTecnicas: number }[];
    const conta = (id: string) => tipos.find((t) => t.id === id)?.fichasTecnicas;
    expect([conta("proc-misturar"), conta("proc-assar"), conta("proc-decorar"), conta("proc-embalar")]).toEqual([1, 1, 1, 0]);
  });

  it("A3: utensílios do equipamento, com a situação e a capacidade do equipamento em cada um; o que o ciclo conta entra mesmo fora da lista", async () => {
    const { chamar } = await cozinha();
    const r = await chamar("GET", "/patrimonio/bens/bem-forno/utensilios");
    expect(r.statusCode).toBe(200);
    const d = r.json().data;
    expect(d.equipamento).toEqual({ id: "bem-forno", nome: "FORNO TURBO", situacao: "ativo", processoIds: ["proc-assar"] });
    expect(d.utensilios.map((u: { id: string; situacao: string }) => [u.id, u.situacao])).toEqual([
      ["bem-3570", "ativo"], ["bem-6060", "ativo"], ["bem-bacia", "inativo"]
    ]);
    expect(d.utensilios.find((u: { id: string }) => u.id === "bem-6060").ciclos).toEqual([{ tipo: "discreto", minimo: 2, maximo: 8, tempoMin: 25, tempoPor: "ciclo" }]);
    expect(d.utensilios.find((u: { id: string }) => u.id === "bem-3570").ciclos).toEqual([]);
    // A masseira não tem utensílio (ciclo em kg); o bem que não existe dá 404; outra empresa não vê.
    expect((await chamar("GET", "/patrimonio/bens/bem-masseira/utensilios")).json().data.utensilios).toEqual([]);
    expect((await chamar("GET", "/patrimonio/bens/bem-nada/utensilios")).statusCode).toBe(404);
    const outra = await cozinha();
    expect((await outra.chamar("GET", "/patrimonio/bens/bem-forno/utensilios")).json().data.utensilios).toHaveLength(3);
    const semLogin = await app.inject({ method: "GET", url: "/api/patrimonio/bens/bem-forno/utensilios" });
    expect(semLogin.statusCode).toBe(401);
  });

  it("A5: bem usado só na Ficha Técnica do site antigo não se exclui (antes a lista nova excluía); sem uso, exclui", async () => {
    const { chamar } = await cozinha([{ id: "ft-1", produtoId: "p-1", nome: "Do zero", quantidadeBase: 10, etapas: [{ processo: "misturar", recursos: [{ patrimonioId: "bem-masseira" }] }] }]);
    const masseira = (await chamar("GET", "/patrimonio/bens/bem-masseira")).json().data;
    const r = await chamar("DELETE", `/patrimonio/bens/bem-masseira?versao=${masseira.versao}`);
    expect([r.statusCode, r.json().code]).toEqual([409, "BEM_EM_USO"]);
    expect(r.json().title).toMatch(/Ficha Técnica: Do zero \(PAO UM\)\. Inative-o/);
    const solto = (await chamar("GET", "/patrimonio/bens/bem-solto")).json().data;
    expect((await chamar("DELETE", `/patrimonio/bens/bem-solto?versao=${solto.versao}`)).statusCode).toBe(200);
  });

  it("A6: mudar o ciclo devolve as fichas que usam o bem (Ficha do Produto e Ficha Técnica); mudar outra coisa não", async () => {
    const { chamar } = await cozinha([
      { id: "ft-1", produtoId: "p-x", nome: "Do zero", quantidadeBase: 10, etapas: [{ processo: "assar", recursos: [{ patrimonioId: "bem-forno" }] }] },
      { id: "ft-2", produtoId: "p-x", nome: "Sem o forno", quantidadeBase: 10, etapas: [{ processo: "assar", recursos: [{ patrimonioId: "bem-masseira" }] }] }
    ]);
    // O fabricado nasce no cadastro de produtos, com o Como se pede (Bloco B).
    const { r: ficha } = await criarFabricado(chamar, {
      nome: "Pão de sal", papel: "final", processoId: "proc-assar", equipamentoId: "bem-forno", utensilios: [{ utensilioId: "bem-6060", quantidade: 30 }],
      minimo: 30, utensilioPadraoId: "bem-6060", multiplo: true, maximo: 600, modelo: "direto", modoEstoque: null, estoqueMin: null, estoqueMax: null
    });
    expect(ficha.statusCode).toBe(201);
    const forno = (await chamar("GET", "/patrimonio/bens/bem-forno")).json().data;
    const corpo = (dados: Record<string, unknown>, versao: number) => ({
      numero: forno.numero, nome: forno.nome, categoria: forno.categoria, situacao: forno.situacao, localId: forno.localId,
      processoIds: forno.processoIds, utensilioIds: forno.utensilioIds, dados, versao
    });
    // Só o nome técnico muda: sem aviso.
    const semMudar = await chamar("PUT", "/patrimonio/bens/bem-forno", corpo({ ...forno.dados, nomeTecnico: "Turbo 8" }, forno.versao));
    expect(semMudar.statusCode).toBe(200);
    expect(semMudar.json().data.fichasAfetadas).toBeUndefined();
    // O máximo do ciclo passa de 8 para 10 assadeiras: as duas fichas que usam o forno aparecem.
    const ciclos = [{ ...(forno.dados.ciclos as Record<string, unknown>[])[0], maximo: 10 }];
    const mudou = await chamar("PUT", "/patrimonio/bens/bem-forno", corpo({ ...forno.dados, nomeTecnico: "Turbo 8", ciclos }, semMudar.json().data.versao));
    expect(mudou.statusCode).toBe(200);
    expect(mudou.json().data.fichasAfetadas).toEqual([
      { tipo: "produto", id: ficha.json().data.id, nome: expect.stringMatching(/P[ÃA]O DE SAL/i) },
      { tipo: "tecnica", id: "ft-1", nome: "Do zero (PAO X)" }
    ]);
    // A masseira só está numa ficha técnica: só ela aparece.
    const masseira = (await chamar("GET", "/patrimonio/bens/bem-masseira")).json().data;
    const m = await chamar("PUT", "/patrimonio/bens/bem-masseira", {
      ...corpo({ ...masseira.dados, ciclos: [{ id: "c1", tipo: "discreto", unidade: "KG", maximo: 50 }] }, masseira.versao),
      nome: masseira.nome, processoIds: masseira.processoIds, utensilioIds: masseira.utensilioIds
    });
    expect(m.json().data.fichasAfetadas).toEqual([{ tipo: "tecnica", id: "ft-2", nome: "Sem o forno (PAO X)" }]);
  });
});
