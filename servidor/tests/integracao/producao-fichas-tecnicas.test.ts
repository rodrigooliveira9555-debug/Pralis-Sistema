import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";
import { FichaTecnica as FT } from "@cicluz/shared";
import { comSubetapas } from "./etapa-antiga.ts";

// Ficha Técnica (Bloco C, tabelas da 0072): API, regras no servidor e a cópia única das fichas do documento antigo. Dados 100% fictícios.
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

type Metodo = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
const chamar = (cookie: string, method: Metodo, url: string, payload?: unknown) =>
  app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });

async function empresa(documentos: Record<string, unknown> = {}) {
  const conta = await criarConta("administrador");
  const { cookie } = await entrar(app, conta.email, conta.senha);
  const itens = Object.entries(documentos).map(([chave, v]) => ({ chave, valor: JSON.stringify(v) }));
  if (itens.length) await chamar(cookie, "POST", "/documentos/importacao", { itens });
  const produto = (id: string, nome: string, papel: "final" | "base" | null) =>
    pool.query(
      `INSERT INTO produtos (empresa_id, id, codigo_interno, nome, descricao, tipo, status, origem, papel_producao, situacao_ficha)
       VALUES ($1,$2,$2,$3,$3,$4,'ativo',$5,$6,$7)`,
      [conta.empresaId, id, nome, papel ? "transformacao" : "revenda", papel ? "fabricado" : "comprado", papel, papel ? "pendente" : null]
    );
  await produto("p-pizza", "Massa de pizza", "base");
  await produto("p-pao", "Pão de sal", "final");
  await produto("p-massa", "Massa de pão de sal", "base");
  await produto("p-farinha", "Farinha de trigo", null);
  await produto("p-agua", "Água", null);
  const bem = async (id: string, nome: string, processos: string[]) => {
    await pool.query(`INSERT INTO patrimonio_bens (empresa_id, id, nome, categoria) VALUES ($1,$2,$3,'equipamento')`, [conta.empresaId, id, nome]);
    for (const p of processos) await pool.query(`INSERT INTO patrimonio_bem_processos (empresa_id, bem_id, tipo_processo_id) VALUES ($1,$2,$3)`, [conta.empresaId, id, p]);
  };
  await bem("b-masseira", "Masseira 25 kg", ["proc-misturar"]);
  await bem("b-forno", "Forno turbo", ["proc-assar"]);
  return { cookie, conta };
}
const ESTRUTURA = [
  { id: "x1", componenteId: "comp-ingrediente", produtoId: "p-farinha", quantidade: 1, unidade: "KG" },
  { id: "x2", componenteId: "comp-ingrediente", produtoId: "p-agua", quantidade: 0.6, unidade: "LT" }
];
// Demanda de 21/12, entrega 4: a etapa de antes vira sub-etapas pela regra da 0091 (etapa-antiga.ts).
const etapa = (id: string, extra: Record<string, unknown> = {}) => comSubetapas({
  id, automatica: null, processoId: "proc-misturar", processoAntigo: null, alvoComponenteId: null, localId: null, instrucao: "", faixaDe: null, faixaAte: null,
  gargalo: false, capacidadeMin: null, capacidadeMax: null, capacidadeUnidade: null, tempoMin: 12, acompanhamento: "com", minutosPresos: null,
  nivelMinimo: "intermediario", cargoKey: null, cargoNome: "PIZZAIOLO", cargosAlternativos: [], itens: ["x1", "x2"],
  bens: [{ bemId: "b-masseira", papel: "equipamento", principal: true }], apoio: [], ...extra
});
const ficha = (extra: Record<string, unknown> = {}) => ({
  produtoId: "p-pizza", nome: "Do zero", padrao: false, ativa: true, rende: 10, producaoDe: null, producaoAte: null, pesoFinalKg: 1.5, pesoUnitarioG: null, porcaoG: null,
  estrutura: ESTRUTURA, etapas: [etapa("e-misturar"), etapa("e-porcionar", { processoId: "proc-porcionar", itens: [], bens: [], apoio: [{ id: "a1", senso: "higiene", tipo: null, escopo: "utensilio", tempoMin: 5, tempoModo: "fixo", bemIds: [] }] })],
  ...extra
});

