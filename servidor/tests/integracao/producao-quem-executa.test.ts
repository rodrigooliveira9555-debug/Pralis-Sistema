import type { FichasTecnicasResposta } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Ficha do Produto, Bloco E (0080): o nível profissional do cargo vai para a tabela, com o id que os postos usam, e a lista das fichas
// técnicas devolve os cargos ligados a cada produto fabricado (posto do DP no setor responsável ou nos lugares dele). Dados fictícios.
let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: { cookie: string; empresaId: string };

const posto = (id: string, cargoId: string) => ({ id, cargoId, contratacao: "clt", pagamento: "mensalista", vagas: 1 });
const arvore = {
  tree: [
    {
      id: "a-producao",
      name: "Produção",
      children: [
        { id: "s-cozinha", name: "Cozinha", postos: [posto("pt-1", "cg-chef"), posto("pt-2", "cg-cozinheiro"), posto("pt-3", "cg-saiu")], children: [] },
        { id: "s-loja", name: "Loja", postos: [posto("pt-4", "cg-caixa"), posto("pt-5", "ref:0")], children: [] }
      ]
    }
  ],
  history: []
};
const cargosDoc = [
  { id: "cg-chef", nome: "Chef de Cozinha", nivel: "avancado" },
  { id: "cg-cozinheiro", nome: "Cozinheiro", nivel: "intermediario" },
  { id: "cg-caixa", nome: "Operador de Caixa", nivel: "" },
  { id: "cg-saiu", nome: "Confeiteiro", nivel: "iniciante", inativo: true }
];

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  admin = { cookie: (await entrar(app, a.email, a.senha)).cookie, empresaId: a.empresaId };
  const importacao = await app.inject({
    method: "POST",
    url: "/api/documentos/importacao",
    headers: comSessao(admin.cookie),
    payload: {
      itens: [
        { chave: "cicluz-location-tree-v1", valor: JSON.stringify(arvore) },
        { chave: "cicluz-cargos-v1", valor: JSON.stringify(cargosDoc) },
        // O cargo de referência 0 ganha nível pela alteração, como a tela grava.
        { chave: "cicluz-cargos-referencia-v1", valor: JSON.stringify({ "0": { data: { nome: "Faxineiro", nivel: "ajudante" } } }) }
      ]
    }
  });
  expect(importacao.statusCode).toBe(201);
  const produto = (id: string, setor: string | null, dados: object) =>
    pool.query(
      `INSERT INTO produtos (empresa_id, id, codigo_interno, nome, descricao, tipo, status, origem, papel_producao, situacao_ficha, setor_responsavel_id, dados)
       VALUES ($1,$2,$2,$2,$2,'transformacao','ativo','fabricado','final','pendente',$3,$4)`,
      [admin.empresaId, id, setor, JSON.stringify(dados)]
    );
  await produto("p-pao", "s-cozinha", {});
  await produto("p-bolo", null, { lugarIds: ["s-loja"] });
  await produto("p-solto", null, {});
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

describe("Bloco E: nível no cargo e cargos ligados ao produto", () => {
  it("a tabela de cargos guarda o nível e o id dos postos; o banco recusa nível fora da escala", async () => {
    const { rows } = await pool.query<{ chave: string; cargo_id: string; nivel: string | null }>(
      `SELECT chave, cargo_id, nivel FROM cargos WHERE empresa_id = $1 AND (origem = 'local' OR chave = 'ref:0') ORDER BY ordem`,
      [admin.empresaId]
    );
    expect(rows.map((r) => [r.chave, r.cargo_id, r.nivel])).toEqual([
      ["local:0", "cg-chef", "avancado"],
      ["local:1", "cg-cozinheiro", "intermediario"],
      ["local:2", "cg-caixa", null],
      ["ref:0", "ref:0", "ajudante"]
    ]);
    await expect(pool.query(`UPDATE cargos SET nivel = 'mestre' WHERE empresa_id = $1`, [admin.empresaId])).rejects.toThrow(/cargos_nivel_check/);
  });

  it("a lista das fichas técnicas devolve os cargos ligados a cada fabricado, pelo setor responsável ou pelos lugares", async () => {
    const r = await app.inject({ method: "GET", url: "/api/producao/fichas-tecnicas", headers: comSessao(admin.cookie) });
    expect(r.statusCode).toBe(200);
    const { cargosPorProduto } = r.json<{ data: FichasTecnicasResposta }>().data;
    // O Confeiteiro desativado sai da tabela e não aparece, mesmo com posto na cozinha.
    expect(cargosPorProduto["p-pao"]).toEqual([
      { id: "cg-chef", nome: "Chef de Cozinha", nivel: "avancado" },
      { id: "cg-cozinheiro", nome: "Cozinheiro", nivel: "intermediario" }
    ]);
    expect(cargosPorProduto["p-bolo"]).toEqual([
      { id: "cg-caixa", nome: "Operador de Caixa", nivel: null },
      { id: "ref:0", nome: "Faxineiro", nivel: "ajudante" }
    ]);
    expect(cargosPorProduto["p-solto"]).toEqual([]);
  });
});
