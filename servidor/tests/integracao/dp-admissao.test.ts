import { randomBytes } from "node:crypto";
import { diaNegocio, type Admissao as A, type ColaboradoresResposta } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Admissão no servidor (DP bloco 05a, migration 0037): exames ocupacionais (os 5 tipos, encaminhamento cifrado, um APTO admissional),
// Período de Teste (só depois do APTO; decisão do DP) e a trava da ativação (APTO + período aprovado + Cadastro Completo). Dados fictícios.
process.env["DADOS_PESSOAIS_CHAVE"] = randomBytes(32).toString("base64");

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: string;
let leitor: string;
let outraEmpresa: string;
let empresaId = "";
const hoje = diaNegocio(new Date());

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

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  empresaId = a.empresaId;
  admin = (await entrar(app, a.email, a.senha)).cookie;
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

type Resposta = ColaboradoresResposta & A.ExamesResposta & { id?: string; primeiro?: boolean };
const pedir = async (cookie: string, method: "GET" | "POST" | "PUT" | "DELETE", url: string, payload?: unknown) => {
  const r = await app.inject({ method, url, headers: comSessao(cookie), ...(payload ? { payload } : {}) });
  return { status: r.statusCode, corpo: r.json<{ data: Resposta; title?: string; code?: string; details?: { falta?: string[] } }>() };
};

async function candidato(nome: string, base: string) {
  const r = await pedir(admin, "POST", "/api/dp/colaboradores", {
    nome,
    cpf: cpfDe(base),
    whatsapp: "(32) 99999-0001",
    email: "",
    nascimento: "1995-04-10",
    turno: "Manhã",
    postoId: null
  });
  expect(r.status).toBe(201);
  return r.corpo.data.id!;
}

const dadosExame = (cpf: string): A.DadosExame => ({
  empresa: { nome: "Empresa Fictícia LTDA", cnpj: "11222333000181", autorizador: "Pessoa Fictícia", telefoneAutorizador: "32988887777" },
  pessoa: { nascimento: "1995-04-10", cpf, rg: "MG-00.000.000", setor: "Padaria", cargo: "Padeiro", admissao: "" },
  mudanca: { setor: "", cargo: "", cbo: "" },
  whatsapp: "32999990001",
  complementar: "NÃO",
  complementares: [],
  unidade: "Clínica Fictícia|Centro",
  encaminhador: { nome: "DP Fictício", data: hoje },
  preparadoEm: null,
  aso: null
});
const exame = (colaboradorId: string, cpf: string, extra: Partial<A.GravacaoExame> = {}): A.GravacaoExame => ({
  colaboradorId,
  tipo: "admissional",
  agenda: "agendado",
  data: hoje,
  hora: "08:30",
  resultado: "aguardando",
  dados: dadosExame(cpf),
  versao: null,
  ...extra
});
const daLista = (r: { corpo: { data: Resposta } }, id: string) => r.corpo.data.colaboradores.find((c) => c.id === id)!;

