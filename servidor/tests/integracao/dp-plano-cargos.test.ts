import type { PlanoCargos } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// DES - Plano de Cargos (DP item 3.8, migration 0068; opção A): cada degrau é um cargo do cadastro, o salário vem da Atualização
// Salários (só leitura), a faixa só avisa e a progressão só sugere. O plano nunca grava salário. Dados fictícios.

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: { cookie: string; empresaId: string; usuarioId: string };
let soSalarios: string;
let soPessoas: string;
let outra: string;

type Resp = PlanoCargos.PlanoResposta & { id: string };
const BASE = "/api/dp/plano-cargos";

const arvore = {
  tree: [
    {
      id: "a1",
      name: "Loja",
      color: "#2563eb",
      children: [
        {
          id: "s1",
          name: "Padaria",
          postos: [
            { id: "pt-pad1", cargoId: "cg-pad1", contratacao: "clt", pagamento: "mensalista", vagas: 3 },
            { id: "pt-pad2", cargoId: "cg-pad2", contratacao: "clt", pagamento: "mensalista", vagas: 1 }
          ],
          children: []
        }
      ]
    }
  ],
  history: []
};
const cargos = [
  { id: "cg-pad1", nome: "Padeiro I" },
  { id: "cg-pad2", nome: "Padeiro II" },
  { id: "cg-pad3", nome: "Padeiro III" }
];
const salarios = [
  {
    start: "2026-01-01",
    note: "",
    values: [
      { key: "local:0", nome: "Padeiro I", valor: 2100 },
      { key: "local:1", nome: "Padeiro II", valor: 2500.5 }
    ]
  }
];

const pedir = async (cookie: string, method: "GET" | "POST" | "PUT", url: string, payload?: object) => {
  const r = await app.inject({ method, url, headers: comSessao(cookie), ...(payload ? { payload } : {}) });
  return { status: r.statusCode, corpo: r.json<{ data: Resp; code?: string; title?: string }>() };
};

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  admin = { cookie: (await entrar(app, a.email, a.senha)).cookie, empresaId: a.empresaId, usuarioId: a.usuarioId };
  const docs = await pedir(admin.cookie, "POST", "/api/documentos/importacao", {
    itens: [
      { chave: "cicluz-location-tree-v1", valor: JSON.stringify(arvore) },
      { chave: "cicluz-cargos-v1", valor: JSON.stringify(cargos) },
      { chave: "cicluz-cargos-referencia-v1", valor: "{}" }
    ]
  });
  expect(docs.status).toBe(201);
  const sal = await pedir(admin.cookie, "PUT", "/api/documentos", {
    itens: [{ chave: "cicluz-salarios-vigencias-v1", valor: JSON.stringify(salarios), versaoBase: 0 }]
  });
  expect(sal.status).toBe(200);

  const conta = async (permissao: string) => {
    const c = await criarConta("usuario", a.empresaNome);
    await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [c.usuarioId]);
    const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, $2) RETURNING id`, [a.empresaId, `Teste ${c.usuarioId}`]);
    await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, $2)`, [rows[0]!.id, permissao]);
    await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [c.usuarioId, rows[0]!.id]);
    return (await entrar(app, c.email, c.senha)).cookie;
  };
  soSalarios = await conta("cargos_salarios_editar");
  soPessoas = await conta("pessoas_editar");
  const o = await criarConta("administrador");
  outra = (await entrar(app, o.email, o.senha)).cookie;

  const e = admin.empresaId;
  const pessoa = async (id: string, nome: string, postos: [string, string, string | null][]) => {
    await pool.query(`INSERT INTO colaboradores (empresa_id, id, situacao, nome, cpf_cifrado, cpf_hash) VALUES ($1,$2,'ativo',$3,'cifra-ficticia',$2)`, [e, id, nome]);
    for (const [posto, inicio, fim] of postos)
      await pool.query(`INSERT INTO colaborador_postos (empresa_id, colaborador_id, posto_id, inicio, fim, criado_por) VALUES ($1,$2,$3,$4,$5,$6)`, [
        e,
        id,
        posto,
        inicio,
        fim,
        admin.usuarioId
      ]);
  };
  // Ana: Padeiro I desde 2020 (em dois postos seguidos do mesmo cargo). Bia: Padeiro I desde hoje.
  await pessoa("col-ana", "Ana Teste", [
    ["pt-pad1", "2020-01-01", "2020-06-30"],
    ["pt-pad1", "2020-07-01", null]
  ]);
  const { rows: hoje } = await pool.query<{ d: string }>(`SELECT to_char((now() AT TIME ZONE 'America/Sao_Paulo')::date, 'YYYY-MM-DD') AS d`);
  await pessoa("col-bia", "Bia Teste", [["pt-pad1", hoje[0]!.d, null]]);
  await pool.query(`INSERT INTO dp_treinamentos (empresa_id, id, titulo, video_url, criado_por, atualizado_por) VALUES ($1,'t-forno','Forno e fermentação','https://exemplo.com/v',$2,$2)`, [
    e,
    admin.usuarioId
  ]);
  for (const nota of [60, 85])
    await pool.query(
      `INSERT INTO dp_treinamento_registros (empresa_id, colaborador_id, treinamento_id, treinamento_versao, data, acertos, total, nota, respostas, registrado_por)
       VALUES ($1,'col-ana','t-forno',1,'2026-01-10',1,1,$2,'[]'::jsonb,$3)`,
      [e, nota, admin.usuarioId]
    );
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

