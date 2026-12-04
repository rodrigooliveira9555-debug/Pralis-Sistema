import { randomBytes } from "node:crypto";
import type { CadastroCompleto as C, ColaboradoresResposta } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// DES - Completo Colaborador C/Dependente (DP bloco 04b, migration 0036): o Cadastro Completo cifrado no servidor, só para quem edita
// pessoas, com a promoção pelo CPF (acha o cadastro que já existe ou cria o candidato). Dados fictícios.
process.env["DADOS_PESSOAIS_CHAVE"] = randomBytes(32).toString("base64");

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: string;
let leitor: string;
let semAcesso: string;
let outraEmpresa: string;

// CPF fictício com os dígitos verificadores certos.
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
const CPF_A = cpfDe("123456781");
const CPF_B = cpfDe("987654321");
const CPF_C = cpfDe("456789123");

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
            { id: "pt-padeiro", cargoId: "ref:0", horarioId: "", contratacao: "clt", pagamento: "mensalista", vagas: 2 },
            { id: "pt-freela", cargoId: "ref:1", horarioId: "", contratacao: "prestador", pagamento: "dia", vagas: 1 }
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
    payload: { itens: [{ chave: "cicluz-location-tree-v1", valor: JSON.stringify(arvore) }] }
  });
  expect(importacao.statusCode).toBe(201);
  const l = await criarConta("usuario", a.empresaNome);
  await configurada(l.usuarioId);
  await darPermissao(a.empresaId, l.usuarioId, "pessoas_visualizar");
  leitor = (await entrar(app, l.email, l.senha)).cookie;
  const s = await criarConta("usuario", a.empresaNome);
  await configurada(s.usuarioId);
  semAcesso = (await entrar(app, s.email, s.senha)).cookie;
  const o = await criarConta("administrador");
  outraEmpresa = (await entrar(app, o.email, o.senha)).cookie;
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

async function configurada(usuarioId: string) {
  await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [usuarioId]);
}
async function darPermissao(empresa: string, usuarioId: string, chave: string) {
  const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, $2) RETURNING id`, [
    empresa,
    `Teste ${usuarioId}`
  ]);
  await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, $2)`, [rows[0]!.id, chave]);
  await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [usuarioId, rows[0]!.id]);
}

type Resposta = ColaboradoresResposta & C.CompletoResposta & { id?: string };
const pedir = async (cookie: string, method: "GET" | "POST" | "PUT", url: string, payload?: unknown) => {
  const r = await app.inject({ method, url, headers: comSessao(cookie), ...(payload ? { payload } : {}) });
  return { status: r.statusCode, corpo: r.json<{ data: Resposta; error?: { code: string; message: string; details?: { id?: string; nome?: string } } }>() };
};
const completo = (cpf: string, extra: { dependentes?: unknown[] } = {}) => ({
  pessoais: {
    nomeCompleto: "Bruna Teste Fictícia",
    cpf,
    nascimento: "1996-08-20",
    sexo: "Feminino",
    estadoCivil: "Solteiro(a)",
    racaCor: "Parda",
    nacionalidade: "Brasileira",
    qualNacionalidade: "",
    naturalidade: "Cidade Fictícia",
    ufNascimento: "MG",
    escolaridade: "Ensino médio completo",
    primeiroEmprego: "Não",
    seguroDesemprego: "Não",
    nomeMae: "Maria Mãe Fictícia",
    nomePai: "",
    nomeSocial: ""
  },
  endereco: {
    cep: "36000-000",
    logradouro: "Rua Fictícia",
    numero: "10",
    complemento: "",
    bairro: "Centro",
    municipio: "Cidade Fictícia",
    uf: "MG",
    telefone: "(32) 98888-0002",
    email: "bruna@exemplo.com"
  },
  temDependentes: extra.dependentes?.length ? "Sim" : "Não",
  dependentes: extra.dependentes ?? []
});
const filho = {
  nome: "Caio Filho Fictício",
  nascimento: "2018-02-03",
  parentesco: "Filho(a)",
  sexo: "Masculino",
  estadoCivil: "",
  escolaridade: "",
  nacionalidade: "Brasileira",
  cpf: "",
  impostoRenda: true,
  salarioFamilia: false,
  planoSaude: false,
  auxilioCreche: false
};

