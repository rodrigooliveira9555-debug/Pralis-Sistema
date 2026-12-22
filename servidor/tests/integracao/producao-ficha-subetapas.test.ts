import { readFileSync } from "node:fs";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Demanda de 21/12/2026, entrega 4 (0091; Zé aprovou o plano e o SQL em 21/12, P-99): as sub-etapas da etapa, gravadas e lidas pela API,
// as contas por sub-etapa e a conversão das fichas salvas no formato de antes (bens com tempo, tempo da etapa, 5S e ingredientes da
// etapa). Substitui os testes do tempo por equipamento (0086/0089) e do 5S (0085), que montavam a etapa no formato de antes. Dados fictícios.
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

type Metodo = "GET" | "POST" | "PUT";
const chamar = (
  cookie: string,
  method: Metodo,
  url: string,
  payload?: unknown,
) =>
  app.inject({
    method,
    url: "/api" + url,
    headers: comSessao(cookie),
    ...(payload === undefined ? {} : { payload: payload as object }),
  });

async function empresa() {
  const conta = await criarConta("administrador");
  const { cookie } = await entrar(app, conta.email, conta.senha);
  for (const [id, nome, papel] of [
    ["p-pao", "Pão", "final"],
    ["far", "Farinha", null],
    ["saco", "Saco plástico", null],
  ] as const)
    await pool.query(
      `INSERT INTO produtos (empresa_id, id, codigo_interno, nome, descricao, tipo, status, origem, papel_producao, situacao_ficha, dados)
       VALUES ($1,$2,$2,$3,$3,$4,'ativo',$5,$6,$7,'{"unidade":"KG"}')`,
      [
        conta.empresaId,
        id,
        nome,
        papel ? "transformacao" : "revenda",
        papel ? "fabricado" : "comprado",
        papel,
        papel ? "pendente" : null,
      ],
    );
  for (const [id, cat] of [
    ["forno", "equipamento"],
    ["assadeira", "utensilio"],
  ] as const) {
    await pool.query(
      `INSERT INTO patrimonio_bens (empresa_id, id, nome, categoria) VALUES ($1,$2,$2,$3)`,
      [conta.empresaId, id, cat],
    );
    if (cat === "equipamento")
      await pool.query(
        `INSERT INTO patrimonio_bem_processos (empresa_id, bem_id, tipo_processo_id) VALUES ($1,$2,'proc-assar')`,
        [conta.empresaId, id],
      );
  }
  return { cookie, conta };
}
const ESTRUTURA = [
  {
    id: "x1",
    componenteId: "comp-ingrediente",
    produtoId: "far",
    quantidade: 1,
    unidade: "KG",
  },
];
const item = (extra: Record<string, unknown>) => ({
  bemId: null,
  produtoId: null,
  estruturaId: null,
  quantidade: null,
  unidade: null,
  principal: false,
  ...extra,
});
const sub = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  tipo: "patrimonio",
  nivel: null,
  tarefas: [],
  tempoMin: 0,
  tempoModo: "fixo",
  acompanhamento: "com",
  minutosPresos: null,
  juntoAnterior: false,
  observacao: null,
  itens: [],
  ...extra,
});
const etapa = (subetapas: unknown[], extra: Record<string, unknown> = {}) => ({
  id: "e1",
  automatica: null,
  processoId: "proc-assar",
  processoAntigo: null,
  alvoComponenteId: null,
  localId: null,
  instrucao: "",
  faixaDe: null,
  faixaAte: null,
  gargalo: false,
  capacidadeMin: null,
  capacidadeMax: 10,
  capacidadeUnidade: "UN",
  cargoKey: null,
  cargoNome: null,
  cargosAlternativos: [],
  subetapas,
  ...extra,
});
const ficha = (etapas: unknown[]) => ({
  produtoId: "p-pao",
  nome: "Do zero",
  padrao: true,
  ativa: true,
  rende: 10,
  producaoDe: null,
  producaoAte: null,
  pesoFinalKg: null,
  pesoUnitarioG: null,
  porcaoG: null,
  estrutura: ESTRUTURA,
  etapas,
});

