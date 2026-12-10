import { randomBytes } from "node:crypto";
import { type Ocorrencias as O } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Ocorrências no servidor (DP bloco 08a, migration 0050; SQL aprovado pelo Marco em 08/12/2026): ler é de quem vê pessoas, gravar de
// quem edita; dados médicos cifrados e só para quem vê saúde (quem não vê não recebe, não manda e não apaga); as regras da tela valem no
// servidor (dias, suspensão até 30, justa causa com fundamento, passagem pelo DP e pelo jurídico antes da formalização); a mesma falta não
// recebe duas medidas; não há apagar, só cancelar; histórico de situação; versão; só a própria empresa; a transferência do aparelho é do
// administrador e não repete o que já existe. Dados fictícios.
process.env["DADOS_PESSOAIS_CHAVE"] = randomBytes(32).toString("base64");

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let empresaId = "";
let admin: string;
let dpSemSaude: string;
let dpComSaude: string;
let leitor: string;
let leitorSaude: string;
let dpFormaliza: string;
let semAcesso: string;
let outraEmpresa: string;
let ana = "";
let adminId = "";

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
  tree: [{ id: "a1", name: "Operação", children: [{ id: "s1", name: "Loja", postos: [{ id: "pt-loja", cargoId: "ref:0", horarioId: "", contratacao: "clt", pagamento: "mensalista", vagas: 3 }], children: [] }] }],
  history: []
};

async function comCargo(empresaNome: string, permissoes: string[]) {
  const c = await criarConta("usuario", empresaNome);
  await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [c.usuarioId]);
  const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, $2) RETURNING id`, [
    empresaId,
    "Cargo " + (permissoes.join(" ") || "vazio")
  ]);
  for (const p of permissoes) await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, $2)`, [rows[0]!.id, p]);
  await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [c.usuarioId, rows[0]!.id]);
  return (await entrar(app, c.email, c.senha)).cookie;
}

type Resposta = O.OcorrenciasResposta & Partial<O.ImportacaoResposta> & { id?: string };
const pedir = async (cookie: string, method: "GET" | "POST" | "PUT" | "DELETE", url: string, payload?: unknown) => {
  const r = await app.inject({ method, url, headers: comSessao(cookie), ...(payload ? { payload } : {}) });
  return { status: r.statusCode, corpo: r.json<{ data: Resposta; code?: string; title?: string }>() };
};
const codigo = (r: { status: number; corpo: { code?: string } }) => [r.status, r.corpo.code];
const BASE = "/api/dp/ocorrencias";
const ocorrencia = (extra: Partial<O.OcorrenciaEnvio> = {}) => ({
  colaboradorId: ana,
  tipo: "falta_injustificada",
  data: "2026-12-01",
  dias: 1,
  situacao: "pendente",
  comunicado: true,
  motivo: null,
  observacao: null,
  versao: null,
  ...extra
});
const medida = (extra: Partial<O.OcorrenciaEnvio> = {}) =>
  ocorrencia({ tipo: "advertencia", dias: null, situacao: "registrado", matrizLinhaId: "lin-1", matrizCategoriaId: "cat-1", matrizSubcategoriaId: "sub-atraso", categoriaNome: "Pontualidade", subcategoriaNome: "Atraso", ...extra });
const MEDICOS = { clinica: "UPA Fictícia", cid: "J11", medico: "Dra. Fictícia", crm: "12345-MG" };
const achar = (r: { corpo: { data: Resposta } }, id: string) => r.corpo.data.ocorrencias.find((o) => o.id === id)!;
const porIds = async (id: string) =>
  (await pool.query<{ por_id: string | null }>(`SELECT por_id FROM ocorrencia_situacoes WHERE ocorrencia_id = $1 ORDER BY ordem`, [id])).rows.map(
    (r) => r.por_id
  );

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  empresaId = a.empresaId;
  adminId = a.usuarioId;
  admin =(await entrar(app, a.email, a.senha)).cookie;
  const importacao = await app.inject({
    method: "POST",
    url: "/api/documentos/importacao",
    headers: comSessao(admin),
    payload: { itens: [{ chave: "cicluz-location-tree-v1", valor: JSON.stringify(arvore) }, { chave: "cicluz-cargos-referencia-v1", valor: "{}" }] }
  });
  expect(importacao.statusCode).toBe(201);
  dpSemSaude = await comCargo(a.empresaNome, ["pessoas_visualizar", "pessoas_editar"]);
  dpComSaude = await comCargo(a.empresaNome, ["pessoas_visualizar", "pessoas_editar", "dp_saude_visualizar"]);
  leitor = await comCargo(a.empresaNome, ["pessoas_visualizar"]);
  leitorSaude = await comCargo(a.empresaNome, ["pessoas_visualizar", "dp_saude_visualizar"]);
  dpFormaliza = await comCargo(a.empresaNome, ["pessoas_visualizar", "pessoas_editar", "dp_ocorrencias_confirmar"]);
  semAcesso = await comCargo(a.empresaNome, []);
  const o = await criarConta("administrador");
  outraEmpresa = (await entrar(app, o.email, o.senha)).cookie;
  const r = await pedir(admin, "POST", "/api/dp/colaboradores", {
    nome: "Ana Ocorrência Fictícia",
    cpf: cpfDe("963852741"),
    whatsapp: "(32) 99999-0002",
    email: "",
    nascimento: "1991-04-10",
    turno: "Manhã",
    postoId: "pt-loja"
  });
  expect(r.status).toBe(201);
  ana = r.corpo.data.id!;
  await pool.query(`UPDATE colaboradores SET situacao = 'ativo' WHERE id = $1`, [ana]);
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

