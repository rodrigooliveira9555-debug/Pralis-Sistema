import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Taco, TACO_OFICIAL } from "@cicluz/shared";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// P-97, entrega 2 (0084): a TBCA importada por arquivo, ligada ao ingrediente; com ela a nutrição e o nome comum vêm da TBCA.
// Dados 100% fictícios (nenhum valor da TBCA real).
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

type Metodo = "GET" | "POST" | "PUT" | "DELETE";
const chamar = (cookie: string, method: Metodo, url: string, payload?: unknown) =>
  app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
const FARINHA = Taco.itensDe(TACO_OFICIAL).find((i) => i.descricao === "Farinha, de trigo")!.codigo;
const TBCA = { nome: "tbca-ficticia.csv", colunas: [["kcal", "kcal"], ["proteina", "g"]], linhas: [["BRC9001A", "Farinha fictícia", "Cereais", 400, 10], ["BRC9002B", "Outro fictício", "Cereais", 100, 1]] };

async function empresa() {
  const conta = await criarConta("administrador");
  const { cookie } = await entrar(app, conta.email, conta.senha);
  for (const [id, nome, papel] of [["p-pizza", "Massa de pizza", "base"], ["far-a", "Farinha A", null]] as const)
    await pool.query(
      `INSERT INTO produtos (empresa_id, id, codigo_interno, nome, descricao, tipo, status, origem, papel_producao, situacao_ficha, dados)
       VALUES ($1,$2,$2,$3,$3,$4,'ativo',$5,$6,$7,'{"unidade":"KG"}')`,
      [conta.empresaId, id, nome, papel ? "transformacao" : "revenda", papel ? "fabricado" : "comprado", papel, papel ? "pendente" : null]
    );
  return { cookie, conta };
}

describe("P-97 entrega 2: TBCA", () => {
  it("sem a TBCA não liga; importa, liga, o nome e a nutrição vêm dela; tirar a TBCA volta à TACO", async () => {
    const { cookie } = await empresa();
    const r0 = (await chamar(cookie, "GET", "/producao/ingredientes")).json().data;
    expect(r0.tbca).toBeNull();
    expect((await chamar(cookie, "GET", "/producao/tbca")).json().data).toBeNull();
    const ing = (await chamar(cookie, "POST", "/producao/ingredientes", { nome: "x", tacoCodigo: FARINHA, ativo: true, produtoIds: ["far-a"], produtoPrincipalId: "far-a" })).json().data;
    expect([ing.nome, ing.tbcaCodigo]).toEqual(["Farinha, de trigo", null]);
    const semTbca = await chamar(cookie, "PUT", `/producao/ingredientes/${ing.id}`, { ...ing, tbcaCodigo: "BRC9001A" });
    expect([semTbca.statusCode, semTbca.json().title, semTbca.json().details?.campo]).toEqual([400, "A TBCA ainda não foi importada: importe o arquivo antes de ligar.", "tbcaCodigo"]);

    const imp = await chamar(cookie, "PUT", "/producao/tbca", TBCA);
    expect(imp.statusCode, imp.body).toBe(200);
    expect(imp.json().data.tbca).toMatchObject({ nome: "tbca-ficticia.csv", alimentos: 2 });
    expect((await chamar(cookie, "GET", "/producao/tbca")).json().data.linhas).toHaveLength(2);
    expect((await chamar(cookie, "PUT", "/producao/tbca", { ...TBCA, linhas: [[1, "X", "G", 1, 1]] })).statusCode).toBe(400);

    const ligado = await chamar(cookie, "PUT", `/producao/ingredientes/${ing.id}`, { ...ing, tbcaCodigo: "brc9001a" });
    expect(ligado.statusCode, ligado.body).toBe(200);
    expect([ligado.json().data.nome, ligado.json().data.tbcaCodigo]).toEqual(["Farinha fictícia", "BRC9001A"]);
    const outro = await chamar(cookie, "POST", "/producao/ingredientes", { nome: "y", tacoCodigo: null, tbcaCodigo: "BRC9001A", ativo: true, produtoIds: [], produtoPrincipalId: null });
    expect([outro.statusCode, outro.json().title]).toEqual([400, 'Este alimento da TBCA já é o nome comum "Farinha fictícia": ligue as marcas a ele.']);

    // A ficha: 1 kg da farinha → 400 kcal por 100 g (da TBCA, não os 360 da TACO).
    const etapa = { id: "e1", automatica: null, processoId: "proc-misturar", processoAntigo: null, alvoComponenteId: null, localId: null, instrucao: "", faixaDe: null, faixaAte: null, gargalo: false, capacidadeMin: null, capacidadeMax: null, capacidadeUnidade: null, tempoMin: 0, acompanhamento: "com", minutosPresos: null, nivelMinimo: null, cargoKey: null, cargoNome: null, cargosAlternativos: [], itens: [], bens: [], apoio: [] };
    const f = await chamar(cookie, "POST", "/producao/fichas-tecnicas", { produtoId: "p-pizza", nome: "Do zero", padrao: true, ativa: true, rende: 10, producaoDe: null, producaoAte: null, pesoFinalKg: null, pesoUnitarioG: null, porcaoG: null, estrutura: [{ id: "x1", componenteId: "comp-ingrediente", produtoId: "far-a", ingredienteId: ing.id, quantidade: 1, unidade: "KG" }], etapas: [etapa] });
    expect(f.statusCode, f.body).toBe(201);
    const contas = (await chamar(cookie, "GET", `/producao/fichas-tecnicas/${f.json().data.id}/contas`)).json().data;
    expect(contas.nutricao.por100g.kcal).toBe(400);
    expect((await chamar(cookie, "GET", "/producao/fichas-tecnicas")).json().data.ingredientes[0]).toMatchObject({ nome: "Farinha fictícia", tbcaCodigo: "BRC9001A" });

    // Tirar a TBCA: o nome e a nutrição voltam à TACO; o código fica guardado no ingrediente.
    const tirada = await chamar(cookie, "DELETE", "/producao/tbca");
    expect([tirada.statusCode, tirada.json().data.tbca]).toEqual([200, null]);
    const depois = tirada.json().data.ingredientes.find((i: { id: string }) => i.id === ing.id);
    expect([depois.nome, depois.tbcaCodigo]).toEqual(["Farinha, de trigo", "BRC9001A"]);
    const contasTaco = (await chamar(cookie, "GET", `/producao/fichas-tecnicas/${f.json().data.id}/contas`)).json().data;
    expect(Math.round(contasTaco.nutricao.por100g.kcal)).toBe(360);
  });

  it("sem login não entra; outra empresa não vê a TBCA de ninguém", async () => {
    const { cookie } = await empresa();
    await chamar(cookie, "PUT", "/producao/tbca", TBCA);
    expect((await app.inject({ method: "GET", url: "/api/producao/tbca" })).statusCode).toBe(401);
    const outra = await empresa();
    expect((await chamar(outra.cookie, "GET", "/producao/tbca")).json().data).toBeNull();
    // O banco barra código fora do formato.
    await pool.query(`INSERT INTO producao_ingredientes (empresa_id, id, nome, nome_chave) VALUES ($1,'z','Z','z')`, [outra.conta.empresaId]);
    await expect(pool.query(`UPDATE producao_ingredientes SET tbca_codigo = 'BRC 1' WHERE empresa_id = $1`, [outra.conta.empresaId])).rejects.toThrow(/producao_ingredientes_tbca_check/);
  });
});
