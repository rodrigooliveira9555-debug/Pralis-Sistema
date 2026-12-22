import { randomBytes } from "node:crypto";
import { type Admissao as A, type ColaboradoresResposta, type ExamesCargo as X } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Exames por cargo e vencimento do exame (DP bloco 06, migration 0040): o cargo guarda a periodicidade do periódico e a sugestão de
// complementares; o exame APTO (não demissional) vence pela data do ASO ou pela data + periodicidade do cargo da pessoa; mudar a
// periodicidade recalcula quem está no cargo; versão, cargo inexistente, só quem edita pessoas, só a própria empresa, auditoria e a
// antecedência do aviso vinda dos Parâmetros do DP. Dados fictícios.
process.env["DADOS_PESSOAIS_CHAVE"] = randomBytes(32).toString("base64");

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: string;
let leitor: string;
let outraEmpresa: string;

function cpfDe(base: string) {
  const d = base.split("").map(Number);
  const dv = (n: number) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += d[i]! * (n + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  d.push(dv(9));
  d.push(dv(10));
  return d.join("");
}

const arvore = {
  tree: [
    {
      id: "a1",
      name: "Operação",
      children: [
        {
          id: "s1",
          name: "Padaria",
          postos: [
            { id: "pt-padeiro", cargoId: "ref:0", horarioId: "", contratacao: "clt", pagamento: "mensalista", vagas: 3 },
            { id: "pt-caixa", cargoId: "ref:1", horarioId: "", contratacao: "clt", pagamento: "mensalista", vagas: 1 }
          ],
          children: []
        }
      ]
    }
  ],
  history: []
};

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  admin = (await entrar(app, a.email, a.senha)).cookie;
  const importacao = await app.inject({
    method: "POST",
    url: "/api/documentos/importacao",
    headers: comSessao(admin),
    // Os cargos de referência entram na tabela cargos pela projeção (a chave do cargo é a mesma do posto).
    payload: {
      itens: [
        { chave: "cicluz-location-tree-v1", valor: JSON.stringify(arvore) },
        { chave: "cicluz-cargos-referencia-v1", valor: "{}" }
      ]
    }
  });
  expect(importacao.statusCode).toBe(201);
  const l = await criarConta("usuario", a.empresaNome);
  await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [l.usuarioId]);
  const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, 'Leitor DP') RETURNING id`, [a.empresaId]);
  await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, 'pessoas_visualizar')`, [rows[0]!.id]);
  await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [l.usuarioId, rows[0]!.id]);
  leitor = (await entrar(app, l.email, l.senha)).cookie;
  const o = await criarConta("administrador");
  outraEmpresa = (await entrar(app, o.email, o.senha)).cookie;
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

type Resposta = ColaboradoresResposta & A.ExamesResposta & X.ExamesCargoResposta & X.ExamesDaVagaResposta & { id?: string };
const pedir = async (cookie: string, method: "GET" | "POST" | "PUT" | "DELETE", url: string, payload?: unknown) => {
  const r = await app.inject({ method, url, headers: comSessao(cookie), ...(payload ? { payload } : {}) });
  return { status: r.statusCode, corpo: r.json<{ data: Resposta; code?: string }>() };
};
const codigo = (r: { status: number; corpo: { code?: string } }) => [r.status, r.corpo.code];
const cargo = (chave: string, corpo: unknown, cookie = admin) => pedir(cookie, "PUT", `/api/dp/exames-cargo/${encodeURIComponent(chave)}`, corpo);
const config = (extra: Partial<X.Gravacao> = {}): X.Gravacao => ({
  periodicidadeMeses: 12,
  complementares: ["Audiometria", "Hemograma"],
  observacao: "PCMSO fictício",
  versao: null,
  ...extra
});

async function ativo(nome: string, base: string, postoId: string | null) {
  const r = await pedir(admin, "POST", "/api/dp/colaboradores", {
    nome,
    cpf: cpfDe(base),
    whatsapp: "(32) 99999-0001",
    email: "",
    nascimento: "1990-04-10",
    turno: "Manhã",
    postoId
  });
  expect(r.status).toBe(201);
  const id = r.corpo.data.id!;
  await pool.query(`UPDATE colaboradores SET situacao = 'ativo', ativado_em = now() WHERE id = $1`, [id]);
  return { id, cpf: cpfDe(base) };
}

