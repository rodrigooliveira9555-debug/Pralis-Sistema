import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Campo obrigatório configurável em cada cadastro (P-108, Rodrigo, 25/12/2026; tabelas da 0111). Postgres real (Testcontainers).
let app: FastifyInstance;
let pool: typeof Conexao.pool;
beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

async function logado(papel: "administrador" | "usuario", empresaNome?: string) {
  const conta = await criarConta(papel, empresaNome);
  const { cookie } = await entrar(app, conta.email, conta.senha);
  return { ...conta, cookie };
}
const ler = (cookie: string, formulario: string) =>
  app.inject({ method: "GET", url: `/api/campos-obrigatorios/${formulario}`, headers: comSessao(cookie) });
const gravar = (cookie: string, formulario: string, payload: unknown) =>
  app.inject({ method: "PUT", url: `/api/campos-obrigatorios/${formulario}`, headers: comSessao(cookie), payload: payload as object });
const historico = async (empresaId: string) =>
  (
    await pool.query(
      `SELECT campo, obrigatorio_antes, obrigatorio_depois, anexo_antes, anexo_depois FROM campos_obrigatorios_historico
        WHERE empresa_id = $1 ORDER BY alterado_em, campo`,
      [empresaId]
    )
  ).rows as Array<{ campo: string; obrigatorio_antes: boolean | null; obrigatorio_depois: boolean; anexo_antes: boolean | null; anexo_depois: boolean | null }>;