describe("ocorrências: quem lê e quem grava", () => {
  it("sem ver pessoas não lê; quem só vê pessoas lê mas não grava", async () => {
    expect((await pedir(semAcesso, "GET", BASE)).status).toBe(403);
    const lida = await pedir(leitor, "GET", BASE);
    expect(lida.status).toBe(200);
    expect(lida.corpo.data).toMatchObject({ podeEditar: false, podeVerSaude: false });
    expect((await pedir(leitor, "POST", BASE, ocorrencia())).status).toBe(403);
  });

  it("candidato só recebe ocorrência no período de teste (decisão do Marco, 08/12/2026)", async () => {
    const c = await pedir(admin, "POST", "/api/dp/colaboradores", {
      nome: "Caio Candidato Fictício",
      cpf: cpfDe("852963741"),
      whatsapp: "(32) 99999-0004",
      email: "",
      nascimento: "1993-06-12",
      turno: "Manhã",
      postoId: "pt-loja"
    });
    expect(c.status).toBe(201);
    const caio = c.corpo.data.id!;
    const nova = ocorrencia({ colaboradorId: caio, data: "2026-12-05" });
    expect(codigo(await pedir(admin, "POST", BASE, nova))).toEqual([400, "OCORRENCIA_SEM_PERIODO"]);
    await pool.query(
      `INSERT INTO colaborador_periodo_teste (empresa_id, colaborador_id, inicio, fim, criado_por) VALUES ($1, $2, '2026-12-01', '2026-12-30', 'teste')`,
      [empresaId, caio]
    );
    expect((await pedir(admin, "POST", BASE, nova)).status).toBe(201);
    await pool.query(`UPDATE colaborador_periodo_teste SET decisao = 'reprovado', decidido_por = 'teste', decidido_em = now() WHERE colaborador_id = $1`, [caio]);
    expect(codigo(await pedir(admin, "POST", BASE, ocorrencia({ colaboradorId: caio, data: "2026-12-06" })))).toEqual([400, "OCORRENCIA_SEM_PERIODO"]);
  });

  it("não há apagar: a rota DELETE não existe", async () => {
    const r = await pedir(admin, "POST", BASE, ocorrencia({ data: "2026-11-30" }));
    expect(r.status).toBe(201);
    expect((await pedir(admin, "DELETE", `${BASE}/${r.corpo.data.id}`)).status).toBe(404);
  });
});