const degrau = (cargoId: string, extra: object = {}) => ({
  cargoId,
  faixaMinimaCentavos: null,
  faixaMaximaCentavos: null,
  mesesMinimos: null,
  treinamentosExigidos: [],
  notaMinima: null,
  ...extra
});
const padeiro = (extra: object = {}) => ({
  nome: "Padeiro",
  observacao: null,
  ativo: true,
  versao: null,
  degraus: [
    degrau("cg-pad1", { faixaMinimaCentavos: 200000, faixaMaximaCentavos: 230000 }),
    degrau("cg-pad2", { faixaMinimaCentavos: 240000, faixaMaximaCentavos: 250000, mesesMinimos: 12, treinamentosExigidos: ["t-forno"], notaMinima: 70 })
  ],
  ...extra
});
const versaoDosSalarios = async () =>
  (
    await pool.query<{ versao: number }>(`SELECT versao FROM documentos WHERE empresa_id = $1 AND chave = 'cicluz-salarios-vigencias-v1'`, [
      admin.empresaId
    ])
  ).rows[0]!.versao;

describe("plano de cargos", () => {
  let id = "";

  it("é de quem vê salário: sem 'cargos e salários' é 403; nasce vazio, com o salário de cada cargo em centavos", async () => {
    expect((await pedir(soPessoas, "GET", BASE)).status).toBe(403);
    const r = await pedir(soSalarios, "GET", BASE);
    expect(r.status).toBe(200);
    expect(r.corpo.data.carreiras).toEqual([]);
    expect(r.corpo.data.progressao).toEqual([]);
    expect(r.corpo.data.podeTrocarPosto).toBe(false);
    expect(r.corpo.data.cargos).toEqual(
      expect.arrayContaining([
        { id: "cg-pad1", nome: "Padeiro I", salarioCentavos: 210000, salarioDesde: "2026-01-01" },
        { id: "cg-pad2", nome: "Padeiro II", salarioCentavos: 250050, salarioDesde: "2026-01-01" },
        { id: "cg-pad3", nome: "Padeiro III", salarioCentavos: null, salarioDesde: null }
      ])
    );
  });

  it("cria a carreira; a faixa só avisa e a progressão sugere quem cumpre a regra", async () => {
    const salariosAntes = await versaoDosSalarios();
    const r = await pedir(admin.cookie, "POST", BASE, padeiro());
    expect(r.status).toBe(201);
    id = r.corpo.data.id;
    const c = r.corpo.data.carreiras.find((x) => x.id === id)!;
    expect(c.degraus.map((d) => [d.ordem, d.cargoNome, d.salarioCentavos, d.foraDaFaixa, d.pessoas])).toEqual([
      [1, "Padeiro I", 210000, null, 2],
      [2, "Padeiro II", 250050, "acima", 0]
    ]);
    const ana = r.corpo.data.progressao.find((p) => p.colaboradorId === "col-ana")!;
    expect(ana).toMatchObject({ deCargoNome: "Padeiro I", paraCargoNome: "Padeiro II", desde: "2020-01-01", faltam: [], avisoVaga: null });
    const bia = r.corpo.data.progressao.find((p) => p.colaboradorId === "col-bia")!;
    expect(bia.faltam).toEqual([expect.stringMatching(/^Faltam 12 meses no degrau/), "Falta o treinamento “Forno e fermentação”."]);
    expect(r.corpo.data.progressao[0]!.colaboradorId).toBe("col-ana");
    // O plano não grava salário: o documento de salários continua na mesma versão.
    expect(await versaoDosSalarios()).toBe(salariosAntes);
  });

  it("recusa cargo já em outra carreira ativa, nome repetido, regra na entrada e versão velha", async () => {
    const outraCarreira = await pedir(admin.cookie, "POST", BASE, padeiro({ nome: "Forno", degraus: [degrau("cg-pad3"), degrau("cg-pad2")] }));
    expect(outraCarreira.status).toBe(400);
    expect(outraCarreira.corpo.title).toContain("Padeiro II já está na carreira Padeiro");
    const nome = await pedir(admin.cookie, "POST", BASE, padeiro({ nome: " padeiro ", degraus: [degrau("cg-pad3")] }));
    expect(nome.status).toBe(400);
    const entrada = await pedir(admin.cookie, "POST", BASE, padeiro({ nome: "Outra", degraus: [degrau("cg-pad3", { mesesMinimos: 3 })] }));
    expect(entrada.status).toBe(400);
    const velha = await pedir(admin.cookie, "PUT", `${BASE}/${id}`, padeiro({ versao: 7 }));
    expect(velha.status).toBe(409);
  });

  it("desativar guarda o histórico, libera os cargos e fica na auditoria", async () => {
    const r = await pedir(admin.cookie, "PUT", `${BASE}/${id}`, padeiro({ ativo: false, versao: 1 }));
    expect(r.status).toBe(200);
    expect(r.corpo.data.carreiras.find((c) => c.id === id)).toMatchObject({ ativo: false, versao: 2 });
    expect(r.corpo.data.progressao).toEqual([]);
    const nova = await pedir(admin.cookie, "POST", BASE, padeiro({ nome: "Padeiro 2027" }));
    expect(nova.status).toBe(201);
    const { rows } = await pool.query<{ acao: string }>(`SELECT acao FROM auditoria WHERE empresa_id = $1 AND entidade = 'dp_carreiras' ORDER BY em`, [
      admin.empresaId
    ]);
    expect(rows.map((l) => l.acao)).toEqual(["criou", "desativou", "criou"]);
  });

  it("outra empresa não vê o plano desta", async () => {
    const r = await pedir(outra, "GET", BASE);
    expect(r.status).toBe(200);
    expect(r.corpo.data.carreiras).toEqual([]);
  });
});
