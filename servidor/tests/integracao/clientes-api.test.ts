import { randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import type pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// API de VND - Clientes (P-71) com o ajuste do Rodrigo de 13/12/2026: ver e cadastrar NÃO abrem os dados pessoais; só quem o
// administrador liberou (clientes_dados_pessoais) os recebe. A regra fica no servidor: o teste confere a resposta HTTP e o banco.
// Dados fictícios (CPF de exemplo, de ninguém; e-mails .test).
process.env["DADOS_PESSOAIS_CHAVE"] = randomBytes(32).toString("base64");

let app: FastifyInstance;
let admin: { cookie: string; empresaNome: string };
let cadastra: { cookie: string; usuarioId: string };
let ve: { cookie: string; usuarioId: string };

const CPF = "529.982.247-25";
const pf = {
  id: "cl-teste-1",
  tipoPessoa: "fisica",
  cadastro: "completo",
  nome: "Ana Teste",
  cpf: CPF,
  whatsapp: "(31) 98888-0000",
  email: "ana@exemplo.test",
  nascimento: "1990-08-15",
  aniversario: "08-15",
};

const pedir = (
  cookie: string,
  method: "GET" | "POST" | "PUT",
  url: string,
  payload?: unknown,
) =>
  app.inject({
    method,
    url,
    headers: comSessao(cookie),
    ...(payload === undefined ? {} : { payload: payload as object }),
  });

async function contaComCargo(
  nome: string,
  email: string,
  permissoes: string[],
) {
  const cargo = (
    await pedir(admin.cookie, "POST", "/api/cargos-acesso", {
      nome,
      permissoes,
    })
  ).json().data;
  const criada = await pedir(admin.cookie, "POST", "/api/usuarios", {
    nome,
    email,
    papel: "usuario",
    senha: "senha-inicial-123",
    cargos: [cargo.id],
  });
  expect(criada.statusCode).toBe(201);
  const { cookie } = await entrar(app, email, "senha-inicial-123");
  return { cookie, usuarioId: criada.json().data.id as string };
}

beforeAll(async () => {
  app = await criarApp();
  const conta = await criarConta("administrador");
  admin = {
    cookie: (await entrar(app, conta.email, conta.senha)).cookie,
    empresaNome: conta.empresaNome,
  };
  cadastra = await contaComCargo(
    "Atendimento",
    "cadastra.clientes@teste.local",
    ["clientes_visualizar", "clientes_cadastrar"],
  );
  ve = await contaComCargo("Consulta", "ve.clientes@teste.local", [
    "clientes_visualizar",
  ]);
});

afterAll(async () => {
  await app.close();
  const { pool } = await import("../../api/src/banco/conexao.ts");
  await pool.end();
});

describe("API de clientes: dados pessoais só com a permissão (Rodrigo, 13/12/2026)", () => {
  it("quem cadastra digita o CPF, mas a resposta já volta sem os dados pessoais", async () => {
    const r = await pedir(cadastra.cookie, "POST", "/api/clientes", pf);
    expect(r.statusCode).toBe(201);
    const corpo = r.json().data;
    expect(corpo.podeVerDadosPessoais).toBe(false);
    expect(corpo.cliente).not.toHaveProperty("cpf");
    expect(corpo.cliente).not.toHaveProperty("whatsapp");
    expect(corpo.cliente).not.toHaveProperty("email");
    expect(corpo.cliente.nome).toBe("Ana Teste");
    expect(corpo.ocultos).toEqual(
      expect.arrayContaining([
        "cpf",
        "whatsapp",
        "email",
        "nascimento",
        "aniversario",
      ]),
    );
    expect(JSON.stringify(corpo)).not.toContain("529");
  });

  it("no banco, CPF, WhatsApp e e-mail ficam cifrados (nada em claro)", async () => {
    const { pool } = await import("../../api/src/banco/conexao.ts");
    const [linha] = (
      await (pool as pg.Pool).query(
        `SELECT * FROM clientes WHERE id = 'cl-teste-1'`,
      )
    ).rows;
    expect(linha.cpf_cifrado).toMatch(/^v1:/);
    expect(linha.cpf_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(linha)).not.toMatch(/529\.?982|ana@exemplo|98888/);
  });

  it("lista: quem só vê recebe o nome e o e-mail oculto; o administrador recebe o e-mail", async () => {
    const lista = (await pedir(ve.cookie, "GET", "/api/clientes")).json().data;
    expect(lista.podeCadastrar).toBe(false);
    expect(lista.clientes).toContainEqual(
      expect.objectContaining({
        id: "cl-teste-1",
        nome: "Ana Teste",
        email: null,
        emailOculto: true,
      }),
    );
    const doAdmin = (await pedir(admin.cookie, "GET", "/api/clientes")).json()
      .data;
    expect(doAdmin.clientes).toContainEqual(
      expect.objectContaining({
        id: "cl-teste-1",
        email: "ana@exemplo.test",
        emailOculto: false,
      }),
    );
  });

  it("o administrador abre o cliente com os dados pessoais, e a abertura fica registrada (sem os valores)", async () => {
    const r = (
      await pedir(admin.cookie, "GET", "/api/clientes/item/cl-teste-1")
    ).json().data;
    expect(r.cliente.cpf).toBe(CPF);
    expect(r.ocultos).toEqual([]);
    const { pool } = await import("../../api/src/banco/conexao.ts");
    const aud = (
      await (pool as pg.Pool).query(
        `SELECT acao, antes, depois FROM auditoria WHERE entidade = 'cliente' AND entidade_id = 'cl-teste-1' ORDER BY id`,
      )
    ).rows;
    expect(aud.map((a) => a.acao)).toEqual(["criou", "visualizou"]);
    expect(JSON.stringify(aud)).not.toMatch(/529\.?982|ana@exemplo|98888/);
  });

  it("quem cadastra sem a permissão edita o resto sem perder o CPF; mandar campo pessoal (mesmo vazio) é recusado", async () => {
    const aberto = (
      await pedir(cadastra.cookie, "GET", "/api/clientes/item/cl-teste-1")
    ).json().data;
    const tentar = await pedir(
      cadastra.cookie,
      "PUT",
      "/api/clientes/item/cl-teste-1",
      { versao: aberto.versao, cliente: { ...aberto.cliente, cpf: "" } },
    );
    expect([tentar.statusCode, tentar.json().code]).toEqual([
      403,
      "CLIENTE_DADOS_PESSOAIS",
    ]);
    const certo = await pedir(
      cadastra.cookie,
      "PUT",
      "/api/clientes/item/cl-teste-1",
      {
        versao: aberto.versao,
        cliente: { ...aberto.cliente, situacao: "inativo" },
      },
    );
    expect(certo.statusCode).toBe(200);
    const doAdmin = (
      await pedir(admin.cookie, "GET", "/api/clientes/item/cl-teste-1")
    ).json().data;
    expect(doAdmin.cliente).toMatchObject({
      situacao: "inativo",
      cpf: CPF,
      whatsapp: pf.whatsapp,
      email: pf.email,
      nascimento: pf.nascimento,
    });
    // Versão velha: outra pessoa gravou antes.
    const velha = await pedir(
      cadastra.cookie,
      "PUT",
      "/api/clientes/item/cl-teste-1",
      { versao: aberto.versao, cliente: aberto.cliente },
    );
    expect([velha.statusCode, velha.json().code]).toEqual([
      409,
      "CLIENTE_VERSAO",
    ]);
  });

  it("depois que o administrador libera na pessoa, ela passa a ver; quem só vê não cadastra", async () => {
    expect(
      (
        await pedir(
          admin.cookie,
          "PUT",
          `/api/usuarios/${cadastra.usuarioId}/acessos`,
          { excecoes: { clientes_dados_pessoais: true } },
        )
      ).statusCode,
    ).toBe(200);
    const r = (
      await pedir(cadastra.cookie, "GET", "/api/clientes/item/cl-teste-1")
    ).json().data;
    expect(r.cliente.cpf).toBe(CPF);
    const recusa = await pedir(ve.cookie, "POST", "/api/clientes", {
      ...pf,
      id: "cl-teste-2",
    });
    expect(recusa.statusCode).toBe(403);
  });

  it("cliente inválido é recusado com a mensagem da regra; outra empresa não vê", async () => {
    const ruim = await pedir(admin.cookie, "POST", "/api/clientes", {
      ...pf,
      id: "cl-teste-3",
      cpf: "111.111.111-11",
    });
    expect([ruim.statusCode, ruim.json().code]).toEqual([
      400,
      "CLIENTE_INVALIDO",
    ]);
    const outra = await criarConta("administrador");
    const { cookie } = await entrar(app, outra.email, outra.senha);
    expect(
      (await pedir(cookie, "GET", "/api/clientes/item/cl-teste-1")).statusCode,
    ).toBe(404);
  });
});

describe("cópia do aparelho para a tabela (P-71, 6 e 11)", () => {
  it("só o administrador; idempotente; o que não passa fica de quarentena e a cópia não conclui", async () => {
    const lote = [
      { ...pf, id: "cl-ipad-1", nome: "Bruno Teste" },
      {
        id: "cl-ipad-2",
        tipoPessoa: "juridica",
        cadastro: "simples",
        cnpj: "11.222.333/0001-81",
        razaoSocial: "Alfa Teste Ltda",
        nomeFantasia: "Alfa",
      },
      { id: "cl-ipad-3", tipoPessoa: "marciano" },
    ];
    expect(
      (
        await pedir(cadastra.cookie, "POST", "/api/clientes/transferencia", {
          esperados: 3,
          clientes: lote,
        })
      ).statusCode,
    ).toBe(403);
    const r1 = (
      await pedir(admin.cookie, "POST", "/api/clientes/transferencia", {
        esperados: 3,
        clientes: lote,
      })
    ).json().data;
    expect(r1).toEqual({
      situacao: "em_andamento",
      esperados: 3,
      recebidos: 2,
      quarentena: 1,
    });
    const r2 = (
      await pedir(admin.cookie, "POST", "/api/clientes/transferencia", {
        esperados: 3,
        clientes: lote,
      })
    ).json().data;
    expect(r2).toEqual(r1);
    const { pool } = await import("../../api/src/banco/conexao.ts");
    const origem = (
      await (pool as pg.Pool).query(
        `SELECT cliente_id, motivo, detalhe, original_cifrado FROM clientes_origem ORDER BY cliente_id`,
      )
    ).rows;
    expect(origem.map((o) => [o.cliente_id, o.motivo])).toEqual([
      ["cl-ipad-1", "transferencia"],
      ["cl-ipad-2", "transferencia"],
      ["cl-ipad-3", "quarentena"],
    ]);
    expect(JSON.stringify(origem)).not.toMatch(/529\.?982|Bruno|marciano/);
  });

  it("com a contagem igual e sem quarentena, conclui", async () => {
    const outra = await criarConta("administrador");
    const { cookie } = await entrar(app, outra.email, outra.senha);
    const lote = [{ ...pf, id: "cl-ipad-9" }];
    expect(
      (
        await pedir(cookie, "POST", "/api/clientes/transferencia", {
          esperados: 1,
          clientes: lote,
        })
      ).json().data,
    ).toEqual({
      situacao: "concluida",
      esperados: 1,
      recebidos: 1,
      quarentena: 0,
    });
    // O cliente copiado já aparece para o administrador, com os dados.
    expect(
      (await pedir(cookie, "GET", "/api/clientes/item/cl-ipad-9")).json().data
        .cliente.cpf,
    ).toBe(CPF);
  });

  it("pré-mortem: lote tardio depois de concluída entra; o mesmo id com outro conteúdo fica de quarentena e reabre; id criado pela API igual conta", async () => {
    const outra = await criarConta("administrador");
    const { cookie } = await entrar(app, outra.email, outra.senha);
    const copiar = async (esperados: number, clientes: unknown[]) =>
      (await pedir(cookie, "POST", "/api/clientes/transferencia", { esperados, clientes })).json().data;
    expect((await copiar(1, [{ ...pf, id: "cl-x1" }])).situacao).toBe("concluida");
    // Aparelho que ficou sem internet cadastrou outro cliente no documento: o lote tardio entra e a cópia continua concluída.
    expect(await copiar(2, [{ ...pf, id: "cl-x1" }, { ...pf, id: "cl-x2", nome: "Carla Teste" }])).toEqual({
      situacao: "concluida",
      esperados: 2,
      recebidos: 2,
      quarentena: 0,
    });
    // O mesmo cliente editado no aparelho depois da cópia: NÃO conta como recebido (a versão nova fica guardada) e reabre.
    const divergente = await copiar(2, [{ ...pf, id: "cl-x1", nome: "Ana Teste Editada" }, { ...pf, id: "cl-x2", nome: "Carla Teste" }]);
    expect(divergente).toEqual({ situacao: "em_andamento", esperados: 2, recebidos: 2, quarentena: 1 });
    // O que está no servidor não foi sobrescrito.
    expect((await pedir(cookie, "GET", "/api/clientes/item/cl-x1")).json().data.cliente.nome).toBe("Ana Teste");
    // Cliente criado pela API e mandado igual pelo aparelho conta como recebido.
    const criado = await pedir(cookie, "POST", "/api/clientes", { ...pf, id: "cl-x3", nome: "Davi Teste" });
    expect(criado.statusCode).toBe(201);
    const depois = await copiar(3, [{ ...pf, id: "cl-x3", nome: "Davi Teste" }]);
    expect(depois.recebidos).toBe(3);
  });
});

describe("pasta VND - Contratos Clientes e Dados da Empresa leem do servidor (pré-mortem E4, E5)", () => {
  it("a pasta traz só quem tem contrato gerado, com os dados pessoais ocultos para quem não foi liberado", async () => {
    const { pool } = await import("../../api/src/banco/conexao.ts");
    await (pool as pg.Pool).query(
      `UPDATE clientes SET contrato = '{"tem": true, "temDocumento": true, "contratadaEmpresaId": "emp-doc-1"}'::jsonb WHERE id = 'cl-teste-1'`,
    );
    const doVe = await pedir(ve.cookie, "GET", "/api/clientes/contratos");
    expect(doVe.statusCode).toBe(200);
    const [r] = doVe.json().data;
    expect(doVe.json().data).toHaveLength(1);
    expect(r.cliente.id).toBe("cl-teste-1");
    expect(r.ocultos).toContain("cpf");
    expect(JSON.stringify(r)).not.toContain("529");
    const doAdmin = (await pedir(admin.cookie, "GET", "/api/clientes/contratos")).json().data;
    expect(doAdmin[0].cliente.cpf).toBe(CPF);
    expect(doAdmin[0].ocultos).toEqual([]);
  });

  it("empresa contratada em contrato de cliente: a contagem vem do servidor e só da própria empresa", async () => {
    const conta = async (cookie: string, id: string) =>
      (await pedir(cookie, "GET", "/api/clientes/empresa-em-contrato/" + id)).json().data.contratos;
    expect(await conta(admin.cookie, "emp-doc-1")).toBe(1);
    expect(await conta(admin.cookie, "emp-doc-2")).toBe(0);
    const outra = await criarConta("administrador");
    const { cookie } = await entrar(app, outra.email, outra.senha);
    expect(await conta(cookie, "emp-doc-1")).toBe(0);
  });
});