describe("dados médicos: cifrados e só para quem vê saúde", () => {
  let id = "";
  it("quem vê saúde grava; no banco fica cifrado; a leitura fica na auditoria", async () => {
    const r = await pedir(dpComSaude, "POST", BASE, ocorrencia({ tipo: "falta_justificada", dias: 2, situacao: "justificada", dadosMedicos: MEDICOS }));
    expect(r.status).toBe(201);
    id = r.corpo.data.id!;
    expect(achar(r, id)).toMatchObject({ temDadosMedicos: true, dadosMedicos: MEDICOS, historico: [{ de: null, para: "justificada" }] });
    const { rows } = await pool.query<{ dados_medicos_cifrados: string }>(`SELECT dados_medicos_cifrados FROM ocorrencias WHERE id = $1`, [id]);
    expect(rows[0]!.dados_medicos_cifrados).not.toContain("J11");
    const { rows: lidas } = await pool.query<{ depois: { colaboradores: string[] } }>(
      `SELECT depois FROM auditoria WHERE empresa_id = $1 AND entidade = 'ocorrencias' AND acao = 'visualizou'`,
      [empresaId]
    );
    expect(lidas.length).toBeGreaterThan(0);
    expect(lidas.at(-1)!.depois.colaboradores).toContain(ana);
  });

  it("quem não vê saúde recebe só que há dado médico e não consegue mandar", async () => {
    const lida = await pedir(dpSemSaude, "GET", BASE);
    const o = achar(lida, id);
    expect(o.temDadosMedicos).toBe(true);
    expect("dadosMedicos" in o).toBe(false);
    const comMedico = await pedir(dpSemSaude, "PUT", `${BASE}/${id}`, ocorrencia({ tipo: "falta_justificada", dias: 2, situacao: "justificada", dadosMedicos: null, versao: 1 }));
    expect(codigo(comMedico)).toEqual([403, "DP_SEM_ACESSO_SAUDE"]);
  });

  it("editar sem mandar o dado médico mantém o gravado; mudar para tipo sem dado médico é recusado", async () => {
    const r = await pedir(dpSemSaude, "PUT", `${BASE}/${id}`, ocorrencia({ tipo: "falta_justificada", dias: 3, situacao: "justificada", versao: 1 }));
    expect(r.status).toBe(200);
    const visto = achar(await pedir(dpComSaude, "GET", BASE), id);
    expect(visto).toMatchObject({ dias: 3, dadosMedicos: MEDICOS, versao: 2 });
    const tipo = await pedir(dpSemSaude, "PUT", `${BASE}/${id}`, ocorrencia({ tipo: "falta_injustificada", dias: 3, situacao: "pendente", versao: 2 }));
    expect(codigo(tipo)).toEqual([403, "DP_SEM_ACESSO_SAUDE"]);
  });

  it("quem não vê saúde não troca o colaborador de uma ocorrência com dado médico", async () => {
    const outro = await pedir(admin, "POST", "/api/dp/colaboradores", {
      nome: "Bia Ocorrência Fictícia",
      cpf: cpfDe("741852963"),
      whatsapp: "(32) 99999-0003",
      email: "",
      nascimento: "1992-05-11",
      turno: "Manhã",
      postoId: "pt-loja"
    });
    expect(outro.status).toBe(201);
    await pool.query(`UPDATE colaboradores SET situacao = 'ativo' WHERE id = $1`, [outro.corpo.data.id]);
    const troca = await pedir(
      dpSemSaude,
      "PUT",
      `${BASE}/${id}`,
      ocorrencia({ colaboradorId: outro.corpo.data.id!, tipo: "falta_justificada", dias: 3, situacao: "justificada", versao: 2 })
    );
    expect(codigo(troca)).toEqual([403, "DP_SEM_ACESSO_SAUDE"]);
  });

  it("quem só vê pessoas não recebe o dado médico, mesmo com saúde (como nos exames: editar + saúde)", async () => {
    const lida = await pedir(leitorSaude, "GET", BASE);
    expect(lida.corpo.data).toMatchObject({ podeEditar: false, podeVerSaude: false, podeFormalizar: false });
    const o = achar(lida, id);
    expect(o.temDadosMedicos).toBe(true);
    expect("dadosMedicos" in o).toBe(false);
  });

  it("dado médico em tipo que não tem é recusado (tela e banco)", async () => {
    const r = await pedir(dpComSaude, "POST", BASE, medida({ data: "2026-11-20", dadosMedicos: MEDICOS }));
    expect(codigo(r)).toEqual([400, "OCORRENCIA_INVALIDA"]);
    expect(codigo(await pedir(dpComSaude, "POST", BASE, ocorrencia({ tipo: "ferias", dias: 10, dadosMedicos: MEDICOS })))).toEqual([
      400,
      "OCORRENCIA_INVALIDA"
    ]);
  });

  it("08d (0054): afastamento leva dado médico cifrado; os tipos do grupo E entram com o fluxo simples", async () => {
    const af = await pedir(dpComSaude, "POST", BASE, ocorrencia({ tipo: "afastamento", data: "2026-09-01", dias: 40, situacao: "concluido", dadosMedicos: MEDICOS }));
    expect(af.status).toBe(201);
    expect(achar(af, af.corpo.data.id!)).toMatchObject({ tipo: "afastamento", temDadosMedicos: true, dadosMedicos: MEDICOS });
    for (const [tipo, dias] of [["ferias", 20], ["licenca", 5], ["falta_legal", 1], ["retorno_afastamento", null], ["reconhecimento", null]] as const) {
      const r = await pedir(admin, "POST", BASE, ocorrencia({ tipo, data: "2026-08-10", dias, situacao: "concluido" }));
      expect([tipo, r.status]).toEqual([tipo, 201]);
    }
    expect(codigo(await pedir(admin, "POST", BASE, ocorrencia({ tipo: "ferias", dias: null })))).toEqual([400, "OCORRENCIA_INVALIDA"]);
    expect(codigo(await pedir(admin, "POST", BASE, ocorrencia({ tipo: "reconhecimento", dias: null, situacao: "analise_dp" })))).toEqual([
      400,
      "OCORRENCIA_INVALIDA"
    ]);
    await expect(
      pool.query(
        `INSERT INTO ocorrencias (empresa_id, id, colaborador_id, tipo, data, situacao, comunicado, criado_por, atualizado_por)
         VALUES ($1, 'x-licenca', $2, 'licenca', '2026-08-01', 'pendente', true, 'x', 'x')`,
        [empresaId, ana]
      )
    ).rejects.toThrow(/ocorrencias_dias_obrigatorio_check/);
  });
});

