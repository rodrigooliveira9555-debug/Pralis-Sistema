import { randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// MER e DES - Fornecedores (migração para React, 22/12/2026; migration 0102): a parte aberta fica no documento do Compras; os dados pessoais
// vão cifrados para fornecedores_pessoais. Dados 100% fictícios (CPF e CNPJ de exemplo, com dígito certo; nomes inventados).
const CHAVE = randomBytes(32).toString("base64");
process.env["DADOS_PESSOAIS_CHAVE"] = CHAVE;

let app: FastifyInstance;
let pool: { query: (sql: string, valores?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>; end: () => Promise<void> };
beforeAll(async () => {
  app = await criarApp();
  ({ pool } = (await import("../../api/src/banco/conexao.ts")) as unknown as { pool: typeof pool });
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

type Metodo = "GET" | "POST" | "PUT" | "DELETE";
type Doc = Record<string, unknown>;
const chamar = (cookie: string, method: Metodo, url: string, payload?: unknown) =>
  app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
async function empresa(compras: Doc) {
  const conta = await criarConta("administrador");
  const { cookie } = await entrar(app, conta.email, conta.senha);
  const imp = await chamar(cookie, "POST", "/documentos/importacao", { itens: [{ chave: "cicluz-compras-v1", valor: JSON.stringify({ produtos: [], ...compras }) }] });
  expect(imp.statusCode, imp.body).toBeLessThan(300);
  return { cookie };
}
async function pessoaComCargo(admCookie: string, permissoes: string[]) {
  const cargo = (await chamar(admCookie, "POST", "/cargos-acesso", { nome: "Cargo " + randomBytes(3).toString("hex"), permissoes })).json().data;
  const email = `${randomBytes(6).toString("hex")}@teste.local`;
  const criada = await chamar(admCookie, "POST", "/usuarios", { nome: "Pessoa do Compras", email, papel: "usuario", senha: "senha-inicial-123", cargos: [cargo.id] });
  expect(criada.statusCode, criada.body).toBe(201);
  return (await entrar(app, email, "senha-inicial-123")).cookie;
}
const docCompras = async (cookie: string) => JSON.parse((await chamar(cookie, "GET", "/documentos?chaves=cicluz-compras-v1")).json().data.documentos[0].valor) as Record<string, Doc[]>;
const ENDERECO = { cep: "01001-000", logradouro: "Rua Teste", numero: "10", complemento: "Sala 1", bairro: "Centro", cidade: "São Paulo", uf: "SP" };
const CPF = "529.982.247-25";
const CNPJ = "11.222.333/0001-81";
const PJ = {
  id: "f1", nome: "Moinho Teste", categorias: ["produto"], situacao: "ativo", tipoPessoa: "juridica", razaoSocial: "Moinho Teste Ltda", documento: CNPJ, endereco: ENDERECO, ramo: "Farinhas",
  contatoNome: "Vendedor Teste", whatsapp: "(31) 99999-0000", email: "vendas@exemplo.test", vendedorAniversario: "05-10",
  financeiro: { mesmo: true, nome: "Vendedor Teste", whatsapp: "(31) 99999-0000", email: "vendas@exemplo.test" },
  representante: { nome: "Dona do Moinho", cpf: CPF, cargo: "" },
  campoAntigo: "guardar", contrato: { tem: false, legado: 7 }
};
const PF = { id: "f2", nome: "Eletricista Teste", categorias: ["servico"], situacao: "ativo", tipoPessoa: "fisica", documento: CPF, endereco: ENDERECO, contatoNome: "Eletricista Teste", whatsapp: "(31) 98888-0000", prestadores: [{ id: "p1", nome: "Eletricista Teste", funcoes: ["fp-eletricista"] }, { id: "p2", nome: "Ajudante Teste", whatsapp: "(31) 97777-0000", funcoes: [] }] };

describe("Fornecedores: a cópia dos dados pessoais para o servidor", () => {
  it("cifra os dados pessoais, deixa a parte aberta no documento, guarda o original e não perde nada", async () => {
    const { cookie } = await empresa({ fornecedores: [PJ, PF] });
    const r = await chamar(cookie, "GET", "/fornecedores");
    expect(r.statusCode, r.body).toBe(200);
    const lista = r.json().data;
    expect(lista).toMatchObject({ podeEditar: true, podeVerDadosPessoais: true, semChave: false, copiaPendente: false });
    expect(lista.fornecedores.map((f: Doc) => [f["nome"], f["categoria"], f["whatsapp"], f["avisoWhatsapp"], f["completar"]])).toEqual([
      ["Moinho Teste", "produto", "(31) 99999-0000", "", false],
      ["Eletricista Teste", "servico", "(31) 98888-0000", "", false]
    ]);
    const bruto = JSON.stringify(await docCompras(cookie));
    for (const pessoal of ["529.982", "99999-0000", "98888-0000", "97777-0000", "Vendedor Teste", "Dona do Moinho", "Ajudante Teste", "vendas@exemplo.test", "Moinho Teste Ltda"]) expect(bruto).not.toContain(pessoal);
    const [pj, pf] = (await docCompras(cookie))["fornecedores"]!;
    // As outras telas seguem lendo o nome, o CNPJ, a situação e o contrato; e sabem que há WhatsApp com DDD.
    expect(pj).toMatchObject({ id: "f1", nome: "Moinho Teste", documento: CNPJ, endereco: ENDERECO, whatsappValido: true, contrato: { tem: false, legado: 7 } });
    expect(pf).toMatchObject({ id: "f2", nome: "Eletricista Teste", whatsappValido: true, prestadores: [{ id: "p1", funcoes: ["fp-eletricista"] }, { id: "p2", funcoes: [] }] });
    expect(pf).not.toHaveProperty("documento");
    expect(pf).not.toHaveProperty("endereco");
    const linhas = (await pool.query("SELECT * FROM fornecedores_pessoais WHERE id IN ('f1','f2') AND empresa_id = (SELECT empresa_id FROM documentos WHERE valor = $1)", [JSON.stringify(await docCompras(cookie))])).rows;
    expect(linhas).toHaveLength(2);
    expect(JSON.stringify(linhas)).not.toContain("529.982");
    expect(linhas.every((l) => l["original_cifrado"])).toBe(true);
    expect(linhas.find((l) => l["id"] === "f2")!["cpf_hash"]).toBeTruthy();

    const um = (await chamar(cookie, "GET", "/fornecedores/f2")).json().data;
    expect(um).toMatchObject({ versao: 1, ocultos: false, fornecedor: { documento: CPF, endereco: ENDERECO, prestadores: [{ id: "p1", nome: "Eletricista Teste" }, { id: "p2", nome: "Ajudante Teste", whatsapp: "(31) 97777-0000" }] } });
  });

  it("página antiga aberta que devolve dado pessoal ao documento: ele sai de novo e vale o que está no servidor", async () => {
    const { cookie } = await empresa({ fornecedores: [PJ] });
    await chamar(cookie, "GET", "/fornecedores");
    const doc = await docCompras(cookie);
    doc["fornecedores"]![0]!["whatsapp"] = "123";
    const { documentos } = (await chamar(cookie, "GET", "/documentos?chaves=cicluz-compras-v1")).json().data;
    const g = await chamar(cookie, "PUT", "/documentos", { itens: [{ chave: "cicluz-compras-v1", valor: JSON.stringify(doc), versaoBase: documentos[0].versao }] });
    if (g.statusCode < 300) {
      expect((await chamar(cookie, "GET", "/fornecedores")).json().data.fornecedores[0].whatsapp).toBe("(31) 99999-0000");
      expect((await docCompras(cookie))["fornecedores"]![0]).not.toHaveProperty("whatsapp");
      expect((await docCompras(cookie))["fornecedores"]![0]!["whatsappValido"]).toBe(true);
    }
  });

  it("sem a chave nada é copiado nem gravado, e a lista abre", async () => {
    const { cookie } = await empresa({ fornecedores: [PJ] });
    const { esquecerChave } = await import("../../api/src/cripto/chaves.ts");
    const { env } = await import("../../api/src/env.ts");
    const comChave = env as { DADOS_PESSOAIS_CHAVE?: string | undefined };
    delete comChave.DADOS_PESSOAIS_CHAVE;
    esquecerChave();
    try {
      const l = (await chamar(cookie, "GET", "/fornecedores")).json().data;
      expect(l).toMatchObject({ semChave: true, copiaPendente: true });
      expect((await docCompras(cookie))["fornecedores"]![0]).toMatchObject({ whatsapp: PJ.whatsapp });
      const f = (await chamar(cookie, "GET", "/fornecedores/f1")).json().data;
      expect((await chamar(cookie, "PUT", "/fornecedores/f1", { ...f.fornecedor, contrato: {}, versao: f.versao })).statusCode).toBe(503);
    } finally {
      comChave.DADOS_PESSOAIS_CHAVE = CHAVE;
      esquecerChave();
    }
  });
});

describe("Fornecedores: cadastro", () => {
  it("cria com os vínculos, edita com trava de versão, confere as regras e mantém o que a tela não mostra", async () => {
    const { cookie } = await empresa({ fornecedores: [PJ], produtos: [{ id: "p1", descricao: "Farinha", unidade: "KG", status: "ativo", liberadoCompra: true }] });
    const f = (await chamar(cookie, "GET", "/fornecedores/f1")).json().data;
    const { legado: _l, ...contrato } = f.fornecedor.contrato;
    void _l;
    const envio = { ...f.fornecedor, contrato, versao: f.versao };
    // CNPJ errado: a resposta diz em que passo está.
    const ruim = await chamar(cookie, "PUT", "/fornecedores/f1", { ...envio, documento: "11.222.333/0001-82" });
    expect(ruim.statusCode).toBe(400);
    expect(ruim.json()).toMatchObject({ title: "Informe um CNPJ válido (14 dígitos).", details: { passo: "dados" } });
    const ok = await chamar(cookie, "PUT", "/fornecedores/f1", { ...envio, contatoNome: "outro vendedor", novosProdutos: ["p1", "nao-existe"] });
    expect(ok.statusCode, ok.body).toBe(200);
    const depois = (await chamar(cookie, "GET", "/fornecedores/f1")).json().data;
    // O financeiro é "o mesmo da etapa anterior": acompanhou o vendedor.
    expect(depois).toMatchObject({ versao: 2, produtosVinculados: ["p1"], fornecedor: { contatoNome: "Outro Vendedor", financeiro: { nome: "Outro Vendedor" }, representante: { nome: "Dona do Moinho", cpf: CPF } } });
    expect((await docCompras(cookie))["fornecedores"]![0]).toMatchObject({ contrato: { legado: 7 } });
    expect((await docCompras(cookie))["catalogo"]).toHaveLength(1);
    const { rows } = await pool.query("SELECT antes, depois FROM auditoria WHERE entidade = 'fornecedor' AND entidade_id = 'f1' AND acao = 'alterou' ORDER BY em DESC LIMIT 1");
    expect(JSON.stringify(rows)).toContain("camposPessoaisAlterados");
    expect(JSON.stringify(rows)).not.toContain("Outro Vendedor");
    // Outro aparelho com a versão velha.
    expect((await chamar(cookie, "PUT", "/fornecedores/f1", envio)).statusCode).toBe(409);

    // Novo, com nome repetido e depois certo.
    const novo = { tipoPessoa: "fisica", categorias: ["servico"], nome: "moinho teste", documento: CPF, whatsapp: "(31) 98888-0000", endereco: ENDERECO, financeiro: { mesmo: true }, representante: {}, contrato: {}, prestadores: [{ id: "pr1", funcoes: ["fp-eletricista"] }] };
    expect((await chamar(cookie, "POST", "/fornecedores", novo)).json().title).toBe("Já existe um fornecedor com este nome.");
    const criado = await chamar(cookie, "POST", "/fornecedores", { ...novo, nome: "eletricista novo" });
    expect(criado.statusCode, criado.body).toBe(200);
    const { fornecedor } = (await chamar(cookie, "GET", "/fornecedores/" + criado.json().data.id)).json().data;
    expect(fornecedor).toMatchObject({ nome: "Eletricista Novo", financeiro: { nome: "Eletricista Novo", whatsapp: "(31) 98888-0000" }, prestadores: [{ nome: "Eletricista Novo", funcoes: ["fp-eletricista"] }] });
  });

  it("quem não foi liberado não vê os dados pessoais, e a edição dele não os apaga nem troca", async () => {
    const { cookie } = await empresa({ fornecedores: [PJ, PF] });
    await chamar(cookie, "GET", "/fornecedores");
    const outro = await pessoaComCargo(cookie, ["compras_visualizar", "compras_solicitar", "compras_cotar", "compras_aprovar", "compras_receber"]);
    const lista = (await chamar(outro, "GET", "/fornecedores")).json().data;
    expect(lista.podeVerDadosPessoais).toBe(false);
    expect(JSON.stringify(lista)).not.toMatch(/529\.982|99999-0000|98888-0000|Vendedor Teste|Moinho Teste Ltda/);
    const f = (await chamar(outro, "GET", "/fornecedores/f1")).json().data;
    expect(f.ocultos).toBe(true);
    expect(JSON.stringify(f)).not.toMatch(/529\.982|99999-0000|Vendedor Teste|Moinho Teste Ltda|vendas@/);
    const { legado: _l, ...contrato } = f.fornecedor.contrato;
    void _l;
    const g = await chamar(outro, "PUT", "/fornecedores/f1", { ...f.fornecedor, contrato, nome: "Moinho Novo Nome", whatsapp: "(11) 90000-1111", versao: f.versao });
    expect(g.statusCode, g.body).toBe(200);
    expect((await chamar(cookie, "GET", "/fornecedores/f1")).json().data.fornecedor).toMatchObject({ nome: "Moinho Novo Nome", whatsapp: "(31) 99999-0000", razaoSocial: "Moinho Teste Ltda", representante: { cpf: CPF } });
    const semNada = await pessoaComCargo(cookie, ["caixa_monitorar"]);
    expect((await chamar(semNada, "GET", "/fornecedores")).statusCode).toBe(403);
    expect((await chamar(semNada, "DELETE", "/fornecedores/f1")).statusCode).toBe(403);
    // Outra empresa não alcança.
    const { cookie: fora } = await empresa({ fornecedores: [] });
    expect((await chamar(fora, "GET", "/fornecedores/f1")).statusCode).toBe(404);
  });

  it("só exclui sem uso; em uso, diz onde e a tela oferece inativar", async () => {
    const { cookie } = await empresa({ fornecedores: [PJ, PF], catalogo: [{ id: "v1", fornecedorId: "f1", produtoId: "p1", status: "aprovado" }] });
    await chamar(cookie, "GET", "/fornecedores");
    const usado = (await chamar(cookie, "DELETE", "/fornecedores/f1")).json().data;
    expect(usado).toEqual({ situacao: "em-uso", onde: "Usado em: 1 registro(s) do Compras (catálogo, histórico, cotação ou pedido)." });
    const inativo = (await chamar(cookie, "POST", "/fornecedores/f1/situacao", { situacao: "inativo" })).json().data;
    expect(inativo.fornecedores.find((x: Doc) => x["id"] === "f1")).toMatchObject({ situacao: "inativo", avisoWhatsapp: "", completar: false });
    expect((await chamar(cookie, "DELETE", "/fornecedores/f2")).json().data).toEqual({ situacao: "excluido", onde: "" });
    expect((await docCompras(cookie))["fornecedores"]).toHaveLength(1);
    // A linha cifrada continua guardada.
    expect((await pool.query("SELECT count(*)::int AS n FROM fornecedores_pessoais WHERE id = 'f2' AND removido_em IS NOT NULL")).rows[0]!["n"]).toBeGreaterThan(0);
  });

  it("excluir com a cópia pendente: antes guarda cifrados os dados do excluído; sem a chave, recusa e nada muda", async () => {
    const id = "f-sai-" + randomBytes(4).toString("hex");
    const sai = { ...PF, id };
    const { cookie } = await empresa({ fornecedores: [PJ, sai] });
    const antes = await docCompras(cookie);
    const { env } = await import("../../api/src/env.ts");
    const { esquecerChave, chavesDadosPessoais } = await import("../../api/src/cripto/chaves.ts");
    const { decifrar } = await import("../../api/src/cripto/dados-pessoais.ts");
    const comChave = env as { DADOS_PESSOAIS_CHAVE?: string | undefined };
    delete comChave.DADOS_PESSOAIS_CHAVE;
    esquecerChave();
    try {
      expect((await chamar(cookie, "DELETE", "/fornecedores/" + id)).statusCode).toBe(503);
    } finally {
      comChave.DADOS_PESSOAIS_CHAVE = CHAVE;
      esquecerChave();
    }
    expect(await docCompras(cookie)).toEqual(antes);

    expect((await chamar(cookie, "DELETE", "/fornecedores/" + id)).json().data).toEqual({ situacao: "excluido", onde: "" });
    const [linha] = (await pool.query("SELECT original_cifrado, removido_em FROM fornecedores_pessoais WHERE id = $1", [id])).rows;
    expect(linha!["removido_em"]).toBeTruthy();
    expect(JSON.parse(decifrar(chavesDadosPessoais(), String(linha!["original_cifrado"]), "fornecedores_pessoais.original"))).toEqual(sai);
    const depois = await docCompras(cookie);
    expect(depois["fornecedores"]!.map((f) => f["id"])).toEqual(["f1"]);
    expect(JSON.stringify(depois)).not.toContain("529.982");
  });

  it("funções do prestador e tipos de contrato", async () => {
    const { cookie } = await empresa({ fornecedores: [PF] });
    const apoio = await chamar(cookie, "GET", "/fornecedores/apoio");
    expect(apoio.statusCode, apoio.body).toBe(200);
    expect(apoio.json().data.funcoes).toHaveLength(18);
    // Quem não pode ver os dados pessoais fica sabendo que os assinantes vieram só com o nome (o contrato não sai).
    expect(apoio.json().data.assinantesOcultos).toBe(false);
    const semLiberacao = await pessoaComCargo(cookie, ["compras_visualizar", "compras_solicitar"]);
    expect((await chamar(semLiberacao, "GET", "/fornecedores/apoio")).json().data.assinantesOcultos).toBe(true);
    const com = (await chamar(cookie, "POST", "/funcoes-prestador", { nome: "Jardineiro" })).json().data;
    expect(com).toHaveLength(19);
    // Nome repetido não duplica; em uso não sai, fica inativa.
    expect((await chamar(cookie, "POST", "/funcoes-prestador", { nome: " jardineiro " })).json().data).toHaveLength(19);
    const sem = (await chamar(cookie, "DELETE", "/funcoes-prestador/fp-eletricista")).json().data;
    expect(sem.find((x: Doc) => x["id"] === "fp-eletricista")).toMatchObject({ ativa: false });
    const jardim = com.find((x: Doc) => x["nome"] === "Jardineiro");
    expect((await chamar(cookie, "DELETE", "/funcoes-prestador/" + jardim.id)).json().data).toHaveLength(18);

    const modelo = { nome: "Manutenção", clausulas: [{ titulo: "Prazo", texto: "Texto de teste." }], vigenciaMeses: 12, recorrencia: "mes" };
    const criado = (await chamar(cookie, "POST", "/modelos-contrato", modelo)).json().data;
    expect(criado.modelos[0]).toMatchObject({ nome: "Manutenção", versao: 1, ativo: true });
    expect((await chamar(cookie, "POST", "/modelos-contrato", modelo)).json().title).toBe("Já existe um tipo de contrato com este nome.");
    const { id, ...atual } = criado.modelos[0];
    // Inativar não sobe a versão; mudar o texto, sim.
    expect((await chamar(cookie, "PUT", "/modelos-contrato/" + id, { ...atual, ativo: false })).json().data.modelos[0]).toMatchObject({ ativo: false, versao: 1 });
    expect((await chamar(cookie, "PUT", "/modelos-contrato/" + id, { ...atual, descricao: "Nova" })).json().data.modelos[0]).toMatchObject({ ativo: true, versao: 2 });
    expect((await chamar(cookie, "PUT", "/modelos-contrato/" + id, atual)).statusCode).toBe(409);
  });
});
