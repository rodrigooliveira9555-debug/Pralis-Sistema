import type { FastifyInstance } from "fastify";
import type { CascataDoProduto, NivelCascata } from "@cicluz/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";
import { comoVeio, criarFabricado } from "./fabricado.ts";

// Estoque em cascata (Bloco D, 0073): níveis gravados com o produto base, transferência, contagem e entrada da produção. Dados fictícios.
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

/** Empresa com o freezer e a geladeira e o arroz (base) com mínimo 10 e máximo 30 no cadastro. */
async function cozinha() {
  const admin = await criarConta("administrador");
  const { cookie } = await entrar(app, admin.email, admin.senha);
  const chamar = (method: "GET" | "POST" | "PUT" | "DELETE", url: string, payload?: unknown) =>
    app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
  await chamar("POST", "/documentos/importacao", { itens: [{ chave: "cicluz-financial-hierarchy-v1", valor: JSON.stringify(GRUPOS) }] });
  const bem = (id: string) => chamar("POST", "/patrimonio/bens", { id, numero: null, nome: id, categoria: "MOB", situacao: "ativo", localId: null, processoIds: [], utensilioIds: [], dados: {} });
  await bem("bem-freezer");
  await bem("bem-geladeira");
  const arroz = (await criarFabricado(chamar, { nome: "Arroz", papel: "base", estoqueMin: 10, estoqueMax: 30 })).r.json().data;
  const pao = (await criarFabricado(chamar, { nome: "Pão", papel: "final" })).r.json().data;
  const gravar = async (produtoId: string, estoqueNiveis: unknown) => {
    const atual = (await chamar("GET", `/produtos/item/${produtoId}`)).json().data;
    return chamar("PUT", `/produtos/item/${produtoId}`, comoVeio(atual, { estoqueNiveis }));
  };
  const niveis = async (produtoId: string): Promise<NivelCascata[]> => (await chamar("GET", `/estoque-cascata/produto/${produtoId}`)).json().data;
  const estado = async (produtoId: string): Promise<CascataDoProduto | undefined> =>
    ((await chamar("GET", "/estoque-cascata")).json().data.produtos as CascataDoProduto[]).find((p) => p.produtoId === produtoId);
  return { chamar, arroz, pao, gravar, niveis, estado };
}

const DOIS = [
  { nome: "Congelado", minimo: 20, maximo: 60, bemId: "bem-freezer" },
  { nome: "Resfriado", bemId: "bem-geladeira", tempoAlimentacaoH: 12 }
];

describe("estoque em cascata: os níveis no cadastro do produto base", () => {
  it("grava com o produto; o último nível lê o mínimo e o máximo do cadastro (nada muda no produto)", async () => {
    const { arroz, gravar, niveis, estado } = await cozinha();
    expect((await gravar(arroz.id, DOIS)).statusCode).toBe(200);
    const n = await niveis(arroz.id);
    expect(n.map((x) => [x.ordem, x.nome, x.minimo, x.maximo, x.bemId, x.tempoAlimentacaoH])).toEqual([
      [1, "Congelado", 20, 60, "bem-freezer", null],
      [2, "Resfriado", null, null, "bem-geladeira", 12]
    ]);
    const e = await estado(arroz.id);
    expect(e?.niveis[1]).toMatchObject({ minimo: 10, maximo: 30 });
    expect(e?.unidade).toBe("un");
    // Sem o campo, não mexe; lista vazia tira a cascata (saldo zero).
    const atual = await gravar(arroz.id, undefined);
    expect(atual.statusCode).toBe(200);
    expect((await niveis(arroz.id)).length).toBe(2);
    expect((await gravar(arroz.id, [])).statusCode).toBe(200);
    expect(await niveis(arroz.id)).toEqual([]);
  });

  it("recusa: produto final, um nível só, nome repetido, bem que não existe e nível novo depois do último", async () => {
    const { arroz, pao, gravar } = await cozinha();
    const titulo = async (r: Promise<{ statusCode: number; json: () => any }>) => { const x = await r; return [x.statusCode, x.json().title]; }; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(await titulo(gravar(pao.id, DOIS))).toEqual([400, "O estoque em cascata é do produto base (ex.: congelado → resfriado)."]);
    expect((await titulo(gravar(arroz.id, DOIS.slice(0, 1))))[0]).toBe(400);
    expect((await titulo(gravar(arroz.id, [{ nome: "Frio" }, { nome: "frio" }])))[0]).toBe(400);
    expect(await titulo(gravar(arroz.id, [{ nome: "Congelado", bemId: "nao-existe" }, { nome: "Resfriado" }]))).toEqual([400, "Congelado: o bem escolhido não existe mais no Patrimônio."]);
    expect((await gravar(arroz.id, DOIS)).statusCode).toBe(200);
  });

  it("D1: a base produzida direto não usa cascata; a que trabalha com estoque (ou sem resposta) usa", async () => {
    const { conferirNiveisDoProduto } = await import("../../api/src/estoque-cascata/estoque-cascata.service.ts");
    await expect(conferirNiveisDoProduto("empresa-qualquer", "base", DOIS.map((n) => ({ id: null, setorId: null, minimo: null, maximo: null, tempoAlimentacaoH: null, ...n })), "direto")).rejects.toThrow("A base produzida direto não usa estoque em cascata: tire a cascata ou marque que ela trabalha com estoque.");
    // Lista vazia (tirar a cascata) sempre passa, até na base direto.
    await expect(conferirNiveisDoProduto("empresa-qualquer", "base", [], "direto")).resolves.toBeUndefined();
    const { arroz, gravar } = await cozinha();
    expect((await gravar(arroz.id, DOIS)).statusCode).toBe(200);
  });
});