describe("fichas técnicas: a cópia única do documento antigo", () => {
  it("traz as fichas com o mesmo id, uma etapa por linha de tempo, a pré-pesagem automática e uma padrão por produto; uma vez só", async () => {
    const producao = {
      versao: 1,
      fichas: [
        {
          id: "ft-pao", produtoId: "p-pao", nome: "Do zero", padrao: true, quantidadeBase: 100, rendimentoLiquido: 6,
          etapas: [
            { id: "et-a", processo: "pre-pesar", ingredientes: [{ produtoId: "p-farinha", quantidade: 4, unidade: "KG" }], recursos: [{ tempoMin: 10, acompanhamento: 1 }] },
            { id: "et-b", processo: "misturar", ingredientes: [{ produtoId: "p-agua", quantidade: 2.4, unidade: "LT" }], recursos: [{ patrimonioId: "b-masseira", tempoMin: 5, acompanhamento: 1, principal: true }, { patrimonioId: "b-masseira", tempoMin: 10, acompanhamento: 0.5 }] },
            { id: "et-c", processo: "receber", recursos: [] }
          ]
        },
        { id: "ft-pao-2", produtoId: "p-pao", nome: "Com kit", padrao: true, quantidadeBase: 50, etapas: [{ id: "et-a", processo: "assar", ingredientes: [{ produtoId: "p-farinha", quantidade: 2, unidade: "KG" }], recursos: [{ patrimonioId: "b-forno", tempoMin: 18, acompanhamento: 0 }] }] },
        { id: "ft-sumiu", produtoId: "p-nao-existe", nome: "Fica no documento", quantidadeBase: 1, etapas: [] }
      ],
      // P-97, entrega 6 (0087): a ordem do documento vai para a tabela producao_ordens (formato completo do site).
      ordens: [{ id: "op-1", numero: 1, pedidoId: null, origem: "reposicao", produtoId: "p-pao", fichaId: "ft-pao", quantidade: 10, dataEntrega: "2026-12-15", janelaDe: "06:00", janelaAte: "08:00", status: "ativa", etapas: [] }]
    };
    const { cookie } = await empresa({ "cicluz-producao-v1": producao });
    const r = (await chamar(cookie, "GET", "/producao/fichas-tecnicas")).json().data;
    expect(r.podeEditar).toBe(true);
    expect(r.componentes.map((c: { id: string }) => c.id)).toEqual(["comp-ingrediente", "comp-massa", "comp-recheio", "comp-cobertura", "comp-embalagem"]);
    const fichas = r.fichas as (FT.FichaTecnica & { etapas: FT.EtapaFicha[] })[];
    expect(fichas.map((f) => [f.id, f.padrao])).toEqual([["ft-pao-2", false], ["ft-pao", true]]);
    const pao = fichas.find((f) => f.id === "ft-pao")!;
    const tempo = (e: (typeof pao.etapas)[number]) => e.subetapas.find((s) => s.tipo === "patrimonio");
    expect(pao.etapas.map((e) => [e.automatica, e.processoId, e.processoAntigo, tempo(e)?.tempoMin ?? 0, tempo(e)?.acompanhamento ?? "com", tempo(e)?.minutosPresos ?? null])).toEqual([
      ["pre_pesagem", "proc-pre-pesar", null, 10, "com", null],
      [null, "proc-misturar", null, 5, "com", null],
      [null, "proc-misturar", null, 10, "parcial", 5],
      [null, null, "receber", 0, "com", null]
    ]);
    // A etapa "pre-pesar" de antes virou a automática; a pré-pesagem lista os insumos (farinha e água).
    expect([pao.etapas[0]!.id, FT.itensDaEtapa(pao.etapas[0]!).length]).toEqual(["et-a", 2]);
    // O id da etapa repetido entre fichas (et-a) ganha outro na segunda: a chave é por empresa.
    const ids = fichas.flatMap((f) => f.etapas.map((e) => e.id));
    expect(new Set(ids).size).toBe(ids.length);
    // Ficha em uso numa ordem não se exclui; a outra sim. Excluída, não volta do documento.
    expect((await chamar(cookie, "DELETE", "/producao/fichas-tecnicas/ft-pao")).statusCode).toBe(409);
    expect((await chamar(cookie, "DELETE", "/producao/fichas-tecnicas/ft-pao-2")).statusCode).toBe(204);
    expect((await chamar(cookie, "GET", "/producao/fichas-tecnicas")).json().data.fichas.map((f: { id: string }) => f.id)).toEqual(["ft-pao"]);
  });
});