const aso = (proximoPeriodico: string): A.Aso => ({
  origem: "Físico",
  arquivo: null,
  emitidoEm: "2026-01-10",
  recebidoEm: "2026-01-10",
  medico: "Médico Fictício",
  crm: "00000",
  aptidao: "apto",
  proximoPeriodico,
  lancadoEm: "2026-01-10T12:00:00.000Z",
  lancadoPor: "DP Fictício",
  conferidoEm: null,
  conferidoPor: ""
});
const dados = (cpf: string, comAso: A.Aso | null = null): A.DadosExame => ({
  empresa: { nome: "Empresa Fictícia LTDA", cnpj: "11222333000181", autorizador: "Pessoa Fictícia", telefoneAutorizador: "32988887777" },
  pessoa: { nascimento: "1990-04-10", cpf, rg: "MG-00.000.000", setor: "Padaria", cargo: "Padeiro", admissao: "" },
  mudanca: { setor: "", cargo: "", cbo: "" },
  whatsapp: "32999990001",
  complementar: "NÃO",
  complementares: [],
  unidade: "Clínica Fictícia|Centro",
  encaminhador: { nome: "DP Fictício", data: "2026-01-05" },
  preparadoEm: null,
  aso: comAso
});
async function periodicoApto(p: { id: string; cpf: string }, comAso: A.Aso | null = null) {
  const r = await pedir(admin, "POST", "/api/dp/exames", {
    colaboradorId: p.id,
    tipo: "periodico",
    agenda: "realizado",
    data: "2026-01-10",
    hora: "08:30",
    resultado: "apto",
    dados: dados(p.cpf, comAso),
    versao: null
  });
  expect(r.status).toBe(201);
  return r.corpo.data.exames.find((e) => e.id === r.corpo.data.id)!;
}
const venceDe = async (exameId: string) =>
  (await pool.query<{ vence_em: string | null }>(`SELECT vence_em::text FROM colaborador_exames WHERE id = $1`, [exameId])).rows[0]!.vence_em;

// Quem está no posto pt-padeiro (Ana sem data no ASO, Bia com a data), também usadas nos exames da vaga.
const noPadeiro: { id: string; cpf: string }[] = [];

describe("exames por cargo", () => {
  let ana: { id: string; cpf: string };
  let bia: { id: string; cpf: string };
  let caio: { id: string; cpf: string };

  beforeAll(async () => {
    ana = await ativo("Ana Exames Fictícia", "321654987", "pt-padeiro");
    bia = await ativo("Bia Exames Fictícia", "123123123", "pt-padeiro");
    caio = await ativo("Caio Exames Fictício", "456456456", null);
    noPadeiro.push(ana, bia);
  });

  it("lista vazia traz a antecedência padrão dos Parâmetros; só quem edita pessoas lê", async () => {
    const r = await pedir(admin, "GET", "/api/dp/exames-cargo");
    expect(r.status).toBe(200);
    expect(r.corpo.data.cargos).toEqual([]);
    expect(r.corpo.data.avisoDias).toBe(30);
    expect((await pedir(leitor, "GET", "/api/dp/exames-cargo")).status).toBe(403);
    expect((await cargo("ref:0", config(), leitor)).status).toBe(403);
  });

  it("sem periodicidade no cargo, o exame só vence pela data do ASO", async () => {
    const semNada = await periodicoApto(ana);
    expect(semNada.venceEm).toBeNull();
    const comAso = await periodicoApto(bia, aso("2026-07-10"));
    expect(comAso.venceEm).toBe("2026-07-10");
  });

  it("grava o cargo com versão; recusa versão antiga, cargo inexistente e periodicidade fora de 1–60", async () => {
    const criado = await cargo("ref:0", config());
    expect(criado.status).toBe(200);
    const linha = criado.corpo.data.cargos.find((c) => c.cargoChave === "ref:0")!;
    expect(linha).toMatchObject({ periodicidadeMeses: 12, complementares: ["Audiometria", "Hemograma"], observacao: "PCMSO fictício", versao: 1 });
    expect(codigo(await cargo("ref:0", config()))).toEqual([409, "EXAMES_CARGO_VERSAO"]);
    expect(codigo(await cargo("ref:9999", config()))).toEqual([404, "EXAMES_CARGO_NAO_ENCONTRADO"]);
    expect((await cargo("ref:1", config({ periodicidadeMeses: 61 }))).status).toBe(400);
    expect((await cargo("ref:1", config({ complementares: ["Audiometria", "audiometria"] }))).status).toBe(400);
  });

  it("gravar a periodicidade recalcula quem está no cargo; a data do ASO continua valendo", async () => {
    const [exAna] = (await pedir(admin, "GET", "/api/dp/exames")).corpo.data.exames.filter((e) => e.colaboradorId === ana.id);
    expect(await venceDe(exAna!.id)).toBe("2027-01-10");
    const [exBia] = (await pedir(admin, "GET", "/api/dp/exames")).corpo.data.exames.filter((e) => e.colaboradorId === bia.id);
    expect(await venceDe(exBia!.id)).toBe("2026-07-10");
    const versaoAntes = exAna!.versao;
    const seis = await cargo("ref:0", config({ periodicidadeMeses: 6, versao: 1 }));
    expect(seis.status).toBe(200);
    expect(await venceDe(exAna!.id)).toBe("2026-07-10");
    const relido = (await pedir(admin, "GET", "/api/dp/exames")).corpo.data.exames.find((e) => e.id === exAna!.id)!;
    expect(relido.venceEm).toBe("2026-07-10");
    expect(relido.versao).toBe(versaoAntes); // o vencimento não é alteração do exame
    const semPeriodo = await cargo("ref:0", config({ periodicidadeMeses: null, versao: 2 }));
    expect(semPeriodo.status).toBe(200);
    expect(await venceDe(exAna!.id)).toBeNull();
    expect(await venceDe(exBia!.id)).toBe("2026-07-10");
  });

  it("exame novo usa a periodicidade do cargo de hoje; sem posto não vence", async () => {
    await cargo("ref:0", config({ periodicidadeMeses: 24, versao: 3 }));
    const novo = await periodicoApto(ana);
    expect(novo.venceEm).toBe("2028-01-10");
    const semPosto = await periodicoApto(caio);
    expect(semPosto.venceEm).toBeNull();
  });

  it("outra empresa não vê nem grava os cargos desta", async () => {
    expect((await pedir(outraEmpresa, "GET", "/api/dp/exames-cargo")).corpo.data.cargos).toEqual([]);
    expect(codigo(await cargo("ref:0", config(), outraEmpresa))).toEqual([404, "EXAMES_CARGO_NAO_ENCONTRADO"]);
  });

  it("cada gravação fica na auditoria", async () => {
    const { rows } = await pool.query<{ acao: string; depois: { periodicidadeMeses: number | null } }>(
      `SELECT acao, depois FROM auditoria WHERE entidade = 'cargo_exames' AND entidade_id = 'ref:0' ORDER BY id`
    );
    expect(rows.map((r) => [r.acao, r.depois.periodicidadeMeses])).toEqual([
      ["criou", 12],
      ["alterou", 6],
      ["alterou", null],
      ["alterou", 24]
    ]);
  });
});