describe("regras da tela valem no servidor", () => {
  it("dias obrigatórios na falta, suspensão até 30, justa causa com fundamento", async () => {
    expect(codigo(await pedir(admin, "POST", BASE, ocorrencia({ dias: null })))).toEqual([400, "OCORRENCIA_INVALIDA"]);
    expect(codigo(await pedir(admin, "POST", BASE, medida({ tipo: "suspensao", dias: 31 })))).toEqual([400, "OCORRENCIA_INVALIDA"]);
    const jc = await pedir(admin, "POST", BASE, medida({ tipo: "justa_causa", motivo: "   " }));
    expect(codigo(jc)).toEqual([400, "OCORRENCIA_INVALIDA"]);
    expect(jc.corpo.title).toContain("fundamentação");
  });

  it("situação fora do fluxo do tipo é recusada", async () => {
    expect(codigo(await pedir(admin, "POST", BASE, ocorrencia({ situacao: "analise_dp" })))).toEqual([400, "OCORRENCIA_INVALIDA"]);
  });

  it("suspensão só se formaliza depois da passagem pelo DP; o histórico guarda cada passo", async () => {
    const direto = await pedir(admin, "POST", BASE, medida({ tipo: "suspensao", dias: 3, situacao: "concluido", data: "2026-11-10" }));
    expect(direto.corpo.title).toContain("análise do DP");
    const r = await pedir(admin, "POST", BASE, medida({ tipo: "suspensao", dias: 3, data: "2026-11-10" }));
    const id = r.corpo.data.id!;
    expect((await pedir(admin, "PUT", `${BASE}/${id}`, medida({ tipo: "suspensao", dias: 3, data: "2026-11-10", situacao: "analise_dp", versao: 1 }))).status).toBe(200);
    const fim = await pedir(admin, "PUT", `${BASE}/${id}`, medida({ tipo: "suspensao", dias: 3, data: "2026-11-10", situacao: "concluido", versao: 2 }));
    expect(fim.status).toBe(200);
    expect(achar(fim, id).historico.map((h) => [h.de, h.para])).toEqual([[null, "registrado"], ["registrado", "analise_dp"], ["analise_dp", "concluido"]]);
  });

  it("cancelada sem ter sido formalizada, quem edita desfaz o cancelamento", async () => {
    const s = (extra: Partial<O.OcorrenciaEnvio>) => medida({ tipo: "suspensao", dias: 2, data: "2026-11-13", ...extra });
    const r = await pedir(dpComSaude, "POST", BASE, s({}));
    expect((await pedir(dpComSaude, "POST", `${BASE}/${r.corpo.data.id}/cancelar`, { versao: 1 })).status).toBe(200);
    expect((await pedir(dpComSaude, "PUT", `${BASE}/${r.corpo.data.id}`, s({ situacao: "registrado", versao: 2 }))).status).toBe(200);
  });

  it("formalizar suspensão é só do DP; formalizada, só o DP cancela e só o DP desfaz o cancelamento", async () => {
    const s = (extra: Partial<O.OcorrenciaEnvio>) => medida({ tipo: "suspensao", dias: 2, data: "2026-11-12", ...extra });
    const r = await pedir(dpComSaude, "POST", BASE, s({}));
    expect(r.status).toBe(201);
    expect(r.corpo.data.podeFormalizar).toBe(false);
    const id = r.corpo.data.id!;
    expect((await pedir(dpComSaude, "PUT", `${BASE}/${id}`, s({ situacao: "analise_dp", versao: 1 }))).status).toBe(200);
    expect(codigo(await pedir(dpComSaude, "PUT", `${BASE}/${id}`, s({ situacao: "aprovado", versao: 2 })))).toEqual([403, "OCORRENCIA_SO_DP"]);
    const dp = await pedir(dpFormaliza, "PUT", `${BASE}/${id}`, s({ situacao: "aprovado", versao: 2 }));
    expect(dp.status).toBe(200);
    expect(dp.corpo.data.podeFormalizar).toBe(true);
    expect(codigo(await pedir(dpComSaude, "PUT", `${BASE}/${id}`, s({ situacao: "aprovado", dias: 1, versao: 3 })))).toEqual([403, "OCORRENCIA_SO_DP"]);
    expect(codigo(await pedir(dpComSaude, "POST", `${BASE}/${id}/cancelar`, { versao: 3 }))).toEqual([403, "OCORRENCIA_SO_DP"]);
    expect((await pedir(dpFormaliza, "POST", `${BASE}/${id}/cancelar`, { versao: 3 })).status).toBe(200);
    // Decisão do Marco (08/12/2026): a medida que chegou a ser formalizada só o DP tira do cancelamento.
    expect(codigo(await pedir(dpComSaude, "PUT", `${BASE}/${id}`, s({ situacao: "registrado", versao: 4 })))).toEqual([403, "OCORRENCIA_SO_DP"]);
    const volta = await pedir(dpFormaliza, "PUT", `${BASE}/${id}`, s({ situacao: "registrado", versao: 4 }));
    expect(volta.status).toBe(200);
    expect(achar(volta, id).historico.map((h) => h.para)).toEqual(["registrado", "analise_dp", "aprovado", "cancelado", "registrado"]);
    // Cada passagem guarda o id da conta que registrou (0051): quem edita e o DP, que formalizou, cancelou e desfez.
    const ids = await porIds(id);
    expect(ids).toHaveLength(5);
    expect(ids.every((x) => typeof x === "string" && x.length > 0)).toBe(true);
    expect(new Set(ids.slice(2)).size).toBe(1);
    expect(ids[2]).not.toBe(ids[0]);
  });

  it("a subcategoria que exige o jurídico vale também no servidor", async () => {
    const r = await pedir(admin, "POST", BASE, medida({ situacao: "concluido", exigeJuridico: true, data: "2026-11-11" }));
    expect(r.corpo.title).toContain("análise jurídica");
  });
});