describe("sub-etapas pela API", () => {
  it("grava e lê as sub-etapas na ordem do desenho; as contas usam o tempo, o modo, o junto e o acompanhamento de cada uma", async () => {
    const { cookie } = await empresa();
    const r = await chamar(
      cookie,
      "POST",
      "/producao/fichas-tecnicas",
      ficha([
        etapa([
          sub("s-ing", {
            tipo: "ingredientes",
            itens: [item({ estruturaId: "x1" })],
          }),
          sub("s-forno", {
            tempoMin: 18,
            tempoModo: "por_ciclo",
            acompanhamento: "parcial",
            minutosPresos: 4,
            nivel: "intermediario",
            itens: [
              item({ bemId: "forno", principal: true }),
              item({ bemId: "assadeira" }),
            ],
          }),
          sub("s-modelar", {
            tempoMin: 10 / 60,
            tempoModo: "por_unidade",
            nivel: "ajudante",
            juntoAnterior: true,
          }),
          sub("s-emb", {
            tipo: "embalagem",
            itens: [item({ produtoId: "saco" })],
          }),
          sub("s-org", {
            tempoMin: 5,
            tarefas: ["organizar", "higienizar"],
            observacao: "  bancada e balança  ",
          }),
        ]),
      ]),
    );
    expect(r.statusCode, r.body).toBe(201);
    const e = r
      .json()
      .data.etapas.find(
        (x: { processoId: string }) => x.processoId === "proc-assar",
      );
    // Na ordem do desenho: Patrimônio (na ordem em que vieram), Embalagem, Ingredientes. Os segundos ficam (4 casas).
    expect(
      e.subetapas.map(
        (s: {
          id: string;
          tipo: string;
          tempoMin: number;
          tempoModo: string;
          juntoAnterior: boolean;
          tarefas: string[];
          observacao: string | null;
        }) => [
          s.id,
          s.tipo,
          s.tempoMin,
          s.tempoModo,
          s.juntoAnterior,
          s.tarefas,
          s.observacao,
        ],
      ),
    ).toEqual([
      ["s-forno", "patrimonio", 18, "por_ciclo", false, [], null],
      ["s-modelar", "patrimonio", 0.1667, "por_unidade", true, [], null],
      [
        "s-org",
        "patrimonio",
        5,
        "fixo",
        false,
        ["organizar", "higienizar"],
        "bancada e balança",
      ],
      ["s-emb", "embalagem", 0, "fixo", false, [], null],
      ["s-ing", "ingredientes", 0, "fixo", false, [], null],
    ]);
    expect(
      e.subetapas[0].itens.map((i: { bemId: string; principal: boolean }) => [
        i.bemId,
        i.principal,
      ]),
    ).toEqual([
      ["forno", true],
      ["assadeira", false],
    ]);
    expect(e.subetapas[3].itens[0].produtoId).toBe("saco");
    // 25 unidades = 3 ciclos: forno 54; modelar 25 × 10 s = 4,17 junto com o forno (conta o maior: 54); organizar 5 fixo. Produção 59.
    // A pessoa: 54 × 4/18 = 12 + 4,17 + 5 = 21,17.
    const c = (
      await chamar(
        cookie,
        "GET",
        `/producao/fichas-tecnicas/${r.json().data.id}/contas?quantidade=25`,
      )
    ).json().data;
    expect([
      c.tempos.producaoMin,
      c.tempos.pessoaMin,
      c.tempos.apoioMin,
    ]).toEqual([59, 21.17, 5]);
  });

  it("P-99, pergunta 2: a embalagem e a limpeza entram no custo pela quantidade no modo da sub-etapa; na estrutura, contam só lá", async () => {
    const { cookie, conta } = await empresa();
    // Farinha a R$ 4 o kg; pacote de 100 sacos a R$ 25 (R$ 0,25 o saco); álcool em galão de 5 L a R$ 40.
    const dados = async (id: string, custo: number, d: object) =>
      pool.query(`UPDATE produtos SET custo = $3, dados = $4 WHERE empresa_id = $1 AND id = $2`, [conta.empresaId, id, custo, JSON.stringify(d)]);
    await dados("far", 4, { unidade: "KG" });
    await dados("saco", 25, { unidade: "UN", qtdEmbalagem: 100 });
    await pool.query(
      `INSERT INTO produtos (empresa_id, id, codigo_interno, nome, descricao, tipo, status, origem, custo, dados)
       VALUES ($1,'alcool','alcool','Álcool','Álcool','revenda','ativo','comprado',40,'{"unidade":"UN","quantidadeIndividual":5,"unidadeIndividual":"LT"}')`,
      [conta.empresaId],
    );
    const subs = [
      sub("s-ing", { tipo: "ingredientes", itens: [item({ estruturaId: "x1" })] }),
      sub("s-emb", { tipo: "embalagem", tempoModo: "por_unidade", itens: [item({ produtoId: "saco", quantidade: 1, unidade: "UN" })] }),
      sub("s-lim", { tipo: "limpeza", tempoModo: "por_ciclo", itens: [item({ produtoId: "alcool", quantidade: 10, unidade: "ML" })] }),
    ];
    const f = (await chamar(cookie, "POST", "/producao/fichas-tecnicas", ficha([etapa(subs)]))).json().data;
    const contas = async (id: string) => (await chamar(cookie, "GET", `/producao/fichas-tecnicas/${id}/contas?quantidade=25`)).json().data.custo;
    // 25 unidades = 3 ciclos: 2,5 kg de farinha R$ 10,00; 25 sacos R$ 6,25; 30 ML de álcool R$ 0,24.
    const c = await contas(f.id);
    expect([c.ingredientes, c.materiais, c.total, c.faltas]).toEqual([10, 6.49, 16.49, []]);
    expect(c.itensDeMaterial.map((x: { produtoId: string; valor: number }) => [x.produtoId, x.valor])).toEqual([["saco", 6.25], ["alcool", 0.24]]);
    expect(c.etapas.reduce((s: number, x: { total: number }) => s + x.total, 0)).toBeCloseTo(c.total, 10);
    // O saco também na estrutura, como Embalagem (10 para 10 unidades = 25): conta uma vez só, na estrutura.
    const comLinha = {
      ...ficha([etapa([sub("t-ing", { tipo: "ingredientes", itens: [item({ estruturaId: "y1" }), item({ estruturaId: "y2" })] }), { ...subs[1]!, id: "t-emb" }], { id: "e2" })]),
      nome: "Com o saco na estrutura",
      padrao: false,
      estrutura: [{ ...ESTRUTURA[0]!, id: "y1" }, { id: "y2", componenteId: "comp-embalagem", produtoId: "saco", quantidade: 10, unidade: "UN" }],
    };
    const g = await chamar(cookie, "POST", "/producao/fichas-tecnicas", comLinha);
    expect(g.statusCode, g.body).toBe(201);
    const d = await contas(g.json().data.id);
    expect([d.ingredientes, d.materiais, d.total, d.itensDeMaterial[0].naEstrutura]).toEqual([16.25, 0, 16.25, true]);
    // Item sem quantidade (como as fichas salvas até 22/12): a conta sai parcial e diz o que falta.
    const h = await chamar(cookie, "PUT", `/producao/fichas-tecnicas/${f.id}`, {
      ...f,
      etapas: f.etapas.map((e: { subetapas: { itens: object[]; tipo: string }[] }) => ({ ...e, subetapas: e.subetapas.map((s) => (s.tipo === "embalagem" ? { ...s, itens: [item({ produtoId: "saco" })] } : s)) })),
    });
    expect(h.statusCode, h.body).toBe(200);
    const p = await contas(f.id);
    expect([p.materiais, p.faltas]).toEqual([0.24, ["quantidade de Saco plástico"]]);
  });

  it("o que o servidor recusa, em português", async () => {
    const { cookie } = await empresa();
    const casos: [unknown[], RegExp][] = [
      [
        [
          sub("s", {
            tipo: "patrimonio",
            itens: [item({ produtoId: "saco" })],
          }),
        ],
        /no Patrimônio, escolha equipamentos, utensílios ou mobiliário/,
      ],
      [
        [
          sub("s", {
            tipo: "ingredientes",
            itens: [item({ estruturaId: "nao-existe" })],
          }),
        ],
        /não está na estrutura/,
      ],
      [
        [
          sub("s", {
            acompanhamento: "parcial",
            tempoMin: 10,
            minutosPresos: 20,
          }),
        ],
        /não pode passar do tempo/,
      ],
      [
        [
          sub("s", { itens: [item({ bemId: "forno", principal: true })] }),
          sub("t", { itens: [item({ bemId: "assadeira", principal: true })] }),
        ],
        /um só equipamento principal/,
      ],
    ];
    for (const [subetapas, msg] of casos) {
      const r = await chamar(
        cookie,
        "POST",
        "/producao/fichas-tecnicas",
        ficha([etapa(subetapas)]),
      );
      expect(r.statusCode, JSON.stringify(subetapas)).toBe(400);
      expect(r.json().title).toMatch(msg);
    }
    // O banco confere também: tarefa fora das quatro, e item que é duas coisas ao mesmo tempo.
    const { conta } = await empresa();
    await expect(
      pool.query(
        `INSERT INTO producao_ficha_subetapas (empresa_id, id, etapa_id, ordem, tipo, tarefas) VALUES ($1,'x','nao-existe',0,'patrimonio','{lavar}')`,
        [conta.empresaId],
      ),
    ).rejects.toMatchObject({ code: "23514" });
  });
});