// Ficha da vaga, entrega B (0071; P-81 D3/D5, Marco 10/12/2026): os exames da vaga substituem os do cargo para quem está no posto;
// gravar e "usar os do cargo" recalculam o vencimento dos APTO do posto; a periodicidade do cargo não mexe em quem está na vaga.
describe("exames da vaga", () => {
  const vaga = (postoId: string, corpo: unknown, cookie = admin) =>
    pedir(cookie, "PUT", `/api/dp/exames-vaga/${encodeURIComponent(postoId)}`, corpo);
  const exames = async (quem: string) =>
    (await pedir(admin, "GET", "/api/dp/exames")).corpo.data.exames.filter((e) => e.colaboradorId === quem && e.resultado === "apto");
  const ana = () => noPadeiro[0]!.id;
  const bia = () => noPadeiro[1]!.id;

  it("sem exame próprio, a vaga mostra os do cargo e quantos APTO estão nela; só quem edita pessoas lê", async () => {
    const r = await pedir(admin, "GET", "/api/dp/exames-vaga/pt-padeiro");
    expect(r.status).toBe(200);
    expect(r.corpo.data).toMatchObject({ postoId: "pt-padeiro", cargoChave: "ref:0", propria: null, deOutroCargo: false, aptos: 3 });
    expect(r.corpo.data.doCargo?.periodicidadeMeses).toBe(24);
    expect((await pedir(leitor, "GET", "/api/dp/exames-vaga/pt-padeiro")).status).toBe(403);
    expect(codigo(await pedir(admin, "GET", "/api/dp/exames-vaga/pt-nao-existe"))).toEqual([404, "EXAMES_VAGA_NAO_ENCONTRADA"]);
    expect(codigo(await pedir(outraEmpresa, "GET", "/api/dp/exames-vaga/pt-padeiro"))).toEqual([404, "EXAMES_VAGA_NAO_ENCONTRADA"]);
  });

  it("gravar os da vaga recalcula o vencimento de quem está nela; a data do ASO continua valendo", async () => {
    const r = await vaga("pt-padeiro", config({ periodicidadeMeses: 6, complementares: ["Audiometria"] }));
    expect(r.status).toBe(200);
    expect(r.corpo.data.propria).toMatchObject({ postoId: "pt-padeiro", periodicidadeMeses: 6, complementares: ["Audiometria"], versao: 1 });
    for (const e of await exames(ana())) expect(await venceDe(e.id)).toBe("2026-07-10");
    const [exBia] = await exames(bia());
    expect(await venceDe(exBia!.id)).toBe("2026-07-10");
    expect(codigo(await vaga("pt-padeiro", config({ periodicidadeMeses: 3 })))).toEqual([409, "EXAMES_VAGA_VERSAO"]);
    expect((await vaga("pt-padeiro", config(), leitor)).status).toBe(403);
  });

  it("a periodicidade do cargo não muda quem está na vaga com exame próprio; exame novo usa o da vaga", async () => {
    expect((await cargo("ref:0", config({ periodicidadeMeses: 12, versao: 4 }))).status).toBe(200);
    for (const e of await exames(ana())) expect(await venceDe(e.id)).toBe("2026-07-10");
    const novo = await periodicoApto(noPadeiro[0]!);
    expect(novo.venceEm).toBe("2026-07-10");
    const lida = await pedir(admin, "GET", "/api/dp/exames-cargo");
    expect(lida.corpo.data.postos.map((p) => [p.postoId, p.periodicidadeMeses])).toEqual([["pt-padeiro", 6]]);
  });

  it("usar os do cargo apaga os da vaga e o vencimento volta a seguir o cargo", async () => {
    expect(codigo(await pedir(admin, "DELETE", "/api/dp/exames-vaga/pt-padeiro?versao=9"))).toEqual([409, "EXAMES_VAGA_VERSAO"]);
    const r = await pedir(admin, "DELETE", "/api/dp/exames-vaga/pt-padeiro?versao=1");
    expect(r.status).toBe(200);
    expect(r.corpo.data.propria).toBeNull();
    for (const e of await exames(ana())) expect(await venceDe(e.id)).toBe("2027-01-10");
    const { rows } = await pool.query<{ acao: string }>(
      `SELECT acao FROM auditoria WHERE entidade = 'posto_exames' AND entidade_id = 'pt-padeiro' ORDER BY id`
    );
    expect(rows.map((x) => x.acao)).toEqual(["criou", "desativou"]);
  });
});