describe("a mesma falta não recebe duas medidas", () => {
  it("segunda advertência na mesma data e subcategoria é recusada; cancelada a primeira, entra", async () => {
    const a = await pedir(admin, "POST", BASE, medida({ data: "2026-12-02" }));
    expect(a.status).toBe(201);
    expect(codigo(await pedir(admin, "POST", BASE, medida({ data: "2026-12-02" })))).toEqual([409, "OCORRENCIA_REPETIDA"]);
    const outra = await pedir(admin, "POST", BASE, medida({ data: "2026-12-03" }));
    // Editar a outra para a mesma data também é recusado (o índice vale na alteração).
    const editar = await pedir(admin, "PUT", `${BASE}/${outra.corpo.data.id}`, medida({ data: "2026-12-02", versao: 1 }));
    expect(codigo(editar)).toEqual([409, "OCORRENCIA_REPETIDA"]);
    const cancelada = await pedir(admin, "POST", `${BASE}/${a.corpo.data.id}/cancelar`, { versao: 1 });
    expect(cancelada.status).toBe(200);
    expect(achar(cancelada, a.corpo.data.id!)).toMatchObject({ situacao: "cancelado", versao: 2 });
    expect(achar(cancelada, a.corpo.data.id!).historico.at(-1)).toMatchObject({ de: "registrado", para: "cancelado" });
    expect((await pedir(admin, "POST", BASE, medida({ data: "2026-12-02" }))).status).toBe(201);
  });
});

describe("versão e empresa", () => {
  it("versão velha é recusada; outra empresa não vê nem altera", async () => {
    const r = await pedir(admin, "POST", BASE, ocorrencia({ data: "2026-12-04" }));
    const id = r.corpo.data.id!;
    expect((await pedir(admin, "PUT", `${BASE}/${id}`, ocorrencia({ data: "2026-12-04", dias: 2, versao: 1 }))).status).toBe(200);
    expect(codigo(await pedir(admin, "PUT", `${BASE}/${id}`, ocorrencia({ data: "2026-12-04", dias: 3, versao: 1 })))).toEqual([409, "OCORRENCIA_VERSAO"]);
    const outra = await pedir(outraEmpresa, "GET", BASE);
    expect(outra.corpo.data.ocorrencias.some((o) => o.id === id)).toBe(false);
    expect((await pedir(outraEmpresa, "PUT", `${BASE}/${id}`, ocorrencia({ versao: 2 }))).status).toBe(404);
    expect((await pedir(outraEmpresa, "POST", `${BASE}/${id}/cancelar`, { versao: 2 })).status).toBe(404);
  });
});

describe("transferência do aparelho", () => {
  const vinda = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    colaboradorId: ana,
    tipo: "falta_injustificada",
    data: "2026-10-05",
    dias: 1,
    situacao: "nao_justificada",
    comunicado: false,
    motivo: "Ônibus fictício",
    observacao: null,
    criadoEm: "2026-10-05T12:00:00.000Z",
    historico: [
      { de: null, para: "pendente", por: "Rodrigo", em: "2026-10-05T12:00:00.000Z" },
      { de: "pendente", para: "nao_justificada", por: "Rodrigo", em: "2026-10-06T12:00:00.000Z" }
    ],
    ...extra
  });

  it("só o administrador transfere", async () => {
    expect((await pedir(dpComSaude, "POST", `${BASE}/importacao`, { ocorrencias: [] })).status).toBe(403);
  });

  it("grava o que não existe, com histórico e data; não repete; conta quem ficou de fora", async () => {
    const corpo = {
      ocorrencias: [vinda("loc-1"), vinda("loc-2", { colaboradorId: "pessoa-que-nao-existe" }), vinda("loc-3", { tipo: "suspensao", dias: 40, situacao: "registrado", historico: [] })]
    };
    const r = await pedir(admin, "POST", `${BASE}/importacao`, corpo);
    expect(r.status).toBe(200);
    expect(r.corpo.data).toMatchObject({ recebidos: 1, jaExistiam: 0, semColaborador: 1, recusados: 1 });
    const o = achar(r, "loc-1");
    expect(o).toMatchObject({ situacao: "nao_justificada", criadoEm: "2026-10-05T12:00:00.000Z", temDadosMedicos: false });
    expect(o.historico.map((h) => [h.de, h.para, h.por])).toEqual([[null, "pendente", "Rodrigo"], ["pendente", "nao_justificada", "Rodrigo"]]);
    // Passagem vinda do aparelho: só o nome; o id da conta fica vazio (0051).
    expect(await porIds("loc-1")).toEqual([null, null]);
    const de_novo = await pedir(admin, "POST", `${BASE}/importacao`, { ocorrencias: [vinda("loc-1")] });
    expect(de_novo.corpo.data).toMatchObject({ recebidos: 0, jaExistiam: 1 });
  });
});

describe("o banco também recusa (CHECKs da 0050)", () => {
  it("suspensão acima de 30 dias e dado médico em advertência", async () => {
    const base = `INSERT INTO ocorrencias (empresa_id, id, colaborador_id, tipo, data, dias, situacao, comunicado, dados_medicos_cifrados, criado_por, atualizado_por)
      VALUES ($1, $2, $3, $4, '2026-12-05', $5, 'registrado', true, $6, 'x', 'x')`;
    await expect(pool.query(base, [empresaId, "sql-1", ana, "suspensao", 31, null])).rejects.toThrow(/ocorrencias_suspensao_check/);
    await expect(pool.query(base, [empresaId, "sql-2", ana, "advertencia", null, "cifrado"])).rejects.toThrow(/ocorrencias_medicos_check/);
    await expect(pool.query(base, [empresaId, "sql-3", ana, "suspensao", null, null])).rejects.toThrow(/ocorrencias_dias_obrigatorio_check/);
  });
});

