import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import type * as Repositorio from "../../api/src/auditoria/auditoria.repository.ts";
import { criarConta } from "./ajuda.ts";

// Migration 0025 (trilha de auditoria genérica, bloco 01c do DP). Dados fictícios.

let pool: typeof Conexao.pool;
let banco: typeof Conexao.banco;
let repo: typeof Repositorio;
let A: { empresaId: string; atorId: string };
let B: { empresaId: string; atorId: string };

beforeAll(async () => {
  ({ pool, banco } = await import("../../api/src/banco/conexao.ts"));
  repo = await import("../../api/src/auditoria/auditoria.repository.ts");
  const a = await criarConta("administrador");
  const b = await criarConta("administrador");
  A = { empresaId: a.empresaId, atorId: a.usuarioId };
  B = { empresaId: b.empresaId, atorId: b.usuarioId };
});

afterAll(async () => {
  await pool.end();
});

describe("auditoria: trilha genérica (0025)", () => {
  it("grava só o que mudou, esconde campo protegido e lista do mais novo para o mais antigo", async () => {
    const base = { empresaId: A.empresaId, atorId: A.atorId, entidade: "colaboradores", entidadeId: "col-1" } as const;
    await repo.registrarAuditoria(banco, {
      ...base,
      acao: "criou",
      depois: { nome: "Pessoa Teste", cpf: "v1:k1:a:b:c" },
      protegidos: ["cpf"]
    });
    await repo.registrarAuditoria(banco, {
      ...base,
      acao: "alterou",
      antes: { nome: "Pessoa Teste", turno: "manha" },
      depois: { nome: "Pessoa Teste", turno: "tarde" },
      motivo: "  troca de escala  "
    });
    await repo.registrarAuditoria(banco, { ...base, acao: "alterou", antes: { nome: "x" }, depois: { nome: "x" } });

    const historico = await repo.historicoDoRegistro(A.empresaId, "colaboradores", "col-1");
    expect(historico.map((r) => r.acao)).toEqual(["alterou", "criou"]);
    expect(historico[0]).toMatchObject({ antes: { turno: "manha" }, depois: { turno: "tarde" }, motivo: "troca de escala" });
    expect(historico[1]).toMatchObject({ antes: null, depois: { nome: "Pessoa Teste", cpf: "[protegido]" } });
  });

  it("não mostra o histórico de outra empresa", async () => {
    expect(await repo.historicoDoRegistro(B.empresaId, "colaboradores", "col-1")).toEqual([]);
  });

  it("registro não muda, não some e a tabela não é esvaziada", async () => {
    await expect(pool.query(`UPDATE auditoria SET motivo = 'x' WHERE empresa_id = $1`, [A.empresaId])).rejects.toThrow(
      /não muda nem é apagado/
    );
    await expect(pool.query(`DELETE FROM auditoria WHERE empresa_id = $1`, [A.empresaId])).rejects.toThrow(/não muda nem é apagado/);
    await expect(pool.query(`TRUNCATE auditoria`)).rejects.toThrow(/não muda nem é apagado/);
  });

  it("ação e nome de entidade conferidos no banco", async () => {
    const sql = `INSERT INTO auditoria (empresa_id, ator_id, entidade, entidade_id, acao) VALUES ($1, $2, $3, 'x', $4)`;
    await expect(pool.query(sql, [A.empresaId, A.atorId, "colaboradores", "apagou"])).rejects.toThrow(/auditoria_acao_check/);
    await expect(pool.query(sql, [A.empresaId, A.atorId, "Colaboradores; drop", "criou"])).rejects.toThrow(/auditoria_entidade_check/);
  });
});