describe("fichas técnicas no servidor", () => {
  it("cria com as automáticas, a primeira é a padrão, edita com a versão e devolve as regras do PDF em português", async () => {
    const { cookie } = await empresa();
    const criada = await chamar(cookie, "POST", "/producao/fichas-tecnicas", ficha());
    expect(criada.statusCode, criada.body).toBe(201);
    const f = criada.json().data;
    expect([f.id.startsWith("ft-"), f.padrao, f.versao]).toEqual([true, true, 1]);
    expect(f.etapas.map((e: { automatica: string | null; processoId: string }) => [e.automatica, e.processoId])).toEqual([
      ["pre_pesagem", "proc-pre-pesar"],
      [null, "proc-misturar"],
      [null, "proc-porcionar"]
    ]);
    // O tempo da etapa (12 min) e o 5S de antes (higiene dos utensílios, 5 min fixos) viram duas sub-etapas Patrimônio; o 5S com Higienizar.
    expect(f.etapas[2].subetapas).toMatchObject([
      { tipo: "patrimonio", tarefas: [], tempoMin: 12, tempoModo: "por_ciclo", nivel: "intermediario" },
      { tipo: "patrimonio", tarefas: ["higienizar"], tempoMin: 5, tempoModo: "fixo", acompanhamento: "com", itens: [] }
    ]);
    expect(FT.itensDaEtapa(f.etapas[1])).toHaveLength(2);

    const casos: [Record<string, unknown>, RegExp][] = [
      [{ estrutura: [], etapas: [etapa("e1", { itens: [] })] }, /ao menos um ingrediente/],
      [{ produtoId: "p-farinha" }, /fabricação própria/],
      [{ etapas: [etapa("e1", { bens: [{ bemId: "b-forno", papel: "equipamento", principal: true }] })] }, /não faz misturar/],
      [{ etapas: [etapa("e1", { acompanhamento: "parcial" })] }, /a pessoa fica presa/],
      [{ estrutura: [{ id: "x1", componenteId: "comp-recheio", produtoId: "p-farinha", quantidade: 1, unidade: "KG" }], etapas: [etapa("e1", { itens: [] })] }, /recheio é sempre um produto base/]
    ];
    for (const [extra, msg] of casos) {
      const r = await chamar(cookie, "POST", "/producao/fichas-tecnicas", ficha(extra));
      expect(r.statusCode, JSON.stringify(extra)).toBe(400);
      expect(r.json().title).toMatch(msg);
    }
    // Base dentro de base: a massa do pão usa a pizza; a pizza não pode usar a massa do pão.
    expect((await chamar(cookie, "POST", "/producao/fichas-tecnicas", ficha({ produtoId: "p-massa", estrutura: [{ id: "y", componenteId: "comp-massa", produtoId: "p-pizza", quantidade: 1, unidade: "KG" }], etapas: [etapa("e1", { itens: [] })] }))).statusCode).toBe(201);
    const ciclo = await chamar(cookie, "PUT", `/producao/fichas-tecnicas/${f.id}`, { ...ficha({ estrutura: [...ESTRUTURA, { id: "x3", componenteId: "comp-massa", produtoId: "p-massa", quantidade: 1, unidade: "KG" }] }), versao: 1 });
    expect([ciclo.statusCode, ciclo.json().title]).toEqual([400, "Base dentro de si mesma: Massa de pizza › Massa de pão de sal › Massa de pizza. Tire o item que fecha o ciclo."]);

    const editada = await chamar(cookie, "PUT", `/producao/fichas-tecnicas/${f.id}`, { ...f, nome: "Do zero (forno novo)", versao: 1 });
    expect([editada.statusCode, editada.json().data.versao, editada.json().data.nome]).toEqual([200, 2, "Do zero (forno novo)"]);
    // Os ids das etapas e das linhas ficam (as ordens guardam o id da etapa).
    expect(editada.json().data.etapas.map((e: { id: string }) => e.id)).toEqual(f.etapas.map((e: { id: string }) => e.id));
    expect((await chamar(cookie, "PUT", `/producao/fichas-tecnicas/${f.id}`, { ...f, versao: 1 })).statusCode).toBe(409);
  });

  it("duplicar, trocar a padrão e inativar a padrão passam a vez para outra ativa", async () => {
    const { cookie } = await empresa();
    const a = (await chamar(cookie, "POST", "/producao/fichas-tecnicas", ficha())).json().data;
    const b = (await chamar(cookie, "POST", `/producao/fichas-tecnicas/${a.id}/duplicar`)).json().data;
    expect([b.nome, b.padrao, b.id === a.id]).toEqual(["Do zero (cópia)", false, false]);
    expect(b.etapas.map((e: { id: string }) => e.id).some((id: string) => a.etapas.some((x: { id: string }) => x.id === id))).toBe(false);
    expect((await chamar(cookie, "POST", `/producao/fichas-tecnicas/${b.id}/padrao`)).json().data.padrao).toBe(true);
    const lista = async () => (await chamar(cookie, "GET", "/producao/fichas-tecnicas")).json().data.fichas.map((f: { id: string; padrao: boolean; ativa: boolean }) => [f.id === a.id ? "a" : "b", f.padrao, f.ativa]).sort();
    expect(await lista()).toEqual([["a", false, true], ["b", true, true]]);
    const bAtual = (await chamar(cookie, "GET", `/producao/fichas-tecnicas/${b.id}`)).json().data;
    expect((await chamar(cookie, "PUT", `/producao/fichas-tecnicas/${b.id}`, { ...bAtual, ativa: false, padrao: false })).statusCode).toBe(200);
    expect(await lista()).toEqual([["a", true, true], ["b", false, false]]);
  });

  it("P-99, pergunta 1: a ficha rende o pedido mínimo do Como se pede; a antiga não muda sozinha e a cópia nasce ajustada", async () => {
    const { cookie, conta } = await empresa();
    const lista = async () => (await chamar(cookie, "GET", "/producao/fichas-tecnicas")).json().data;
    // Gravada antes de o produto ter o mínimo: 1 kg de farinha para 10.
    const antiga = (await chamar(cookie, "POST", "/producao/fichas-tecnicas", ficha())).json().data;
    expect((await lista()).rendimentos).toEqual({});
    await pool.query(`INSERT INTO produtos_regra_pedido (empresa_id, produto_id, unidade, minimo) VALUES ($1,'p-pizza','un',5)`, [conta.empresaId]);
    expect((await lista()).rendimentos).toEqual({ "p-pizza": { quantidade: 5, unidade: "un" } });
    // A ficha nova fora do mínimo é recusada; com ele, grava.
    const recusada = await chamar(cookie, "POST", "/producao/fichas-tecnicas", ficha());
    expect([recusada.statusCode, recusada.json().title]).toEqual([400, "O rendimento da ficha é o pedido mínimo do Como se pede (5 un)."]);
    expect((await chamar(cookie, "POST", "/producao/fichas-tecnicas", ficha({ nome: "Nova", rende: 5 }))).statusCode).toBe(201);
    // A antiga: sem mexer no rendimento, salva; mudando para outro que não o mínimo, não; para o mínimo, sim.
    const editar = (extra: Record<string, unknown>) => chamar(cookie, "PUT", `/producao/fichas-tecnicas/${antiga.id}`, { ...antiga, ...extra });
    const igual = await editar({ nome: "Outro nome" });
    expect([igual.statusCode, igual.json().data.rende, igual.json().data.estrutura[0].quantidade]).toEqual([200, 10, 1]);
    expect((await editar({ rende: 8, versao: 2 })).statusCode).toBe(400);
    // A cópia é ficha nova: nasce ajustada (metade); a original fica como está.
    const copia = (await chamar(cookie, "POST", `/producao/fichas-tecnicas/${antiga.id}/duplicar`)).json().data;
    expect([copia.rende, copia.estrutura.map((x: { quantidade: number }) => x.quantidade), copia.pesoFinalKg]).toEqual([5, [0.5, 0.3], 0.75]);
    expect((await chamar(cookie, "GET", `/producao/fichas-tecnicas/${antiga.id}`)).json().data.rende).toBe(10);
    expect((await editar({ ...FT.ajustarRendimento(antiga, 5).ficha, versao: 2 })).json().data.rende).toBe(5);
  });

  it("P-99, pergunta 1: o montado com a base feita na hora rende o mínimo da base de agora", async () => {
    const { cookie, conta } = await empresa();
    await pool.query(
      `INSERT INTO produtos_regra_pedido (empresa_id, produto_id, unidade, minimo, base_do_estoque, base_produto_id) VALUES ($1,'p-massa','un',12,null,null), ($1,'p-pao','un',5,false,'p-massa')`,
      [conta.empresaId]
    );
    const r = (await chamar(cookie, "GET", "/producao/fichas-tecnicas")).json().data.rendimentos;
    expect(r["p-pao"]).toEqual({ quantidade: 12, unidade: "un" });
  });

  it("componentes: cria, renomeia, não repete nome e o Ingrediente não se inativa", async () => {
    const { cookie } = await empresa();
    const c = await chamar(cookie, "POST", "/producao/componentes", { nome: "Calda", ativo: true });
    expect(c.statusCode).toBe(201);
    const calda = c.json().data.find((x: { nome: string }) => x.nome === "Calda");
    expect(calda.ordem).toBe(5);
    expect((await chamar(cookie, "POST", "/producao/componentes", { nome: "calda", ativo: true })).statusCode).toBe(400);
    expect((await chamar(cookie, "PUT", `/producao/componentes/${calda.id}`, { nome: "Calda quente", ativo: false })).json().data.find((x: { id: string }) => x.id === calda.id)).toMatchObject({ nome: "Calda quente", ativo: false });
    expect((await chamar(cookie, "PUT", "/producao/componentes/comp-ingrediente", { nome: "Ingrediente", ativo: false })).statusCode).toBe(400);
  });

  it("sem login não entra; sem acesso, 403; outra empresa não vê nem mexe", async () => {
    const { cookie, conta } = await empresa();
    const f = (await chamar(cookie, "POST", "/producao/fichas-tecnicas", ficha())).json().data;
    expect((await app.inject({ method: "GET", url: "/api/producao/fichas-tecnicas" })).statusCode).toBe(401);
    // Conta com cargo que não tem nada de produtos nem de produção (a conta sem cargo nenhum recebe o acesso de antes).
    const cargo = (await chamar(cookie, "POST", "/cargos-acesso", { nome: "Só lançamentos", permissoes: ["lancamentos_visualizar"] })).json().data;
    const semNada = await criarConta("usuario", conta.empresaNome);
    await chamar(cookie, "PATCH", `/usuarios/${semNada.usuarioId}`, { cargos: [cargo.id] });
    const { cookie: c2 } = await entrar(app, semNada.email, semNada.senha);
    expect((await chamar(c2, "GET", "/producao/fichas-tecnicas")).statusCode).toBe(403);
    const outra = await empresa();
    expect((await chamar(outra.cookie, "GET", "/producao/fichas-tecnicas")).json().data.fichas).toEqual([]);
    expect((await chamar(outra.cookie, "GET", `/producao/fichas-tecnicas/${f.id}`)).statusCode).toBe(404);
    expect((await chamar(outra.cookie, "PUT", `/producao/fichas-tecnicas/${f.id}`, { ...f, versao: 1 })).statusCode).toBe(404);
    expect((await chamar(outra.cookie, "DELETE", `/producao/fichas-tecnicas/${f.id}`)).statusCode).toBe(404);
  });
});