// Aviso de ausência (DP bloco 09a, migration 0057; SQL aprovado pelo Marco em 09/12/2026).
describe("aviso de ausência na falta (0057)", () => {
  const aviso = { avisoEm: "2026-07-06T07:40", avisoCanal: "whatsapp" as const, entradaPrevista: "08:00", excecaoGrave: false };

  it("grava e devolve hora local, canal e entrada; a auditoria leva o aviso sem a justificativa", async () => {
    const r = await pedir(dpSemSaude, "POST", BASE, ocorrencia({ data: "2026-07-06", ...aviso }));
    expect(r.status).toBe(201);
    const id = r.corpo.data.id!;
    expect(achar(r, id)).toMatchObject({ ...aviso, excecaoGrave: false, excecaoJustificativa: null });
    const lida = await pedir(leitor, "GET", BASE);
    expect(achar(lida, id)).toMatchObject(aviso);
    const ex = await pedir(dpSemSaude, "PUT", `${BASE}/${id}`, ocorrencia({ data: "2026-07-06", ...aviso, excecaoGrave: true, excecaoJustificativa: "Internação do filho", versao: 1 }));
    expect(ex.status).toBe(200);
    expect(achar(ex, id)).toMatchObject({ excecaoGrave: true, excecaoJustificativa: "Internação do filho" });
    const { rows } = await pool.query<{ depois: Record<string, unknown> }>(
      `SELECT depois FROM auditoria WHERE entidade = 'ocorrencias' AND entidade_id = $1 ORDER BY id`,
      [id]
    );
    expect(rows[0]!.depois).toMatchObject({ avisoCanal: "whatsapp", entradaPrevista: "08:00" });
    expect(rows.at(-1)!.depois).toEqual({ excecaoGrave: true });
    expect(JSON.stringify(rows)).not.toContain("Internação");
    // Editar só a observação não registra mudança falsa do aviso (banco "HH:MM:SS" × envio "HH:MM").
    const obs = await pedir(dpSemSaude, "PUT", `${BASE}/${id}`, ocorrencia({ data: "2026-07-06", ...aviso, excecaoGrave: true, excecaoJustificativa: "Internação do filho", observacao: "Ligou cedo", versao: 2 }));
    expect(obs.status).toBe(200);
    const depois = await pool.query(`SELECT id FROM auditoria WHERE entidade = 'ocorrencias' AND entidade_id = $1`, [id]);
    expect(depois.rowCount).toBe(rows.length);
    // Tela de antes (sem os campos do aviso): mantém o que está gravado.
    const velha = await pedir(dpSemSaude, "PUT", `${BASE}/${id}`, ocorrencia({ data: "2026-07-06", observacao: "Ligou cedo", versao: 3 }));
    expect(achar(velha, id)).toMatchObject({ avisoEm: "2026-07-06T07:40", avisoCanal: "whatsapp", entradaPrevista: "08:00", excecaoGrave: true, excecaoJustificativa: "Internação do filho" });
  });

  it("a justificativa só fica com a exceção marcada; falta antiga sem aviso continua valendo", async () => {
    const r = await pedir(admin, "POST", BASE, ocorrencia({ data: "2026-07-07", excecaoGrave: false, excecaoJustificativa: "texto solto" }));
    expect(r.status).toBe(201);
    expect(achar(r, r.corpo.data.id!)).toMatchObject({ avisoEm: null, avisoCanal: null, entradaPrevista: null, excecaoJustificativa: null });
  });

  it("as regras da tela valem no servidor", async () => {
    const recusa = async (extra: Partial<O.OcorrenciaEnvio>) =>
      codigo(await pedir(admin, "POST", BASE, ocorrencia({ data: "2026-07-08", excecaoGrave: false, ...extra })));
    expect(await recusa({ tipo: "advertencia", dias: null, situacao: "registrado", entradaPrevista: "08:00" })).toEqual([400, "OCORRENCIA_INVALIDA"]);
    expect(await recusa({ avisoEm: "2026-07-08T07:00" })).toEqual([400, "OCORRENCIA_INVALIDA"]);
    expect(await recusa({ comunicado: false, ...aviso })).toEqual([400, "OCORRENCIA_INVALIDA"]);
    expect(await recusa({ excecaoGrave: true, excecaoJustificativa: "  " })).toEqual([400, "OCORRENCIA_INVALIDA"]);
    expect(await recusa({ avisoEm: "2026-07-08 07:00", avisoCanal: "whatsapp" })).toEqual([400, "VALIDATION_ERROR"]);
    expect(await recusa({ entradaPrevista: "25:00" })).toEqual([400, "VALIDATION_ERROR"]);
  });

  it("o catálogo traz a antecedência dos Parâmetros do DP (padrão 30 min)", async () => {
    const r = await app.inject({ method: "GET", url: "/api/dp/ocorrencias-catalogo", headers: comSessao(leitor) });
    expect(r.json<{ data: O.CatalogoResposta }>().data.avisoFaltaMin).toBe(30);
  });

  it("o banco também recusa (CHECKs da 0057)", async () => {
    const base = `INSERT INTO ocorrencias (empresa_id, id, colaborador_id, tipo, data, dias, situacao, comunicado, aviso_em, aviso_canal, entrada_prevista, excecao_grave, excecao_justificativa, criado_por, atualizado_por)
      VALUES ($1, $2, $3, $4, '2026-07-09', $5, 'pendente', $6, $7, $8, $9, $10, $11, 'x', 'x')`;
    const linha = (id: string, x: Partial<Record<"tipo" | "dias" | "comunicado" | "em" | "canal" | "entrada" | "excecao" | "just", unknown>>) => [
      empresaId,
      id,
      ana,
      x.tipo ?? "falta_injustificada",
      x.dias === undefined ? 1 : x.dias,
      x.comunicado ?? true,
      x.em ?? null,
      x.canal ?? null,
      x.entrada ?? null,
      x.excecao ?? false,
      x.just ?? null
    ];
    await expect(pool.query(base, linha("av-1", { em: "2026-07-09 07:00", canal: "email" }))).rejects.toThrow(/ocorrencias_aviso_canal_check/);
    await expect(pool.query(base, linha("av-2", { em: "2026-07-09 07:00" }))).rejects.toThrow(/ocorrencias_aviso_completo_check/);
    await expect(pool.query(base, linha("av-3", { comunicado: false, em: "2026-07-09 07:00", canal: "whatsapp" }))).rejects.toThrow(
      /ocorrencias_aviso_comunicado_check/
    );
    await expect(pool.query(base, linha("av-4", { tipo: "declaracao", dias: null, entrada: "08:00" }))).rejects.toThrow(/ocorrencias_aviso_tipo_check/);
    await expect(pool.query(base, linha("av-5", { excecao: true, just: " " }))).rejects.toThrow(/ocorrencias_excecao_check/);
    await expect(pool.query(base, linha("av-6", { excecao: true, just: "x".repeat(1001) }))).rejects.toThrow(/ocorrencias_excecao_tamanho_check/);
    await pool.query(base, linha("av-ok", { em: "2026-07-09 07:00", canal: "ligacao", entrada: "08:00", excecao: true, just: "Luto" }));
  });
});