describe("estoque em cascata: unidade e Patrimônio", () => {
  it("a cascata conta na unidade de estoque (KG ou UN): base em litro é recusada", async () => {
    const { chamar, gravar } = await cozinha();
    const oleo = (await criarFabricado(chamar, { nome: "Óleo temperado", papel: "base", pesoUnidade: { quantidade: 1, medida: "LT" } })).r.json().data;
    const r = await gravar(oleo.id, DOIS);
    expect([r.statusCode, r.json().title]).toEqual([400, "Não dá para usar o estoque em cascata: a unidade de estoque do produto tem de ser KG ou UN."]);
  });

  it("o bem que guarda um nível não é excluído (só inativado)", async () => {
    const { chamar, arroz, gravar } = await cozinha();
    await gravar(arroz.id, DOIS);
    const freezer = (await chamar("GET", "/patrimonio/bens/bem-freezer")).json().data;
    const r = await chamar("DELETE", `/patrimonio/bens/bem-freezer?versao=${freezer.versao}`);
    expect([r.statusCode, r.json().title]).toEqual([409, "Este bem guarda o estoque em cascata de: ARROZ. Inative-o em vez de excluir."]);
  });
});

describe("estoque em cascata: a operação", () => {
  it("entrada da produção no nível 1 (uma vez por ordem), transferência até o disponível, chegando pelo tempo de alimentação", async () => {
    const { chamar, arroz, gravar, niveis, estado } = await cozinha();
    await gravar(arroz.id, DOIS);
    const [congelado, resfriado] = await niveis(arroz.id);
    const entrada = { produtoId: arroz.id, quantidade: 40, origemId: "op-1" };
    expect((await chamar("POST", "/estoque-cascata/entradas", entrada)).json().data).toEqual({ entrou: true });
    expect((await chamar("POST", "/estoque-cascata/entradas", entrada)).json().data).toEqual({ entrou: false });
    const demais = await chamar("POST", "/estoque-cascata/transferencias", { id: "t-0", produtoId: arroz.id, deNivelId: congelado!.id, paraNivelId: resfriado!.id, quantidade: 41 });
    expect([demais.statusCode, demais.json().title]).toEqual([400, "Só há 40 disponível em Congelado."]);
    const pulando = await chamar("POST", "/estoque-cascata/transferencias", { id: "t-x", produtoId: arroz.id, deNivelId: resfriado!.id, paraNivelId: congelado!.id, quantidade: 1 });
    expect(pulando.statusCode).toBe(400);
    const t = { id: "t-1", produtoId: arroz.id, deNivelId: congelado!.id, paraNivelId: resfriado!.id, quantidade: 15 };
    expect((await chamar("POST", "/estoque-cascata/transferencias", t)).json().data).toEqual({ feita: true });
    expect((await chamar("POST", "/estoque-cascata/transferencias", t)).json().data).toEqual({ feita: false });
    const e = await estado(arroz.id);
    expect(e?.brutos[0]).toEqual({ nivelId: congelado!.id, soma: 25, chegando: [] });
    expect(e?.brutos[1]?.soma).toBe(15);
    const chegando = e?.brutos[1]?.chegando[0];
    expect(chegando?.quantidade).toBe(15);
    const horas = (Date.parse(chegando!.disponivelEm) - Date.now()) / 3_600_000;
    expect(horas).toBeGreaterThan(11.9);
    expect(horas).toBeLessThanOrEqual(12);
  });

  it("contagem do nível de cima vale; o último é o estoque do produto; nível com saldo não sai da cascata", async () => {
    const { chamar, arroz, gravar, niveis } = await cozinha();
    await gravar(arroz.id, DOIS);
    const [congelado, resfriado] = await niveis(arroz.id);
    expect((await chamar("POST", "/estoque-cascata/contagens", { produtoId: arroz.id, nivelId: congelado!.id, contado: 8 })).json().data).toEqual({ ajuste: 8 });
    expect((await chamar("POST", "/estoque-cascata/contagens", { produtoId: arroz.id, nivelId: resfriado!.id, contado: 8 })).statusCode).toBe(400);
    const tirar = await gravar(arroz.id, []);
    expect([tirar.statusCode, tirar.json().title]).toEqual([409, "Congelado ainda tem 8 no estoque: transfira ou conte zero antes de tirar o nível."]);
    // Nível novo entra antes do último (o último é o estoque do produto).
    const depois = await gravar(arroz.id, [{ ...DOIS[0], id: congelado!.id }, { ...DOIS[1], id: resfriado!.id }, { nome: "Exposição" }]);
    expect(depois.statusCode).toBe(400);
    const antes = await gravar(arroz.id, [{ ...DOIS[0], id: congelado!.id }, { nome: "Descongelando", tempoAlimentacaoH: 6 }, { ...DOIS[1], id: resfriado!.id }]);
    expect(antes.statusCode).toBe(200);
    expect((await niveis(arroz.id)).map((n) => n.nome)).toEqual(["Congelado", "Descongelando", "Resfriado"]);
    await chamar("POST", "/estoque-cascata/contagens", { produtoId: arroz.id, nivelId: congelado!.id, contado: 0 });
    expect((await gravar(arroz.id, [])).statusCode).toBe(200);
  });
});