describe("RN10: o tempo da ficha padrão do produto, para o horário limite do Como se pede", () => {
  it("devolve o tempo de produção de cada quantidade; sem ficha, null; quantidade inválida, 400", async () => {
    const { cookie } = await empresa();
    const r = await chamar(
      cookie,
      "POST",
      "/producao/fichas-tecnicas",
      ficha([etapa([sub("s-forno", { tempoMin: 18, tempoModo: "por_ciclo", itens: [item({ bemId: "forno", principal: true })] })])]),
    );
    expect(r.statusCode, r.body).toBe(201);
    // 10 unidades = 1 ciclo de 18 min; 25 = 3 ciclos (54 min), a mesma conta das contas da ficha.
    const t = await chamar(cookie, "GET", "/producao/fichas-tecnicas/produto/p-pao/tempos?quantidades=25,10,25");
    expect(t.statusCode, t.body).toBe(200);
    expect(t.json().data).toEqual({
      fichaId: r.json().data.id,
      fichaNome: "Do zero",
      tempos: [
        { quantidade: 25, producaoMin: 54 },
        { quantidade: 10, producaoMin: 18 },
      ],
    });
    const sem = (await chamar(cookie, "GET", "/producao/fichas-tecnicas/produto/far/tempos?quantidades=5")).json().data;
    expect(sem).toEqual({ fichaId: null, fichaNome: null, tempos: [{ quantidade: 5, producaoMin: null }] });
    expect((await chamar(cookie, "GET", "/producao/fichas-tecnicas/produto/p-pao/tempos?quantidades=0")).statusCode).toBe(400);
    expect((await chamar(cookie, "GET", "/producao/fichas-tecnicas/produto/p-pao/tempos?quantidades=abc")).statusCode).toBe(400);
  });
});

