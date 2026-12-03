import { randomBytes } from "node:crypto";
import type { Conplus } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Área ConPlus no servidor (migration 0034). Dados fictícios: CPFs válidos inventados, empresa de homologação da ConPlus.
// A chave de dados pessoais é gerada aqui, só para o teste.
process.env["DADOS_PESSOAIS_CHAVE"] = randomBytes(32).toString("base64");

const CNPJ = "84859909000190";
const OUTRO = "56941765000180";

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: { cookie: string; empresaId: string };
let operador: string;
let semAcesso: string;
let outraEmpresa: string;

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  admin = { cookie: (await entrar(app, a.email, a.senha)).cookie, empresaId: a.empresaId };
  const o = await criarConta("usuario", a.empresaNome);
  await configurada(o.usuarioId);
  await darPermissao(a.empresaId, o.usuarioId, "conplus_operar");
  operador = (await entrar(app, o.email, o.senha)).cookie;
  const s = await criarConta("usuario", a.empresaNome);
  await configurada(s.usuarioId);
  await darPermissao(a.empresaId, s.usuarioId, "pessoas_visualizar");
  semAcesso = (await entrar(app, s.email, s.senha)).cookie;
  const e = await criarConta("administrador");
  outraEmpresa = (await entrar(app, e.email, e.senha)).cookie;
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

async function configurada(usuarioId: string) {
  await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [usuarioId]);
}

async function darPermissao(empresaId: string, usuarioId: string, chave: string) {
  const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, $2) RETURNING id`, [
    empresaId,
    `Teste ${usuarioId}`
  ]);
  await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, $2)`, [rows[0]!.id, chave]);
  await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [usuarioId, rows[0]!.id]);
}

const chamar = (cookie: string, method: "GET" | "POST" | "DELETE", url: string, payload?: unknown) =>
  app.inject({ method, url: "/api/conplus" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });

const contrato = (n: number, cpf: string, nome = "PESSOA TESTE " + n): Conplus.ContratoNovo => ({
  cnpj: CNPJ,
  contrato: n,
  nome,
  cpf,
  dataAdmissao: "01/12/2026",
  dataDemissao: "",
  codigoEstab: "1",
  codigoTipoContrato: "1",
  descrTipoContrato: "EMPREGADO"
});

describe("área ConPlus: acesso", () => {
  it("sem conplus_operar não entra; com a permissão, entra", async () => {
    expect((await chamar(semAcesso, "GET", "/codigos")).statusCode).toBe(403);
    expect((await chamar(semAcesso, "GET", "/contratos")).statusCode).toBe(403);
    expect((await chamar(operador, "GET", "/codigos")).statusCode).toBe(200);
  });
});

describe("área ConPlus: tabelas de códigos", () => {
  it("importar troca a tabela só das empresas que vieram no arquivo", async () => {
    const escalas = (cnpj: string, ...codigos: string[]) => ({
      tabela: "escalas",
      itens: codigos.map((c) => ({ cnpj, codigo: c, descricao: "ESCALA FICTICIA " + c, dados: {} }))
    });
    expect((await chamar(admin.cookie, "POST", "/codigos", escalas(CNPJ, "1", "2"))).statusCode).toBe(200);
    expect((await chamar(admin.cookie, "POST", "/codigos", escalas(OUTRO, "9"))).statusCode).toBe(200);
    const r = await chamar(operador, "POST", "/codigos", escalas(CNPJ, "3"));
    const resumo = r.json<{ data: Conplus.CodigosResposta }>().data.tabelas.filter((t) => t.tabela === "escalas");
    // Ordem por CNPJ: o do Instituto (569…) vem antes do de homologação (848…).
    expect(resumo.map((t) => [t.cnpj, t.total])).toEqual([
      [OUTRO, 1],
      [CNPJ, 1]
    ]);
    const itens = (await chamar(operador, "GET", "/codigos/escalas")).json<{ data: Conplus.ItensCodigosResposta }>().data.itens;
    expect(itens.map((x) => x.cnpj + ":" + x.codigo).sort()).toEqual([`${OUTRO}:9`, `${CNPJ}:3`]);
  });

  it("tabela geral não aceita CNPJ; tabela por empresa exige; código repetido é recusado", async () => {
    const municipio = { tabela: "municipios", itens: [{ cnpj: CNPJ, codigo: "420", descricao: "CIDADE FICTICIA", dados: { SIGLAESTADO: "MG" } }] };
    expect((await chamar(admin.cookie, "POST", "/codigos", municipio)).statusCode).toBe(400);
    const cargo = { tabela: "cargos", itens: [{ cnpj: "", codigo: "1", descricao: "CARGO", dados: {} }] };
    expect((await chamar(admin.cookie, "POST", "/codigos", cargo)).statusCode).toBe(400);
    const repetido = { tabela: "cargos", itens: [1, 2].map(() => ({ cnpj: CNPJ, codigo: "1", descricao: "CARGO", dados: {} })) };
    expect((await chamar(admin.cookie, "POST", "/codigos", repetido)).statusCode).toBe(400);
  });

  it("outra empresa do S2 não vê as tabelas desta", async () => {
    const r = await chamar(outraEmpresa, "GET", "/codigos");
    expect(r.json<{ data: Conplus.CodigosResposta }>().data.tabelas).toEqual([]);
  });
});