// Atestado pendente (DP bloco 09b, migration 0058; SQL aprovado pelo Marco em 09/12/2026).
describe("atestado pendente na falta (0058)", () => {
  const vigencia = (valor: number, desde: string) =>
    pool.query(`INSERT INTO dp_parametros (empresa_id, chave, valor, vigente_desde, motivo, criado_por) VALUES ($1, 'atestado_prazo_h', $2, $3, 'Teste', $4)`, [
      empresaId,
      valor,
      desde,
      adminId
    ]);

  it("a ciência fixa o prazo com o parâmetro do dia; mudar o parâmetro depois não muda o prazo já informado", async () => {
    const ciencia = { atestadoCienciaEm: "2026-07-13T09:15", atestadoCienciaCanal: "whatsapp" as const, atestadoEntregueEm: null };
    const r = await pedir(dpSemSaude, "POST", BASE, ocorrencia({ data: "2026-07-13", ...ciencia }));
    expect(r.status).toBe(201);
    const id = r.corpo.data.id!;
    expect(achar(r, id)).toMatchObject({ ...ciencia, atestadoPrazoEm: "2026-07-15T09:15" });
    // O Rodrigo muda o prazo para 24 h a partir de 14/07 (e volta a 48 h em 16/07, para não mexer no resto do arquivo).
    await vigencia(24, "2026-07-14");
    await vigencia(48, "2026-07-16");
    const entregue = await pedir(dpSemSaude, "PUT", `${BASE}/${id}`, ocorrencia({ data: "2026-07-13", ...ciencia, atestadoEntregueEm: "2026-07-14T10:00", versao: 1 }));
    expect(entregue.status).toBe(200);
    expect(achar(entregue, id)).toMatchObject({ atestadoPrazoEm: "2026-07-15T09:15", atestadoEntregueEm: "2026-07-14T10:00" });
    // Ciência mudada → prazo novo com o parâmetro do dia da nova ciência (24 h).
    const nova = await pedir(
      dpSemSaude,
      "PUT",
      `${BASE}/${id}`,
      ocorrencia({ data: "2026-07-13", ...ciencia, atestadoCienciaEm: "2026-07-14T08:00", atestadoEntregueEm: "2026-07-14T10:00", versao: 2 })
    );
    expect(achar(nova, id)).toMatchObject({ atestadoCienciaEm: "2026-07-14T08:00", atestadoPrazoEm: "2026-07-15T08:00" });
    // Tela de antes (sem os campos do atestado): mantém o gravado.
    const velha = await pedir(dpSemSaude, "PUT", `${BASE}/${id}`, ocorrencia({ data: "2026-07-13", observacao: "Trouxe", versao: 3 }));
    expect(achar(velha, id)).toMatchObject({ atestadoCienciaEm: "2026-07-14T08:00", atestadoCienciaCanal: "whatsapp", atestadoPrazoEm: "2026-07-15T08:00", atestadoEntregueEm: "2026-07-14T10:00" });
    const { rows } = await pool.query<{ depois: Record<string, unknown> }>(
      `SELECT depois FROM auditoria WHERE entidade = 'ocorrencias' AND entidade_id = $1 ORDER BY id`,
      [id]
    );
    expect(rows[0]!.depois).toMatchObject({ atestadoCienciaCanal: "whatsapp", atestadoPrazoEm: "2026-07-15T09:15" });
    expect(rows.some((l) => l.depois["atestadoPrazoEm"] === "2026-07-15T08:00")).toBe(true);
    // Tela de antes trocando a falta por advertência: o atestado sai junto (não trava o salvar).
    const outra = await pedir(dpSemSaude, "POST", BASE, ocorrencia({ data: "2026-07-19", atestadoCienciaEm: "2026-07-19T09:00", atestadoCienciaCanal: "outro" }));
    const idOutra = outra.corpo.data.id!;
    const virou = await pedir(dpSemSaude, "PUT", `${BASE}/${idOutra}`, medida({ data: "2026-07-19", versao: 1 }));
    expect(virou.status).toBe(200);
    expect(achar(virou, idOutra)).toMatchObject({ atestadoCienciaEm: null, atestadoPrazoEm: null });
    // Tirar a pendência apaga ciência, prazo e entrega juntos.
    const sem = await pedir(dpSemSaude, "PUT", `${BASE}/${id}`, ocorrencia({ data: "2026-07-13", atestadoCienciaEm: null, atestadoCienciaCanal: null, atestadoEntregueEm: null, versao: 4 }));
    expect(achar(sem, id)).toMatchObject({ atestadoCienciaEm: null, atestadoCienciaCanal: null, atestadoPrazoEm: null, atestadoEntregueEm: null });
  });

  it("as regras da tela valem no servidor", async () => {
    const recusa = async (extra: Partial<O.OcorrenciaEnvio>) => codigo(await pedir(admin, "POST", BASE, ocorrencia({ data: "2026-07-17", ...extra })));
    const ciencia = { atestadoCienciaEm: "2026-07-17T09:00", atestadoCienciaCanal: "ligacao" as const };
    expect(await recusa({ tipo: "advertencia", dias: null, situacao: "registrado", ...ciencia })).toEqual([400, "OCORRENCIA_INVALIDA"]);
    expect(await recusa({ atestadoCienciaEm: "2026-07-17T09:00" })).toEqual([400, "OCORRENCIA_INVALIDA"]);
    expect(await recusa({ atestadoCienciaEm: null, atestadoEntregueEm: "2026-07-17T10:00" })).toEqual([400, "OCORRENCIA_INVALIDA"]);
    expect(await recusa({ ...ciencia, atestadoEntregueEm: "2026-07-17T08:00" })).toEqual([400, "OCORRENCIA_INVALIDA"]);
    expect(await recusa({ ...ciencia, atestadoCienciaEm: "2026-07-17 09:00" })).toEqual([400, "VALIDATION_ERROR"]);
    expect(await recusa({ ...ciencia, atestadoCienciaEm: "2026-07-16T09:00" })).toEqual([400, "OCORRENCIA_INVALIDA"]);
  });

  it("o catálogo traz o prazo dos Parâmetros do DP (padrão 48 h)", async () => {
    const r = await app.inject({ method: "GET", url: "/api/dp/ocorrencias-catalogo", headers: comSessao(leitor) });
    expect(r.json<{ data: O.CatalogoResposta }>().data.atestadoPrazoH).toBe(48);
  });

  it("o banco também recusa (CHECKs da 0058)", async () => {
    const base = `INSERT INTO ocorrencias (empresa_id, id, colaborador_id, tipo, data, dias, situacao, comunicado, atestado_ciencia_em, atestado_ciencia_canal, atestado_prazo_em, atestado_entregue_em, criado_por, atualizado_por)
      VALUES ($1, $2, $3, $4, '2026-07-18', $5, 'pendente', true, $6, $7, $8, $9, 'x', 'x')`;
    const linha = (id: string, x: Partial<Record<"tipo" | "ciencia" | "canal" | "prazo" | "entregue", unknown>>) => [
      empresaId,
      id,
      ana,
      x.tipo ?? "falta_injustificada",
      x.tipo === "declaracao" ? null : 1,
      x.ciencia ?? null,
      x.canal ?? null,
      x.prazo ?? null,
      x.entregue ?? null
    ];
    const ok = { ciencia: "2026-07-18 09:00", canal: "whatsapp", prazo: "2026-07-20 09:00" };
    await expect(pool.query(base, linha("at-1", { ...ok, canal: "email" }))).rejects.toThrow(/ocorrencias_atestado_canal_check/);
    await expect(pool.query(base, linha("at-2", { ciencia: ok.ciencia, canal: ok.canal }))).rejects.toThrow(/ocorrencias_atestado_completo_check/);
    await expect(pool.query(base, linha("at-3", { ...ok, prazo: ok.ciencia }))).rejects.toThrow(/ocorrencias_atestado_prazo_check/);
    await expect(pool.query(base, linha("at-4", { entregue: "2026-07-19 09:00" }))).rejects.toThrow(/ocorrencias_atestado_entregue_check/);
    await expect(pool.query(base, linha("at-5", { ...ok, tipo: "declaracao" }))).rejects.toThrow(/ocorrencias_atestado_tipo_check/);
    await pool.query(base, linha("at-ok", { ...ok, entregue: "2026-07-19 09:00" }));
  });
});
