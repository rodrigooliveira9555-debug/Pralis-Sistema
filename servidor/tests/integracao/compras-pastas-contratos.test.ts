import { randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Pastas de contratos (migração para React, 22/12/2026): só leitura, montadas na hora a partir dos cadastros. Dados 100% fictícios.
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
const chamar = (cookie: string, method: "GET" | "POST", url: string, payload?: unknown) =>
  app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
async function empresa(compras: Record<string, unknown>) {
  const conta = await criarConta("administrador");
  const { cookie } = await entrar(app, conta.email, conta.senha);
  const imp = await chamar(cookie, "POST", "/documentos/importacao", { itens: [{ chave: "cicluz-compras-v1", valor: JSON.stringify(compras) }] });
  expect(imp.statusCode, imp.body).toBeLessThan(300);
  return { cookie, conta };
}
async function pessoa(adm: string, permissoes: string[]) {
  const nome = "Cargo " + randomBytes(4).toString("hex");
  const cargo = (await chamar(adm, "POST", "/cargos-acesso", { nome, permissoes })).json().data;
  const email = randomBytes(6).toString("hex") + "@teste.local";
  const r = await chamar(adm, "POST", "/usuarios", { nome, email, papel: "usuario", senha: "senha-inicial-123", cargos: [cargo.id] });
  expect(r.statusCode, r.body).toBe(201);
  return (await entrar(app, email, "senha-inicial-123")).cookie;
}
const CPF = "529.982.247-25";
const contrato = { tem: true, contratanteEmpresaId: "emp-matriz", inicio: "2026-01-10", atividadesIncluidas: [{ id: "a", texto: "Entrega diária" }] };
const compras = {
  empresas: [{ id: "emp-matriz", vinculo: "matriz", cnpj: "11.222.333/0001-81", razaoSocial: "Padaria Teste Ltda", nomeFantasia: "Padaria Teste", responsaveis: [{ id: "r1", cargo: "procurador", nome: "Pessoa Assinante Teste", cpf: CPF }] }],
  fornecedores: [
    { id: "f1", nome: "Moinho Teste", documento: "11.444.777/0001-61", situacao: "ativo", categorias: ["produto"], contrato },
    { id: "f2", nome: "Limpeza Teste", documento: "11.444.777/0001-61", situacao: "inativo", categorias: ["servico"], contrato: { ...contrato, inicio: "" } },
    { id: "f3", nome: "Antigo Teste", documento: "11.444.777/0001-61", contrato },
    { id: "f4", nome: "Sem Contrato Teste", categorias: ["produto"], contrato: { tem: false } }
  ]
};

describe("pastas de contratos de fornecedores", () => {
  it("cada pasta com a sua categoria; sem categoria nas duas; incompleto não gera documento", async () => {
    const { cookie } = await empresa(compras);
    const nomes = async (p: string) => (await chamar(cookie, "GET", "/contratos/" + p)).json().data.contratos.map((x: { nome: string; estado: string }) => [x.nome, x.estado]);
    expect(await nomes("mer-fornecedores")).toEqual([["Antigo Teste", "Completo"], ["Moinho Teste", "Completo"]]);
    expect(await nomes("des-fornecedores")).toEqual([["Antigo Teste", "Completo"], ["Limpeza Teste", "Incompleto"]]);
    const falta = await chamar(cookie, "GET", "/contratos/des-fornecedores/f2");
    expect(falta.statusCode).toBe(409);
    expect(falta.json().title).toBe("O documento só é gerado com o contrato completo. Falta: início da vigência.");
    expect((await chamar(cookie, "GET", "/contratos/des-fornecedores/f1")).statusCode).toBe(404); // é da outra pasta
    expect((await chamar(cookie, "GET", "/contratos/outra")).statusCode).toBe(400);
  });
  it("o assinante da empresa entra com CPF só para quem vê os dados pessoais, antes e depois da cópia cifrada", async () => {
    const { cookie } = await empresa(compras);
    const compra = await pessoa(cookie, ["compras_visualizar"]);
    const documento = async (c: string) => (await chamar(c, "GET", "/contratos/mer-fornecedores/f1")).body;
    for (const copiar of [false, true]) {
      if (copiar) expect((await chamar(cookie, "GET", "/empresas")).statusCode).toBe(200);
      expect(await documento(cookie)).toContain("CPF " + CPF);
      const semDados = await documento(compra);
      expect(semDados).toContain("Pessoa Assinante Teste");
      expect(semDados).not.toContain(CPF);
    }
  });
  it("sem permissão de Compras não vê a pasta; outra empresa não abre o contrato", async () => {
    const { cookie } = await empresa(compras);
    const fora = await pessoa(cookie, ["clientes_visualizar"]);
    expect((await chamar(fora, "GET", "/contratos/mer-fornecedores")).statusCode).toBe(403);
    expect((await chamar(fora, "GET", "/contratos/mer-fornecedores/f1")).statusCode).toBe(403);
    const outra = await empresa({ fornecedores: [] });
    expect((await chamar(outra.cookie, "GET", "/contratos/mer-fornecedores/f1")).statusCode).toBe(404);
  });
});

describe("pasta de contratos de clientes", () => {
  it("abre para o administrador; sem a liberação aparece como dados ocultos e não abre", async () => {
    const { cookie, conta } = await empresa(compras);
    const { pool } = await import("../../api/src/banco/conexao.ts");
    const { cifrar, hashBusca } = await import("../../api/src/cripto/dados-pessoais.ts");
    const { chavesDadosPessoais } = await import("../../api/src/cripto/chaves.ts");
    const chaves = chavesDadosPessoais();
    await pool.query(
      `INSERT INTO clientes (empresa_id, id, tipo_pessoa, cadastro, nome_exibicao, nome, cpf_cifrado, cpf_hash, contrato, criado_por, atualizado_por) VALUES ($1, 'cl-1', 'fisica', 'completo', 'Cliente Teste', 'Cliente Teste', $2, $3, $4, $5, $5)`,
      [conta.empresaId, cifrar(chaves, CPF, "clientes.cpf"), hashBusca(chaves, "cpf", CPF), JSON.stringify({ tem: true, temDocumento: true, contratadaEmpresaId: "emp-matriz", inicio: "2026-02-01", atividadesIncluidas: [{ id: "a", texto: "Pães" }] }), conta.usuarioId]
    );
    const doc = await chamar(cookie, "GET", "/contratos/vnd-clientes/cl-1");
    expect(doc.statusCode, doc.body).toBe(200);
    expect(doc.json().data.secoes[0]).toEqual(["1. Contratante", expect.arrayContaining([["CPF", CPF]])]);
    const vende = await pessoa(cookie, ["clientes_visualizar"]);
    const lista = await chamar(vende, "GET", "/contratos/vnd-clientes");
    expect(lista.json().data.contratos).toMatchObject([{ nome: "Cliente Teste", estado: "Dados ocultos" }]);
    expect(lista.body).not.toContain("529");
    expect((await chamar(vende, "GET", "/contratos/vnd-clientes/cl-1")).statusCode).toBe(403);
  });
});