describe("admissão no servidor", () => {
  let ana = "";
  let exameAna = "";
  const cpfAna = cpfDe("321654987");

  beforeAll(async () => {
    ana = await candidato("Ana Admissão Fictícia", "321654987");
  });

  it("exame admissional: cria com encaminhamento cifrado; só quem edita pessoas lê", async () => {
    const r = await pedir(admin, "POST", "/api/dp/exames", exame(ana, cpfAna));
    expect(r.status).toBe(201);
    exameAna = r.corpo.data.id!;
    const gravado = r.corpo.data.exames.find((e) => e.id === exameAna)!;
    expect(gravado).toMatchObject({ colaboradorId: ana, tipo: "admissional", agenda: "agendado", resultado: "aguardando", versao: 1, resultadoEm: null });
    expect(gravado.dados.pessoa.cpf).toBe(cpfAna);
    const banco = await pool.query(`SELECT dados_cifrados FROM colaborador_exames WHERE id = $1`, [exameAna]);
    expect(banco.rows[0].dados_cifrados).not.toContain(cpfAna);
    expect(banco.rows[0].dados_cifrados).not.toContain("MG-00");
    expect((await pedir(leitor, "GET", "/api/dp/exames")).status).toBe(403);
    expect((await pedir(leitor, "POST", "/api/dp/exames", exame(ana, cpfAna))).status).toBe(403);
  });

  it("regras do exame: agendado com dia e hora, resultado só com Realizado, versão", async () => {
    expect((await pedir(admin, "POST", "/api/dp/exames", exame(ana, cpfAna, { hora: null }))).status).toBe(400);
    const semRealizar = await pedir(admin, "PUT", `/api/dp/exames/${exameAna}`, exame(ana, cpfAna, { resultado: "apto", versao: 1 }));
    expect(semRealizar.status).toBe(400);
    const antiga = await pedir(admin, "PUT", `/api/dp/exames/${exameAna}`, exame(ana, cpfAna, { agenda: "realizado", resultado: "apto", versao: 9 }));
    expect(antiga.corpo.code).toBe("EXAME_VERSAO");
    expect((await pedir(admin, "PUT", "/api/dp/exames/nao-existe", exame(ana, cpfAna, { versao: 1 }))).status).toBe(404);
  });

  it("período de teste só depois do exame admissional APTO", async () => {
    const r = await pedir(admin, "PUT", `/api/dp/colaboradores/${ana}/periodo-teste`, { inicio: hoje, fim: hoje, cancelado: false, observacoes: "", versao: null });
    expect(r.corpo.code).toBe("PERIODO_SEM_APTO");
  });

  it("APTO: grava o momento do resultado; um APTO admissional por pessoa", async () => {
    const r = await pedir(admin, "PUT", `/api/dp/exames/${exameAna}`, exame(ana, cpfAna, { agenda: "realizado", resultado: "apto", versao: 1 }));
    expect(r.status).toBe(200);
    expect(r.corpo.data.exames.find((e) => e.id === exameAna)).toMatchObject({ resultado: "apto", versao: 2, resultadoEm: expect.any(String) });
    const outro = await pedir(admin, "POST", "/api/dp/exames", exame(ana, cpfAna, { agenda: "realizado", resultado: "apto" }));
    expect(outro.corpo.code).toBe("EXAME_APTO_REPETIDO");
    await expect(
      pool.query(
        `INSERT INTO colaborador_exames (empresa_id, id, colaborador_id, tipo, agenda, resultado, dados_cifrados, criado_por) VALUES ($1, 'x', $2, 'admissional', 'realizado', 'apto', 'x', 'teste')`,
        [empresaId, ana]
      )
    ).rejects.toThrow();
  });

  it("período de teste: cria, a decisão é do DP e não volta atrás", async () => {
    const fim = diaNegocio(new Date(Date.now() + 14 * 864e5));
    const criar = await pedir(admin, "PUT", `/api/dp/colaboradores/${ana}/periodo-teste`, { inicio: hoje, fim, cancelado: false, observacoes: "Acompanhar", versao: null });
    expect(criar.status).toBe(200);
    expect(criar.corpo.data.primeiro).toBe(true);
    expect(daLista(criar, ana).admissao?.periodoTeste).toMatchObject({ inicio: hoje, fim, dias: 15, decisao: null, versao: 1, observacoes: "Acompanhar" });
    const datas = await pedir(admin, "PUT", `/api/dp/colaboradores/${ana}/periodo-teste`, { inicio: fim, fim: hoje, cancelado: false, observacoes: "", versao: 1 });
    expect(datas.status).toBe(400);
    expect((await pedir(admin, "POST", `/api/dp/colaboradores/${ana}/periodo-teste/decisao`, { decisao: "aprovado", versao: 7 })).corpo.code).toBe("PERIODO_VERSAO");
    const aprovar = await pedir(admin, "POST", `/api/dp/colaboradores/${ana}/periodo-teste/decisao`, { decisao: "aprovado", versao: 1 });
    expect(aprovar.status).toBe(200);
    expect(daLista(aprovar, ana).admissao?.periodoTeste).toMatchObject({ decisao: "aprovado", decididoEm: expect.any(String), versao: 2 });
    expect((await pedir(admin, "POST", `/api/dp/colaboradores/${ana}/periodo-teste/decisao`, { decisao: "reprovado", versao: 2 })).corpo.code).toBe("PERIODO_DECIDIDO");
    const cancelar = await pedir(admin, "PUT", `/api/dp/colaboradores/${ana}/periodo-teste`, { inicio: hoje, fim, cancelado: true, observacoes: "", versao: 2 });
    expect(cancelar.corpo.code).toBe("PERIODO_DECIDIDO");
    // Quem só vê pessoas enxerga a etapa (sem os exames).
    const leitura = await pedir(leitor, "GET", "/api/dp/colaboradores");
    expect(daLista(leitura, ana).admissao?.periodoTeste?.decisao).toBe("aprovado");
  });

  it("o APTO que liberou o período não muda nem sai", async () => {
    const mudar = await pedir(admin, "PUT", `/api/dp/exames/${exameAna}`, exame(ana, cpfAna, { agenda: "realizado", resultado: "nao_apto", versao: 2 }));
    expect(mudar.corpo.code).toBe("EXAME_APTO_TRAVADO");
    expect((await pedir(admin, "DELETE", `/api/dp/exames/${exameAna}?versao=2`)).corpo.code).toBe("EXAME_APTO_TRAVADO");
    // Só a guia (ASO, preparado) pode mudar, sem mexer no resultado.
    const aso: A.Aso = {
      origem: "Físico",
      arquivo: { id: "arq-1", nome: "aso.jpg", tipo: "image/jpeg", tamanho: 1000 },
      emitidoEm: hoje,
      recebidoEm: hoje,
      medico: "Médico Fictício",
      crm: "00000",
      aptidao: "apto",
      proximoPeriodico: "",
      lancadoEm: new Date().toISOString(),
      lancadoPor: "DP Fictício",
      conferidoEm: new Date().toISOString(),
      conferidoPor: "DP Fictício"
    };
    const guia = await pedir(admin, "PUT", `/api/dp/exames/${exameAna}`, exame(ana, cpfAna, { agenda: "realizado", resultado: "apto", versao: 2, dados: { ...dadosExame(cpfAna), aso } }));
    expect(guia.status).toBe(200);
    expect(guia.corpo.data.exames.find((e) => e.id === exameAna)?.dados.aso?.crm).toBe("00000");
  });

  it("ativar exige as três etapas; grava quando e quem ativou", async () => {
    const lista = await pedir(admin, "GET", "/api/dp/colaboradores");
    const v = daLista(lista, ana).versao;
    const sem = await pedir(admin, "POST", `/api/dp/colaboradores/${ana}/situacao`, { situacao: "ativo", versao: v });
    expect(sem.status).toBe(400);
    expect(sem.corpo.code).toBe("COLABORADOR_ADMISSAO_INCOMPLETA");
    expect(sem.corpo.details?.falta).toEqual(["completo"]);
    await pool.query(
      `INSERT INTO colaborador_completo (empresa_id, colaborador_id, dados_cifrados, concluido_por) VALUES ($1, $2, 'cifrado-de-teste', 'teste')`,
      [empresaId, ana]
    );
    const comCompleto = await pedir(admin, "GET", "/api/dp/colaboradores");
    expect(daLista(comCompleto, ana).admissao?.completoEm).toEqual(expect.any(String));
    const ativar = await pedir(admin, "POST", `/api/dp/colaboradores/${ana}/situacao`, { situacao: "ativo", versao: v });
    expect(ativar.status).toBe(200);
    const ativada = daLista(ativar, ana);
    expect(ativada.situacao).toBe("ativo");
    expect(ativada.admissao?.ativadoEm).toEqual(expect.any(String));
    const banco = await pool.query(`SELECT ativado_em, ativado_por FROM colaboradores WHERE id = $1`, [ana]);
    expect(banco.rows[0].ativado_por).toBeTruthy();
    // Inativar e reativar não muda a data da primeira ativação.
    await pedir(admin, "POST", `/api/dp/colaboradores/${ana}/situacao`, { situacao: "inativo", versao: v + 1 });
    await pedir(admin, "POST", `/api/dp/colaboradores/${ana}/situacao`, { situacao: "ativo", versao: v + 2 });
    const depois = await pool.query(`SELECT ativado_em FROM colaboradores WHERE id = $1`, [ana]);
    expect(depois.rows[0].ativado_em.toISOString()).toBe(banco.rows[0].ativado_em.toISOString());
  });

  it("admissional é de candidato; os outros 4 tipos valem para quem já é colaborador", async () => {
    const admissional = await pedir(admin, "POST", "/api/dp/exames", exame(ana, cpfAna, { tipo: "admissional" }));
    expect(admissional.corpo.code).toBe("EXAME_ADMISSIONAL_SO_CANDIDATO");
    for (const tipo of ["periodico", "retorno", "mudanca_funcao", "demissional"] as const) {
      expect((await pedir(admin, "POST", "/api/dp/exames", exame(ana, cpfAna, { tipo }))).status).toBe(201);
    }
    expect((await pedir(admin, "POST", "/api/dp/exames", { ...exame(ana, cpfAna), tipo: "outro" })).status).toBe(400);
  });

  it("excluir o exame lançado por engano, com a versão", async () => {
    const r = await pedir(admin, "POST", "/api/dp/exames", exame(ana, cpfAna, { tipo: "periodico" }));
    const id = r.corpo.data.id!;
    expect((await pedir(admin, "DELETE", `/api/dp/exames/${id}?versao=5`)).corpo.code).toBe("EXAME_VERSAO");
    const apagar = await pedir(admin, "DELETE", `/api/dp/exames/${id}?versao=1`);
    expect(apagar.status).toBe(200);
    expect(apagar.corpo.data.exames.some((e) => e.id === id)).toBe(false);
  });

  it("outra empresa não vê nem mexe", async () => {
    const lista = await pedir(outraEmpresa, "GET", "/api/dp/exames");
    expect(lista.corpo.data.exames).toEqual([]);
    expect((await pedir(outraEmpresa, "PUT", `/api/dp/exames/${exameAna}`, exame(ana, cpfAna, { versao: 3 }))).status).toBe(404);
    expect((await pedir(outraEmpresa, "DELETE", `/api/dp/exames/${exameAna}?versao=3`)).status).toBe(404);
    expect((await pedir(outraEmpresa, "PUT", `/api/dp/colaboradores/${ana}/periodo-teste`, { inicio: hoje, fim: hoje, cancelado: false, observacoes: "", versao: 2 })).status).toBe(404);
  });

  it("auditoria registra quem mudou, sem CPF nem dados da guia", async () => {
    const { rows } = await pool.query(`SELECT entidade, acao, antes, depois FROM auditoria WHERE entidade IN ('colaborador_exames', 'colaborador_periodo_teste') AND empresa_id = $1`, [empresaId]);
    expect(rows.length).toBeGreaterThanOrEqual(6);
    const texto = JSON.stringify(rows);
    expect(texto).not.toContain(cpfAna);
    expect(texto).not.toContain("MG-00");
    expect(rows.some((r) => r.entidade === "colaborador_periodo_teste" && r.depois?.decisao === "aprovado")).toBe(true);
  });
});