describe("fichas técnicas: as contas (C3)", () => {
  it("mão de obra pelo nível da etapa (Bloco E3): o MAIOR salário vigente entre os cargos com esse nível", async () => {
    // Dois intermediários (R$ 2.200 e R$ 2.640) e um avançado (R$ 6.600); 220 h por mês, sem encargos: R$ 0,20 e R$ 0,50 o minuto.
    const cargos = [
      { id: "cg-a", nome: "Pizzaiolo", nivel: "intermediario" },
      { id: "cg-b", nome: "Cozinheiro", nivel: "intermediario" },
      { id: "cg-c", nome: "Chef", nivel: "avancado" }
    ];
    const salarios = [{ start: "2026-01-01", note: "", values: [{ key: "local:0", nome: "Pizzaiolo", valor: 2200 }, { key: "local:1", nome: "Cozinheiro", valor: 2640 }, { key: "local:2", nome: "Chef", valor: 6600 }] }];
    const { cookie } = await empresa({ "cicluz-cargos-v1": cargos, "cicluz-cargos-referencia-v1": {}, "cicluz-salarios-vigencias-v1": salarios });
    expect((await chamar(cookie, "PUT", "/producao/parametros-custo", { horasMes: 220, encargosPct: 0, precoKwh: 1, precoGasKg: 8, versao: 0 })).statusCode).toBeLessThan(300);
    const contas = async (nivel: string) => {
      const f = (await chamar(cookie, "POST", "/producao/fichas-tecnicas", ficha({ etapas: ficha().etapas.map((e) => ({ ...e, subetapas: e.subetapas.map((s) => ({ ...s, nivel: nivel as FT.NivelEtapa })) })) }))).json().data;
      return (await chamar(cookie, "GET", `/producao/fichas-tecnicas/${f.id}/contas`)).json().data.custo;
    };
    const inter = await contas("intermediario");
    const avanc = await contas("avancado");
    expect(inter.faltas.some((x: string) => x.startsWith("salário"))).toBe(false);
    const minutos = Math.round(inter.maoDeObra / 0.2);
    expect(minutos).toBeGreaterThan(0);
    // Com o maior salário do intermediário (R$ 2.640 = R$ 0,20/min) e o do avançado (R$ 0,50/min); com o menor seria R$ 0,1667/min.
    expect([inter.maoDeObra, avanc.maoDeObra]).toEqual([Math.round(minutos * 0.2 * 100) / 100, Math.round(minutos * 0.5 * 100) / 100]);
    expect((await contas("especialista")).faltas).toContain("salário de um cargo com o nível especialista ou horas por mês");
  });  it("custo dos ingredientes, energia, valor de venda no passo da loja, por quilo e nutrição; o que falta fica dito", async () => {
    const { cookie, conta } = await empresa();
    // Farinha a R$ 100 o saco de 25 kg (R$ 4/kg), água sem custo; a massa vende com margem de 60% e a loja arredonda de 5 em 5 centavos.
    await pool.query(`UPDATE produtos SET custo = 100, dados = '{"unidade":"KG","qtdEmbalagem":25}' WHERE empresa_id = $1 AND id = 'p-farinha'`, [conta.empresaId]);
    await pool.query(`UPDATE produtos SET margem = 0.6 WHERE empresa_id = $1 AND id = 'p-pizza'`, [conta.empresaId]);
    await pool.query(`UPDATE patrimonio_bens SET dados = '{"energia":"gas","consumoHora":3,"ciclos":[{"tipo":"discreto","unidade":"KG","maximo":25}]}' WHERE empresa_id = $1 AND id = 'b-masseira'`, [conta.empresaId]);
    expect((await chamar(cookie, "PUT", "/produtos/parametros", { arredondamentoPreco: 5 })).statusCode).toBe(200);
    expect((await chamar(cookie, "PUT", "/producao/parametros-custo", { horasMes: 220, encargosPct: 80, precoKwh: 1, precoGasKg: 8, versao: 0 })).statusCode).toBeLessThan(300);
    expect((await chamar(cookie, "POST", "/producao/ingredientes", { nome: "Farinha de trigo", tacoCodigo: 35, ativo: true, produtoIds: ["p-farinha"], produtoPrincipalId: null })).statusCode).toBe(201);
    const f = (await chamar(cookie, "POST", "/producao/fichas-tecnicas", ficha({ porcaoG: 50 }))).json().data;
    const r = await chamar(cookie, "GET", `/producao/fichas-tecnicas/${f.id}/contas`);
    expect(r.statusCode).toBe(200);
    const c = r.json().data;
    // 1 kg de farinha a R$ 4 = R$ 4; a masseira a gás 12 min × 3 kg/h × R$ 8 = R$ 4,80; sem cargo do nível com salário, a mão de obra é falta.
    expect([c.quantidade, c.custo.ingredientes, c.custo.energia, c.custo.maoDeObra]).toEqual([10, 4, 4.8, 0]);
    expect(c.custo.faltas).toEqual(expect.arrayContaining(["custo ou conversão de Água", "salário de um cargo com o nível profissional intermediário ou horas por mês"]));
    // R$ 8,80 ÷ 10 = R$ 0,88 por unidade; × 1,6 = 1,408 → R$ 1,45 (passo de 5 centavos). Gramatura: 1,5 kg ÷ 10 = 150 g.
    expect([c.custo.unitario, c.valorVenda, c.gramasUnidade, c.custoQuilo, c.valorVendaQuilo]).toEqual([0.88, 1.45, 150, 5.87, 9.67]);
    expect(c.tempos.porAcompanhamento.com).toBeGreaterThan(0);
    expect(c.nutricao.por100g && typeof c.nutricao.por100g.kcal).toBe("number");
    expect(c.nutricao.porPorcao && c.nutricao.porcaoG).toBe(50);
    // O dobro: o custo dos ingredientes dobra (a capacidade de 25 kg ainda cabe 2 kg: 1 ciclo).
    expect((await chamar(cookie, "GET", `/producao/fichas-tecnicas/${f.id}/contas?quantidade=20`)).json().data.custo.ingredientes).toBe(8);
    // Outra empresa não vê.
    const outra = await empresa();
    expect((await chamar(outra.cookie, "GET", `/producao/fichas-tecnicas/${f.id}/contas`)).statusCode).toBe(404);
  });
});