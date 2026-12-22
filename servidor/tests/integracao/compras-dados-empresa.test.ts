import { randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Dados da Empresa (migração para React, 22/12/2026; migration 0100): as empresas continuam no documento do Compras e os dados pessoais
// dos assinantes vão cifrados para empresa_responsaveis. Dados 100% fictícios (CPF de teste gerado, nomes inventados).
process.env["DADOS_PESSOAIS_CHAVE"] = randomBytes(32).toString("base64");

let app: FastifyInstance;
beforeAll(async () => {
  app = await criarApp();
});
afterAll(async () => {
  await app.close();
  const { pool } = await import("../../api/src/banco/conexao.ts");
  await pool.end();
});

type Metodo = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
const chamar = (cookie: string, method: Metodo, url: string, payload?: unknown) =>
  app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
async function empresa(documentos: Record<string, unknown> = {}) {
  const conta = await criarConta("administrador");
  const { cookie } = await entrar(app, conta.email, conta.senha);
  const itens = Object.entries(documentos).map(([chave, v]) => ({ chave, valor: JSON.stringify(v) }));
  if (itens.length) {
    const imp = await chamar(cookie, "POST", "/documentos/importacao", { itens });
    expect(imp.statusCode, imp.body).toBeLessThan(300);
  }
  return { cookie, conta };
}
/** Uma pessoa da mesma empresa, com um cargo de acesso só com as permissões dadas. */
async function pessoaComCargo(admCookie: string, nome: string, permissoes: string[]) {
  const cargo = (await chamar(admCookie, "POST", "/cargos-acesso", { nome, permissoes })).json().data;
  const email = `${randomBytes(6).toString("hex")}@teste.local`;
  const criada = await chamar(admCookie, "POST", "/usuarios", { nome, email, papel: "usuario", senha: "senha-inicial-123", cargos: [cargo.id] });
  expect(criada.statusCode, criada.body).toBe(201);
  return (await entrar(app, email, "senha-inicial-123")).cookie;
}
const docCompras = async (cookie: string) =>
  JSON.parse((await chamar(cookie, "GET", "/documentos?chaves=cicluz-compras-v1")).json().data.documentos[0].valor) as Record<string, unknown>;
const ENDERECO = { cep: "01001-000", logradouro: "Rua Teste", numero: "10", complemento: "Sala 1", bairro: "Centro", cidade: "São Paulo", uf: "SP" };
// CPF de teste (dígitos verificadores válidos, número inventado).
const CPF = "529.982.247-25";
const ASSINANTE = {
  id: "resp-1",
  cargo: "socio-proprietario",
  nome: "Pessoa Assinante Teste",
  cpf: CPF,
  rg: "MG-00.000.001",
  rgOrgao: "SSP/MG",
  estadoCivil: "casado",
  profissao: "Empresária",
  whatsapp: "(31) 99999-0000",
  email: "assinante@exemplo.test",
  nascimento: "1980-05-10",
  endereco: ENDERECO
};
const MATRIZ = { id: "emp-matriz", vinculo: "matriz", situacao: "ativo", cnpj: "11.222.333/0001-81", razaoSocial: "Padaria Teste Ltda", nomeFantasia: "Padaria Teste", regimeTributario: "simples", endereco: ENDERECO };

describe("Dados da Empresa: a cópia dos dados pessoais para o servidor", () => {
  it("copia cifrado, deixa no documento só id, cargo e nome, guarda o original e não copia duas vezes", async () => {
    const { cookie } = await empresa({ "cicluz-compras-v1": { produtos: [], empresas: [{ ...MATRIZ, responsaveis: [ASSINANTE] }] } });
    const r = await chamar(cookie, "GET", "/empresas");
    expect(r.statusCode, r.body).toBe(200);
    const d = r.json().data;
    expect(d.podeVerDadosPessoais).toBe(true);
    expect(d.copiaPendente).toBe(false);
    expect(d.empresas[0].responsaveis[0]).toMatchObject({ id: "resp-1", nome: "Pessoa Assinante Teste", cpf: CPF, rg: "MG-00.000.001", email: "assinante@exemplo.test", endereco: ENDERECO });
    const doc = await docCompras(cookie);
    expect((doc["empresas"] as { responsaveis: unknown[] }[])[0]!.responsaveis).toEqual([{ id: "resp-1", cargo: "socio-proprietario", nome: "Pessoa Assinante Teste" }]);
    expect(JSON.stringify(doc)).not.toContain("529.982");
    expect((doc["migracoes"] as Record<string, unknown>)["empresaAssinantesServidor"]).toBeTruthy();
    expect(Array.isArray(doc["produtos"])).toBe(true);
    const { pool } = await import("../../api/src/banco/conexao.ts");
    const linhas = (await pool.query(`SELECT * FROM empresa_responsaveis WHERE unidade_id = 'emp-matriz' AND id = 'resp-1'`)).rows;
    const minha = linhas.find((l) => l.cpf_cifrado) as { cpf_cifrado: string; cpf_hash: string; original_cifrado: string };
    expect(minha.cpf_cifrado.startsWith("v1:")).toBe(true);
    expect(minha.cpf_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(minha.original_cifrado.startsWith("v1:")).toBe(true);
    expect(JSON.stringify(minha)).not.toContain("52998224725");
    expect(JSON.stringify(minha)).not.toContain("assinante@exemplo");
    // Segunda leitura: nada a copiar, o mesmo resultado.
    expect((await chamar(cookie, "GET", "/empresas")).json().data.empresas[0].responsaveis[0].cpf).toBe(CPF);
  });

  it("a ficha única de antes (dados.empresa, com um responsável só) vira a Matriz na lista, sem perder nada", async () => {
    const antiga = { situacao: "ativo", cnpj: MATRIZ.cnpj, razaoSocial: MATRIZ.razaoSocial, nomeFantasia: MATRIZ.nomeFantasia, regimeTributario: "simples", endereco: ENDERECO };
    const { cookie } = await empresa({ "cicluz-compras-v1": { empresa: { ...antiga, responsavel: { ...ASSINANTE, id: "resp-antigo" } } } });
    const d = (await chamar(cookie, "GET", "/empresas")).json().data;
    expect(d.empresas).toHaveLength(1);
    expect(d.empresas[0]).toMatchObject({ id: "emp-matriz", vinculo: "matriz", cnpj: MATRIZ.cnpj });
    expect(d.empresas[0].responsaveis[0]).toMatchObject({ id: "resp-antigo", cpf: CPF, profissao: "Empresária" });
    const doc = await docCompras(cookie);
    expect(doc["empresa"]).toBeUndefined();
    expect(Array.isArray(doc["empresas"])).toBe(true);
  });
});

describe("Dados da Empresa: gravar e excluir", () => {
  it("cria a Matriz, depois uma filial com os assinantes da Matriz; confere CNPJ repetido e as regras de antes", async () => {
    const { cookie } = await empresa({ "cicluz-compras-v1": { produtos: [] } });
    const nova = await chamar(cookie, "POST", "/empresas", { ...MATRIZ, vinculo: "", responsaveis: [ASSINANTE] });
    expect(nova.statusCode, nova.body).toBe(200);
    const d = nova.json().data;
    expect(d.empresas[0]).toMatchObject({ vinculo: "matriz", nomeFantasia: "Padaria Teste" });
    expect(d.empresas[0].responsaveis[0].cpf).toBe(CPF);
    const idMatriz = d.empresas[0].id as string;
    const semComplemento = await chamar(cookie, "POST", "/empresas", { ...MATRIZ, cnpj: "11.444.777/0001-61", vinculo: "filial", endereco: { ...ENDERECO, complemento: "" } });
    expect(semComplemento.statusCode).toBe(400);
    expect(semComplemento.json().title).toBe("Informe o complemento.");
    expect(semComplemento.json().details).toEqual({ etapa: 0 });
    const repetido = await chamar(cookie, "POST", "/empresas", { ...MATRIZ, vinculo: "filial" });
    expect(repetido.json().title).toBe("Já existe uma empresa cadastrada com este CNPJ.");
    const cpfRuim = await chamar(cookie, "POST", "/empresas", { ...MATRIZ, cnpj: "11.444.777/0001-61", vinculo: "filial", responsaveis: [{ ...ASSINANTE, id: "r9", cpf: "111.111.111-11" }] });
    expect(cpfRuim.json().title).toBe("CPF do responsável 1 inválido.");
    expect(cpfRuim.json().details).toEqual({ etapa: 1 });
    const filial = await chamar(cookie, "POST", "/empresas", { ...MATRIZ, cnpj: "11.444.777/0001-61", nomeFantasia: "Padaria Teste Filial", vinculo: "filial", responsaveisDaMatriz: true, responsaveis: [ASSINANTE] });
    expect(filial.statusCode, filial.body).toBe(200);
    const f = filial.json().data.empresas.find((x: { vinculo: string }) => x.vinculo === "filial");
    expect(f.responsaveisDaMatriz).toBe(true);
    expect(f.responsaveis).toEqual([]); // usa os da Matriz: nada é guardado na filial
    // A Matriz só sai depois das outras.
    const semMatriz = await chamar(cookie, "DELETE", "/empresas/" + idMatriz);
    expect(semMatriz.statusCode).toBe(409);
    expect(semMatriz.json().title).toMatch(/A Matriz só pode ser excluída depois das outras/);
  });

  it("empresa em contrato de fornecedor não sai; tirar um assinante tira ele da ficha e guarda a linha cifrada, marcada", async () => {
    const { cookie } = await empresa({
      "cicluz-compras-v1": {
        empresas: [{ ...MATRIZ, responsaveis: [ASSINANTE, { ...ASSINANTE, id: "resp-2", nome: "Outra Pessoa Teste", cpf: "" }] }],
        fornecedores: [{ id: "f1", nome: "Fornecedor Teste", contrato: { tem: true, contratanteEmpresaId: "emp-matriz" } }]
      }
    });
    const ex = await chamar(cookie, "DELETE", "/empresas/emp-matriz");
    expect(ex.statusCode).toBe(409);
    expect(ex.json().title).toBe("Esta empresa está em 1 contrato de fornecedor. Troque a empresa nesses contratos antes de excluir, ou deixe-a inativa.");
    const d = (await chamar(cookie, "GET", "/empresas")).json().data;
    const so1 = await chamar(cookie, "PUT", "/empresas/emp-matriz", { ...d.empresas[0], responsaveis: [d.empresas[0].responsaveis[0]] });
    expect(so1.statusCode, so1.body).toBe(200);
    const { pool } = await import("../../api/src/banco/conexao.ts");
    const alvo = (await pool.query(`SELECT count(*)::int AS n FROM empresa_responsaveis WHERE unidade_id = 'emp-matriz' AND id = 'resp-2' AND removido_em IS NOT NULL AND original_cifrado IS NOT NULL`)).rows[0].n;
    expect(alvo).toBeGreaterThan(0);
    expect(so1.json().data.empresas[0].responsaveis).toHaveLength(1);
  });
});

describe("Dados da Empresa: quem vê os dados pessoais", () => {
  it("quem grava no Compras sem a liberação vê e muda a empresa, mas não vê nem troca os dados pessoais", async () => {
    const adm = await empresa({ "cicluz-compras-v1": { produtos: [], empresas: [{ ...MATRIZ, responsaveis: [ASSINANTE] }] } });
    expect((await chamar(adm.cookie, "GET", "/empresas")).statusCode).toBe(200); // faz a cópia
    const cookie = await pessoaComCargo(adm.cookie, "Compras teste", ["compras_solicitar"]);
    const d = (await chamar(cookie, "GET", "/empresas")).json().data;
    expect(d.podeVerDadosPessoais).toBe(false);
    expect(d.podeEditar).toBe(true);
    expect(d.empresas[0].responsaveis[0]).toMatchObject({ id: "resp-1", nome: "Pessoa Assinante Teste", cpf: "", rg: "", email: "" });
    // Grava trocando o nome fantasia e "apagando" o CPF que não vê: o CPF guardado continua.
    const g = await chamar(cookie, "PUT", "/empresas/emp-matriz", { ...d.empresas[0], nomeFantasia: "Padaria Teste Nova", responsaveis: [{ ...d.empresas[0].responsaveis[0], cpf: "390.533.447-05" }] });
    expect(g.statusCode, g.body).toBe(200);
    const visto = (await chamar(adm.cookie, "GET", "/empresas")).json().data.empresas[0];
    expect(visto.nomeFantasia).toBe("Padaria Teste Nova");
    expect(visto.responsaveis[0]).toMatchObject({ cpf: CPF, rg: "MG-00.000.001", email: "assinante@exemplo.test" });
  });

  it("quem só vê compras lê sem os dados pessoais e não grava", async () => {
    const adm = await empresa({ "cicluz-compras-v1": { produtos: [], empresas: [{ ...MATRIZ, responsaveis: [ASSINANTE] }] } });
    const cookie = await pessoaComCargo(adm.cookie, "Só ver teste", ["compras_visualizar"]);
    // A cópia não roda para quem só lê: o documento segue como estava e a resposta vem sem os dados pessoais.
    const d = (await chamar(cookie, "GET", "/empresas")).json().data;
    expect(d.podeEditar).toBe(false);
    expect(d.empresas[0].responsaveis[0].cpf).toBe("");
    expect((await chamar(cookie, "POST", "/empresas", { ...MATRIZ, cnpj: "11.444.777/0001-61" })).statusCode).toBe(403);
  });
});

describe("Dados da Empresa: revisão do PR (nada se perde, chave conferida, quem não vê não estraga)", () => {
  const tabela = async (sql: string) => {
    const { pool } = await import("../../api/src/banco/conexao.ts");
    return (await pool.query(sql)).rows as Record<string, unknown>[];
  };
  const comChave = async (chave: string | undefined, fazer: () => Promise<void>) => {
    const { env } = await import("../../api/src/env.ts");
    const { esquecerChave } = await import("../../api/src/cripto/chaves.ts");
    const antes = env.DADOS_PESSOAIS_CHAVE;
    (env as { DADOS_PESSOAIS_CHAVE?: string | undefined }).DADOS_PESSOAIS_CHAVE = chave;
    esquecerChave();
    try {
      await fazer();
    } finally {
      (env as { DADOS_PESSOAIS_CHAVE?: string | undefined }).DADOS_PESSOAIS_CHAVE = antes;
      esquecerChave();
    }
  };

  it("ficha antiga sem CNPJ, ou ao lado da lista nova: sai do documento e fica guardada cifrada", async () => {
    const antes = (await tabela("SELECT id FROM empresa_responsaveis WHERE unidade_id = 'ficha-antiga'")).length;
    const semCnpj = await empresa({ "cicluz-compras-v1": { produtos: [], empresa: { razaoSocial: "Sem CNPJ Teste", responsavel: ASSINANTE } } });
    expect((await chamar(semCnpj.cookie, "GET", "/empresas")).json().data.empresas).toEqual([]);
    const doisJeitos = await empresa({ "cicluz-compras-v1": { produtos: [], empresa: { cnpj: MATRIZ.cnpj, responsavel: ASSINANTE }, empresas: [{ ...MATRIZ, responsaveis: [] }] } });
    expect((await chamar(doisJeitos.cookie, "GET", "/empresas")).json().data.empresas).toHaveLength(1);
    for (const c of [semCnpj.cookie, doisJeitos.cookie]) expect(JSON.stringify(await docCompras(c))).not.toContain("529.982");
    const linhas = await tabela("SELECT original_cifrado, removido_em FROM empresa_responsaveis WHERE unidade_id = 'ficha-antiga'");
    expect(linhas.length - antes).toBe(2);
    const { decifrar } = await import("../../api/src/cripto/dados-pessoais.ts");
    const { chavesDadosPessoais } = await import("../../api/src/cripto/chaves.ts");
    const abertos = linhas.map((l) => decifrar(chavesDadosPessoais(), String(l["original_cifrado"]), "empresa_responsaveis.original"));
    expect(abertos.some((x) => x.includes("Sem CNPJ Teste") && x.includes(CPF))).toBe(true);
    expect(linhas.every((l) => l["removido_em"])).toBe(true);
  });

  it("dado antigo fora do limite não trava a cópia", async () => {
    const nome = "Nome Muito Comprido ".repeat(12).trim();
    const { cookie } = await empresa({ "cicluz-compras-v1": { produtos: [], empresas: [{ ...MATRIZ, id: "", responsaveis: [{ ...ASSINANTE, nome }, { ...ASSINANTE, nome: "Mesmo id Teste" }, { ...ASSINANTE, id: "x".repeat(120), nome: "Id longo Teste" }] }] } });
    const r = await chamar(cookie, "GET", "/empresas");
    expect(r.statusCode, r.body).toBe(200);
    const resp = r.json().data.empresas[0].responsaveis as { id: string; nome: string; cpf: string }[];
    expect(resp.map((x) => x.nome)).toEqual([nome, "Mesmo id Teste", "Id longo Teste"]);
    expect(resp.every((x) => x.cpf === CPF)).toBe(true);
    expect(new Set(resp.map((x) => x.id)).size).toBe(3);
  });

  it("sem a chave: avisa e não copia; com a chave trocada: 503 claro, e nada novo é cifrado com ela", async () => {
    const copiada = await empresa({ "cicluz-compras-v1": { produtos: [], empresas: [{ ...MATRIZ, responsaveis: [ASSINANTE] }] } });
    expect((await chamar(copiada.cookie, "GET", "/empresas")).statusCode).toBe(200);
    const nova = await empresa({ "cicluz-compras-v1": { produtos: [], empresas: [{ ...MATRIZ, responsaveis: [ASSINANTE] }] } });
    await comChave(undefined, async () => {
      expect((await chamar(copiada.cookie, "GET", "/empresas")).json().data).toMatchObject({ semChave: true });
      const d = (await chamar(nova.cookie, "GET", "/empresas")).json().data;
      expect(d).toMatchObject({ copiaPendente: true, semChave: false });
      expect(d.empresas[0].responsaveis[0].cpf).toBe(CPF); // continua no documento, como estava
    });
    await comChave(randomBytes(32).toString("base64"), async () => {
      const lida = await chamar(copiada.cookie, "GET", "/empresas");
      expect(lida.statusCode).toBe(503);
      expect(lida.json().code).toBe("DADOS_PESSOAIS_CHAVE_ERRADA");
      const g = await chamar(copiada.cookie, "POST", "/empresas", { ...MATRIZ, cnpj: "11.444.777/0001-61", vinculo: "filial", responsaveisDaMatriz: true });
      expect(g.statusCode).toBe(503);
    });
    expect((await chamar(copiada.cookie, "GET", "/empresas")).json().data.empresas[0].responsaveis[0].cpf).toBe(CPF);
  });

  it("excluir com a cópia pendente: antes guarda cifrados os dados da excluída e a ficha antiga; sem a chave, recusa e nada muda", async () => {
    const doc = {
      produtos: [],
      empresa: { razaoSocial: "Ficha Antiga Teste", responsavel: { ...ASSINANTE, id: "resp-ficha" } },
      empresas: [{ ...MATRIZ, responsaveis: [ASSINANTE] }, { ...MATRIZ, id: "emp-sai", vinculo: "filial", cnpj: "11.444.777/0001-61", responsaveis: [{ ...ASSINANTE, id: "resp-sai", nome: "Assinante da Filial Teste" }] }]
    };
    const { cookie } = await empresa({ "cicluz-compras-v1": doc });
    // Ninguém abriu a tela: a cópia não rodou. Sem a chave, a exclusão é recusada e o documento fica igual.
    await comChave(undefined, async () => {
      expect((await chamar(cookie, "DELETE", "/empresas/emp-sai")).statusCode).toBe(503);
    });
    expect(await docCompras(cookie)).toEqual(doc);

    const ex = await chamar(cookie, "DELETE", "/empresas/emp-sai");
    expect(ex.statusCode, ex.body).toBe(200);
    expect(ex.json().data.empresas.map((x: { id: string }) => x.id)).toEqual(["emp-matriz"]);
    expect(ex.json().data.empresas[0].responsaveis[0].cpf).toBe(CPF);
    const depois = await docCompras(cookie);
    expect(depois["empresa"]).toBeUndefined();
    expect(JSON.stringify(depois)).not.toContain("529.982");
    const linhas = (await tabela("SELECT empresa_id, unidade_id, id, original_cifrado, removido_em FROM empresa_responsaveis")).filter((l, _i, todas) => l["empresa_id"] === todas.find((y) => y["unidade_id"] === "emp-sai")?.["empresa_id"]);
    const { decifrar } = await import("../../api/src/cripto/dados-pessoais.ts");
    const { chavesDadosPessoais } = await import("../../api/src/cripto/chaves.ts");
    const original = (unidade: string) => {
      const l = linhas.find((y) => y["unidade_id"] === unidade)!;
      return { removido: Boolean(l["removido_em"]), ...(JSON.parse(decifrar(chavesDadosPessoais(), String(l["original_cifrado"]), "empresa_responsaveis.original")) as object) };
    };
    expect(linhas).toHaveLength(3);
    expect(original("emp-sai")).toEqual({ removido: true, ...doc.empresas[1]!.responsaveis[0]! });
    expect(original("ficha-antiga")).toEqual({ removido: true, ...doc.empresa });
    expect(original("emp-matriz")).toEqual({ removido: false, ...ASSINANTE });
    // Com a chave trocada, também recusa.
    await comChave(randomBytes(32).toString("base64"), async () => {
      expect((await chamar(cookie, "DELETE", "/empresas/emp-matriz")).statusCode).toBe(503);
    });
    expect(await docCompras(cookie)).toEqual(depois);
  });

  it("quem não vê os dados não troca o nome nem tira o assinante, mas põe um novo só com cargo e nome", async () => {
    const adm = await empresa({ "cicluz-compras-v1": { produtos: [], empresas: [{ ...MATRIZ, responsaveis: [ASSINANTE] }] } });
    await chamar(adm.cookie, "GET", "/empresas");
    const cookie = await pessoaComCargo(adm.cookie, "Compras protegida", ["compras_solicitar"]);
    const x = (await chamar(cookie, "GET", "/empresas")).json().data.empresas[0];
    const nome = await chamar(cookie, "PUT", "/empresas/emp-matriz", { ...x, responsaveis: [{ ...x.responsaveis[0], nome: "Outro Nome Teste" }] });
    expect(nome.statusCode).toBe(403);
    expect((await chamar(cookie, "PUT", "/empresas/emp-matriz", { ...x, responsaveis: [] })).statusCode).toBe(403);
    const maisUm = await chamar(cookie, "PUT", "/empresas/emp-matriz", { ...x, responsaveis: [x.responsaveis[0], { id: "resp-novo", cargo: "procurador", nome: "Pessoa Nova Teste" }] });
    expect(maisUm.statusCode, maisUm.body).toBe(200);
    const visto = (await chamar(adm.cookie, "GET", "/empresas")).json().data.empresas[0].responsaveis;
    expect(visto.map((r: { nome: string; cpf: string }) => [r.nome, r.cpf])).toEqual([["Pessoa Assinante Teste", CPF], ["Pessoa Nova Teste", ""]]);
  });

  it("duas pessoas editando: a segunda é avisada; a resposta não fica em cache; uma empresa não vê a outra", async () => {
    const { cookie } = await empresa({ "cicluz-compras-v1": { produtos: [], empresas: [{ ...MATRIZ, responsaveis: [ASSINANTE] }] } });
    const lida = await chamar(cookie, "GET", "/empresas");
    expect(lida.headers["cache-control"]).toBe("no-store");
    const x = lida.json().data.empresas[0];
    const um = await chamar(cookie, "PUT", "/empresas/emp-matriz", { ...x, nomeFantasia: "Primeira", lidoEm: x.atualizadoEm ?? "" });
    expect(um.statusCode, um.body).toBe(200);
    const dois = await chamar(cookie, "PUT", "/empresas/emp-matriz", { ...x, nomeFantasia: "Segunda", lidoEm: x.atualizadoEm ?? "" });
    expect(dois.statusCode).toBe(409);
    expect(dois.json().code).toBe("EMPRESA_MUDOU");
    const outra = await empresa({ "cicluz-compras-v1": { produtos: [] } });
    expect((await chamar(outra.cookie, "GET", "/empresas")).json().data.empresas).toEqual([]);
  });
});