describe("cadastro completo", () => {
  let id = "";

  beforeAll(async () => {
    const r = await pedir(admin, "POST", "/api/dp/colaboradores", {
      nome: "Bruna Teste Fictícia",
      cpf: CPF_A,
      whatsapp: "(32) 98888-0002",
      email: "",
      nascimento: "1996-08-02",
      turno: "Tarde",
      postoId: null
    });
    expect(r.status).toBe(201);
    id = r.corpo.data.id!;
  });

  it("sem Completo ainda: devolve vazio", async () => {
    const r = await pedir(admin, "GET", `/api/dp/colaboradores/${id}/completo`);
    expect(r.status).toBe(200);
    expect(r.corpo.data.completo).toBeNull();
  });

  it("grava cifrado, com dependente; o banco só vê o número de dependentes", async () => {
    const r = await pedir(admin, "PUT", `/api/dp/colaboradores/${id}/completo`, { dados: completo(CPF_A, { dependentes: [filho] }), versao: null });
    expect(r.status).toBe(200);
    expect(r.corpo.data.completo).toMatchObject({ colaboradorId: id, dependentes: 1, versao: 1 });
    expect(r.corpo.data.completo?.dados.pessoais).toMatchObject({ nomeMae: "Maria Mãe Fictícia", cpf: CPF_A });
    expect(r.corpo.data.completo?.dados.endereco).toMatchObject({ cep: "36000000", telefone: "32988880002" });
    expect(r.corpo.data.completo?.dados.dependentes[0]).toMatchObject({ nome: "Caio Filho Fictício", impostoRenda: true });
    const { rows } = await pool.query(`SELECT * FROM colaborador_completo WHERE colaborador_id = $1`, [id]);
    const cru = JSON.stringify(rows[0]);
    for (const segredo of [CPF_A, "Maria Mãe", "Rua Fictícia", "Caio Filho"]) expect(cru).not.toContain(segredo);
    expect(rows[0].dependentes).toBe(1);
  });

  it("o nascimento do Completo passa a valer para a pessoa", async () => {
    const l = (await pedir(admin, "GET", "/api/dp/colaboradores")).corpo.data;
    expect(l.colaboradores.find((c) => c.id === id)?.contato?.nascimento).toBe("1996-08-20");
  });

  it("edita com a versão lida e recusa versão velha ou o primeiro de novo", async () => {
    const ok = await pedir(admin, "PUT", `/api/dp/colaboradores/${id}/completo`, { dados: completo(CPF_A), versao: 1 });
    expect(ok.status).toBe(200);
    expect(ok.corpo.data.completo).toMatchObject({ dependentes: 0, versao: 2 });
    for (const versao of [1, null]) {
      const r = await pedir(admin, "PUT", `/api/dp/colaboradores/${id}/completo`, { dados: completo(CPF_A), versao });
      expect(r.status).toBe(409);
      expect(r.corpo.error?.code).toBe("COMPLETO_VERSAO");
    }
  });

  it("recusa CPF de outra pessoa, campo obrigatório vazio e dependente com 'não tem dependentes'", async () => {
    const outro = await pedir(admin, "PUT", `/api/dp/colaboradores/${id}/completo`, { dados: completo(CPF_B), versao: 2 });
    expect(outro.status).toBe(400);
    expect(outro.corpo.error?.code).toBe("COMPLETO_CPF_DIFERENTE");
    const semMae = completo(CPF_A);
    semMae.pessoais.nomeMae = " ";
    expect((await pedir(admin, "PUT", `/api/dp/colaboradores/${id}/completo`, { dados: semMae, versao: 2 })).status).toBe(400);
    const errado = { ...completo(CPF_A, { dependentes: [filho] }), temDependentes: "Não" };
    expect((await pedir(admin, "PUT", `/api/dp/colaboradores/${id}/completo`, { dados: errado, versao: 2 })).status).toBe(400);
  });

  it("só quem edita pessoas lê e grava; outra empresa não acha", async () => {
    for (const cookie of [leitor, semAcesso]) {
      expect((await pedir(cookie, "GET", `/api/dp/colaboradores/${id}/completo`)).status).toBe(403);
      expect((await pedir(cookie, "PUT", `/api/dp/colaboradores/${id}/completo`, { dados: completo(CPF_A), versao: 2 })).status).toBe(403);
    }
    expect((await pedir(outraEmpresa, "GET", `/api/dp/colaboradores/${id}/completo`)).status).toBe(404);
  });

  it("promoção pelo CPF: sem pessoa escolhida, o CPF que já existe diz quem é (sem duplicar)", async () => {
    const r = await pedir(admin, "POST", "/api/dp/colaboradores/completo", { dados: completo(CPF_A) });
    expect(r.status).toBe(409);
    expect(r.corpo.error?.code).toBe("COLABORADOR_CPF_REPETIDO");
    expect(r.corpo.error?.details).toMatchObject({ id, nome: "Bruna Teste Fictícia" });
  });

  it("CPF novo sem pessoa escolhida: cria o candidato e grava o Completo nele", async () => {
    const r = await pedir(admin, "POST", "/api/dp/colaboradores/completo", { dados: completo(CPF_C) });
    expect(r.status).toBe(201);
    const novo = r.corpo.data.id!;
    expect(r.corpo.data.completo).toMatchObject({ colaboradorId: novo, versao: 1 });
    const l = (await pedir(admin, "GET", "/api/dp/colaboradores")).corpo.data;
    expect(l.colaboradores.find((c) => c.id === novo)).toMatchObject({ situacao: "candidato", turno: null, posto: null, cpf: CPF_C });
  });

  it("registra quem gravou, sem dado pessoal aberto na auditoria", async () => {
    const { rows } = await pool.query(`SELECT acao, depois FROM auditoria WHERE entidade = 'colaborador_completo'`);
    expect(rows.length).toBeGreaterThanOrEqual(3);
    const cru = JSON.stringify(rows);
    for (const segredo of [CPF_A, CPF_C, "Maria Mãe"]) expect(cru).not.toContain(segredo);
  });
});