describe("campos obrigatórios configuráveis", () => {
  it("sem login: 401 na leitura e na gravação", async () => {
    expect((await app.inject({ method: "GET", url: "/api/campos-obrigatorios/produto" })).statusCode).toBe(401);
    // Com a Origem do site (sem ela, a checagem de Origem barra antes, com 403); sem cookie de sessão.
    expect((await gravar("", "produto", { campos: [{ campo: "marca", obrigatorio: true, anexoObrigatorio: null }] })).statusCode).toBe(401);
  });

  it("sem configuração devolve o catálogo e o padrão de hoje; nada muda sozinho", async () => {
    const admin = await logado("administrador");
    const r = await ler(admin.cookie, "fornecedor");
    expect(r.statusCode).toBe(200);
    const d = r.json().data;
    expect(d.formulario.id).toBe("fornecedor");
    expect(d.configuracao).toEqual([]);
    expect(d.regras.whatsapp).toEqual({ obrigatorio: true, anexoObrigatorio: null, fixo: false, configurado: false });
    expect(d.regras.documento).toMatchObject({ obrigatorio: true, fixo: true });
    expect(d.podeConfigurar).toBe(true);
  });

  it("formulário fora do catálogo: 404; fora do formato: 400", async () => {
    const admin = await logado("administrador");
    expect((await ler(admin.cookie, "inventado")).statusCode).toBe(404);
    expect((await ler(admin.cookie, "Produto_X")).statusCode).toBe(400);
  });

  it("o administrador grava; vale para todos da empresa e o histórico guarda só o que mudou", async () => {
    const admin = await logado("administrador");
    const r = await gravar(admin.cookie, "produto", {
      campos: [
        { campo: "marca", obrigatorio: true, anexoObrigatorio: null },
        { campo: "foto", obrigatorio: true, anexoObrigatorio: true }
      ]
    });
    expect(r.statusCode).toBe(200);
    expect(r.json().data.regras.marca).toEqual({ obrigatorio: true, anexoObrigatorio: null, fixo: false, configurado: true });
    expect(r.json().data.regras.foto).toEqual({ obrigatorio: true, anexoObrigatorio: true, fixo: false, configurado: true });

    // Outra pessoa da MESMA empresa lê a mesma marcação, mas não configura.
    const pessoa = await logado("usuario", admin.empresaNome);
    const lido = await ler(pessoa.cookie, "produto");
    expect(lido.statusCode).toBe(200);
    expect(lido.json().data.regras.marca.obrigatorio).toBe(true);
    expect(lido.json().data.podeConfigurar).toBe(false);
    expect(lido.json().data.configuracao.find((x: { campo: string }) => x.campo === "marca").atualizadoPorNome).toBe("Pessoa de Teste");

    // Repetir a mesma gravação não duplica o histórico; mudar um campo grava só ele, com o antes.
    await gravar(admin.cookie, "produto", { campos: [{ campo: "marca", obrigatorio: true, anexoObrigatorio: null }] });
    await gravar(admin.cookie, "produto", {
      campos: [
        { campo: "marca", obrigatorio: false, anexoObrigatorio: null },
        { campo: "foto", obrigatorio: true, anexoObrigatorio: true }
      ]
    });
    expect(await historico(admin.empresaId)).toEqual([
      { campo: "foto", obrigatorio_antes: null, obrigatorio_depois: true, anexo_antes: null, anexo_depois: true },
      { campo: "marca", obrigatorio_antes: null, obrigatorio_depois: true, anexo_antes: null, anexo_depois: null },
      { campo: "marca", obrigatorio_antes: true, obrigatorio_depois: false, anexo_antes: null, anexo_depois: null }
    ]);
  });

  it("a marcação de uma empresa não aparece na outra", async () => {
    const a = await logado("administrador");
    const b = await logado("administrador");
    await gravar(a.cookie, "fornecedor", { campos: [{ campo: "email", obrigatorio: true, anexoObrigatorio: null }] });
    const lido = await ler(b.cookie, "fornecedor");
    expect(lido.json().data.configuracao).toEqual([]);
    expect(lido.json().data.regras.email.configurado).toBe(false);
  });

  it("quem não é administrador não grava (provisório, P-108)", async () => {
    const admin = await logado("administrador");
    const pessoa = await logado("usuario", admin.empresaNome);
    const r = await gravar(pessoa.cookie, "fornecedor", { campos: [{ campo: "email", obrigatorio: true, anexoObrigatorio: null }] });
    expect(r.statusCode).toBe(403);
    expect(await historico(admin.empresaId)).toEqual([]);
  });

  it.each([
    ["campo fixo desmarcado", "fornecedor", { campos: [{ campo: "documento", obrigatorio: false, anexoObrigatorio: null }] }, "CONFIGURACAO_INVALIDA"],
    ["campo fora do catálogo", "produto", { campos: [{ campo: "cor", obrigatorio: true, anexoObrigatorio: null }] }, "CONFIGURACAO_INVALIDA"],
    ["anexo em campo comum", "produto", { campos: [{ campo: "marca", obrigatorio: true, anexoObrigatorio: true }] }, "CONFIGURACAO_INVALIDA"],
    ["campo repetido", "produto", { campos: [{ campo: "marca", obrigatorio: true, anexoObrigatorio: null }, { campo: "marca", obrigatorio: false, anexoObrigatorio: null }] }, "VALIDATION_ERROR"],
    ["lista vazia", "produto", { campos: [] }, "VALIDATION_ERROR"]
  ])("recusa %s com 400 e não grava nada", async (_nome, formulario, payload, codigo) => {
    const admin = await logado("administrador");
    const r = await gravar(admin.cookie, formulario, {
      ...payload,
      // Um campo válido junto: a gravação é tudo ou nada.
      campos: [...payload.campos, ...(codigo === "CONFIGURACAO_INVALIDA" ? [{ campo: "custo", obrigatorio: true, anexoObrigatorio: null }] : [])]
    });
    expect(r.statusCode).toBe(400);
    expect(r.json().code).toBe(codigo);
    expect((await ler(admin.cookie, formulario)).json().data.configuracao).toEqual([]);
    expect(await historico(admin.empresaId)).toEqual([]);
  });

  it("fixo mandado como já é passa e não é gravado", async () => {
    const admin = await logado("administrador");
    const r = await gravar(admin.cookie, "produto", { campos: [{ campo: "nome", obrigatorio: true, anexoObrigatorio: null }] });
    expect(r.statusCode).toBe(200);
    expect(r.json().data.configuracao).toEqual([]);
    expect(await historico(admin.empresaId)).toEqual([]);
  });

  it("o banco se defende: id fora do formato não entra", async () => {
    const admin = await logado("administrador");
    await expect(
      pool.query(
        `INSERT INTO campos_obrigatorios (empresa_id, formulario, campo, obrigatorio, atualizado_por) VALUES ($1, 'Produto', 'marca', true, $2)`,
        [admin.empresaId, admin.usuarioId]
      )
    ).rejects.toThrow(/campos_obrigatorios_formulario_check/);
  });
});