describe("exames de vários cargos de uma vez (DES - Vinculação Rápida)", () => {
  const lote = (cargos: unknown[], cookie = admin) => pedir(cookie, "PUT", "/api/dp/exames-cargo", { cargos });
  const doCargo = async (chave: string) => (await pedir(admin, "GET", "/api/dp/exames-cargo")).corpo.data.cargos.find((c) => c.cargoChave === chave);
  const exames = ["Exame Lote Fictício"];

  it("grava todos numa vez só, mantendo a periodicidade e a observação enviadas", async () => {
    const [a, b] = [await doCargo("ref:0"), await doCargo("ref:2")];
    const r = await lote([
      { cargoChave: "ref:0", ...config({ complementares: exames, versao: a?.versao ?? null }) },
      { cargoChave: "ref:2", ...config({ periodicidadeMeses: null, observacao: "", complementares: exames, versao: b?.versao ?? null }) }
    ]);
    expect(r.status).toBe(200);
    expect(await doCargo("ref:0")).toMatchObject({ complementares: exames, periodicidadeMeses: 12, observacao: "PCMSO fictício", versao: (a?.versao ?? 0) + 1 });
    expect(await doCargo("ref:2")).toMatchObject({ complementares: exames, periodicidadeMeses: null });
  });

  it("um cargo com a versão antiga, ou que não existe, desfaz todos", async () => {
    const [a, b] = [await doCargo("ref:0"), await doCargo("ref:2")];
    const vazio = { cargoChave: "ref:0", ...config({ complementares: [], versao: a!.versao }) };
    expect(codigo(await lote([vazio, { cargoChave: "ref:2", ...config({ versao: 99 }) }]))).toEqual([409, "EXAMES_CARGO_VERSAO"]);
    expect(codigo(await lote([vazio, { cargoChave: "ref:999", ...config() }]))).toEqual([404, "EXAMES_CARGO_NAO_ENCONTRADO"]);
    expect([await doCargo("ref:0"), await doCargo("ref:2")]).toEqual([a, b]);
  });

  it("vazio ou cargo repetido é recusado; quem só vê não grava", async () => {
    const c = { cargoChave: "ref:3", ...config() };
    expect((await lote([])).status).toBe(400);
    expect((await lote([c, c])).status).toBe(400);
    expect((await lote([c], leitor)).status).toBe(403);
    expect(await doCargo("ref:3")).toBeUndefined();
  });
});