describe("0091: as fichas salvas no formato de antes viram sub-etapas", () => {
  const sql = readFileSync(
    new URL("../../db/migrations/0091_subetapas.sql", import.meta.url),
    "utf8",
  )
    .split("--> statement-breakpoint")
    .map((s) => s.replace(/^\s*--.*$/gm, "").trim())
    .filter((s) => s.startsWith("INSERT INTO"));

  it("bens com tempo, a etapa sem bem com tempo, o 5S nos sensos e os ingredientes; o tempo da pessoa fica igual e o da produção cresce só o 5S", async () => {
    const { cookie, conta } = await empresa();
    // Uma ficha gravada pela API, sem sub-etapas; as linhas de antes vão direto no banco, como estavam antes da 0091.
    const f = (
      await chamar(
        cookie,
        "POST",
        "/producao/fichas-tecnicas",
        ficha([
          etapa([]),
          etapa([], {
            id: "e2",
            processoId: "proc-assar",
            capacidadeMax: null,
            capacidadeUnidade: null,
          }),
        ]),
      )
    ).json().data;
    // A pré-pesagem automática (a farinha é insumo) vem na frente: as linhas de antes vão nas duas etapas feitas à mão.
    const [e1, e2] = f.etapas
      .filter((x: { automatica: string | null }) => !x.automatica)
      .map((x: { id: string }) => x.id) as [string, string];
    const q = (texto: string, valores: unknown[] = []) =>
      pool.query(texto, [conta.empresaId, ...valores]);
    await q(
      `UPDATE producao_ficha_etapas SET nivel_minimo = 'intermediario' WHERE empresa_id = $1 AND id = $2`,
      [e1],
    );
    await q(
      `UPDATE producao_ficha_etapas SET tempo_min = 12, tempo_modo = 'fixo', acompanhamento = 'com' WHERE empresa_id = $1 AND id = $2`,
      [e2],
    );
    await q(
      `INSERT INTO producao_ficha_etapa_bens (empresa_id, etapa_id, bem_id, papel, principal, ordem, tempo_min, tempo_modo, acompanhamento, minutos_presos) VALUES ($1,$2,'forno','equipamento',true,0,18,'por_ciclo','parcial',4)`,
      [e1],
    );
    await q(
      `INSERT INTO producao_ficha_etapa_bens (empresa_id, etapa_id, bem_id, papel, principal, ordem) VALUES ($1,$2,'assadeira','utensilio',false,1)`,
      [e1],
    );
    await q(
      `INSERT INTO producao_ficha_etapa_bens (empresa_id, etapa_id, bem_id, papel, principal, ordem) VALUES ($1,$2,'forno','equipamento',false,0)`,
      [e2],
    );
    await q(
      `INSERT INTO producao_ficha_etapa_itens (empresa_id, etapa_id, estrutura_id) VALUES ($1,$2,$3)`,
      [e1, f.estrutura[0].id],
    );
    const apoio = [
      ["a-org", 0, "organizacao", null, "ambiente", 5, "fixo"],
      ["a-pad", 1, "padronizacao", "conferir o padrão", "utensilio", 3, "fixo"],
      ["a-hig", 2, "higiene", null, "ingrediente", 2, "por_ciclo"],
    ];
    for (const [id, ordem, senso, tipo, escopo, tempo, modo] of apoio)
      await q(
        `INSERT INTO producao_ficha_etapa_apoio (empresa_id, id, etapa_id, ordem, senso, tipo, escopo, tempo_min, tempo_modo) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          id + conta.empresaId.slice(0, 8),
          e1,
          ordem,
          senso,
          tipo,
          escopo,
          tempo,
          modo,
        ],
      );
    for (const s of sql) await pool.query(s);
    const depois = (
      await chamar(cookie, "GET", `/producao/fichas-tecnicas/${f.id}`)
    ).json().data;
    const resumo = (e: {
      subetapas: {
        tipo: string;
        tarefas: string[];
        tempoMin: number;
        tempoModo: string;
        acompanhamento: string;
        minutosPresos: number | null;
        nivel: string | null;
        observacao: string | null;
        itens: {
          bemId: string | null;
          estruturaId: string | null;
          principal: boolean;
        }[];
      }[];
    }) =>
      e.subetapas.map((s) => [
        s.tipo,
        s.tarefas.join("+"),
        s.tempoMin,
        s.tempoModo,
        s.acompanhamento,
        s.minutosPresos,
        s.nivel,
        s.observacao,
        s.itens
          .map((i) => (i.bemId ?? i.estruturaId) + (i.principal ? "*" : ""))
          .join(","),
      ]);
    const d1 = depois.etapas.find((x: { id: string }) => x.id === e1);
    const d2 = depois.etapas.find((x: { id: string }) => x.id === e2);
    expect(resumo(d1)).toEqual([
      // O bem com tempo (o assadeira sem tempo entra nele) e o 5S de organização e o de padronização (sem tarefa, na observação, com os utensílios da etapa).
      [
        "patrimonio",
        "",
        18,
        "por_ciclo",
        "parcial",
        4,
        "intermediario",
        null,
        "forno*,assadeira",
      ],
      [
        "patrimonio",
        "organizar",
        5,
        "fixo",
        "com",
        null,
        "intermediario",
        null,
        "",
      ],
      [
        "patrimonio",
        "",
        3,
        "fixo",
        "com",
        null,
        "intermediario",
        "Senso do 5S de antes: Padronização (conferir o padrão)",
        "assadeira",
      ],
      // O 5S dos ingredientes e os ingredientes da etapa.
      [
        "ingredientes",
        "higienizar",
        2,
        "por_ciclo",
        "com",
        null,
        "intermediario",
        null,
        "",
      ],
      [
        "ingredientes",
        "",
        0,
        "fixo",
        "com",
        null,
        null,
        null,
        f.estrutura[0].id,
      ],
    ]);
    // A etapa sem bem com tempo: o tempo dela, com o bem dela.
    expect(resumo(d2)).toEqual([
      ["patrimonio", "", 12, "fixo", "com", null, null, null, "forno"],
    ]);
    // 25 unidades = 3 ciclos na etapa 1. Antes da 0091: produção 54 + 12 = 66; pessoa 12 (presa no forno) + 5S (5 + 3 + 2 × 3 = 14) + 12 = 38.
    // Depois: a pessoa fica igual (38) e a produção cresce só os 14 do 5S (80), como aprovado no plano.
    const c = (
      await chamar(
        cookie,
        "GET",
        `/producao/fichas-tecnicas/${f.id}/contas?quantidade=25`,
      )
    ).json().data;
    expect([c.tempos.producaoMin, c.tempos.pessoaMin]).toEqual([80, 38]);
    // Rodar de novo não duplica nada (a chave das sub-etapas segura).
    await expect(pool.query(sql[0]!)).rejects.toMatchObject({ code: "23505" });
  });
});