describe("área ConPlus: contratos", () => {
  it("importa a planilha com nome e CPF cifrados no banco e abertos na resposta", async () => {
    const r = await chamar(operador, "POST", "/contratos/importar", { itens: [contrato(7, "900.100.237-47"), contrato(8, "529.982.247-25")] });
    expect(r.statusCode).toBe(200);
    expect(r.json().data).toEqual({ novos: 2, atualizados: 0, iguais: 0 });
    const { rows } = await pool.query<{ nome_cifrado: string; cpf_cifrado: string; data_admissao: string }>(
      `SELECT nome_cifrado, cpf_cifrado, data_admissao::text FROM conplus_contratos WHERE contrato = 7 AND empresa_id = $1`,
      [admin.empresaId]
    );
    expect(rows[0]!.nome_cifrado).not.toContain("PESSOA");
    expect(rows[0]!.cpf_cifrado).not.toContain("900");
    expect(rows[0]!.data_admissao).toBe("2026-12-01");
    const lista = (await chamar(operador, "GET", "/contratos")).json<{ data: Conplus.ContratoConplus[] }>().data;
    expect(lista.find((c) => c.contrato === 7)).toMatchObject({ nome: "PESSOA TESTE 7", cpf: "900.100.237-47", dataAdmissao: "01/12/2026", origem: "conplus" });
  });

  it("reimportar conta iguais e atualizados; a trilha não guarda CPF", async () => {
    const r = await chamar(operador, "POST", "/contratos/importar", { itens: [contrato(7, "900.100.237-47"), contrato(8, "529.982.247-25", "OUTRO NOME")] });
    expect(r.json().data).toEqual({ novos: 0, atualizados: 1, iguais: 1 });
    const { rows } = await pool.query<{ depois: unknown }>(
      `SELECT depois FROM auditoria WHERE empresa_id = $1 AND entidade = 'conplus_contratos'`,
      [admin.empresaId]
    );
    expect(JSON.stringify(rows)).not.toMatch(/900\.100|529\.982|PESSOA/);
  });

  it("vínculo à mão só para contrato que não veio da planilha", async () => {
    // Corpo válido (nome com 2+ letras), para a recusa vir da regra do contrato da planilha e não da validação.
    const daPlanilha = await chamar(operador, "POST", "/contratos", { cnpj: CNPJ, contrato: 7, nome: "OUTRO NOME", cpf: "900.100.237-47" });
    expect(daPlanilha.statusCode).toBe(409);
    const novo = await chamar(operador, "POST", "/contratos", { cnpj: CNPJ, contrato: 50, nome: "VINCULO TESTE", cpf: "900.100.237-47" });
    expect(novo.json().data).toEqual({ novos: 1, atualizados: 0, iguais: 0 });
    const lista = (await chamar(operador, "GET", "/contratos")).json<{ data: Conplus.ContratoConplus[] }>().data;
    expect(lista.find((c) => c.contrato === 50)?.origem).toBe("manual");
  });

  it("CPF inválido é recusado", async () => {
    expect((await chamar(operador, "POST", "/contratos/importar", { itens: [contrato(9, "111.111.111-11")] })).statusCode).toBe(400);
  });
});

describe("área ConPlus: eventos do mês", () => {
  const lancar = (corpo: Record<string, unknown>) =>
    chamar(operador, "POST", "/eventos", { cnpj: CNPJ, periodo: 3, contrato: 7, evento: 318, referencia: "1,00", valor: "0,00", ...corpo });

  it("o SEQ cresce por contrato e não volta depois de apagar", async () => {
    const a = (await lancar({})).json<{ data: Conplus.LancamentoConplus }>().data;
    const b = (await lancar({ referencia: "2,5" })).json<{ data: Conplus.LancamentoConplus }>().data;
    expect([a.seq, b.seq]).toEqual([1, 2]);
    expect(b.referencia).toBe("2,50");
    const outroContrato = (await lancar({ contrato: 8 })).json<{ data: Conplus.LancamentoConplus }>().data;
    expect(outroContrato.seq).toBe(1);
    expect((await chamar(operador, "DELETE", "/eventos/" + b.id)).statusCode).toBe(200);
    expect((await lancar({})).json<{ data: Conplus.LancamentoConplus }>().data.seq).toBe(3);
  });

  it("lançamentos simultâneos não repetem o SEQ", async () => {
    const r = await Promise.all([1, 2, 3, 4, 5].map(() => lancar({ contrato: 20 })));
    const seqs = r.map((x) => x.json<{ data: Conplus.LancamentoConplus }>().data.seq).sort((x, y) => x - y);
    expect(seqs).toEqual([1, 2, 3, 4, 5]);
  });

  it("lista por empresa e período; referência e valor zerados são recusados", async () => {
    const lista = (await chamar(operador, "GET", `/eventos?cnpj=${CNPJ}&periodo=3`)).json<{ data: Conplus.LancamentoConplus[] }>().data;
    expect(lista.filter((x) => x.contrato === 7).map((x) => x.seq)).toEqual([1, 3]);
    expect((await lancar({ referencia: "0", valor: "0,00" })).statusCode).toBe(400);
  });

  it("outra empresa do S2 não apaga o lançamento desta", async () => {
    const a = (await lancar({ contrato: 30 })).json<{ data: Conplus.LancamentoConplus }>().data;
    expect((await chamar(outraEmpresa, "DELETE", "/eventos/" + a.id)).statusCode).toBe(404);
  });
});
