import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from "@testcontainers/postgresql";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CHAVES_CONTRATO_CLIENTE } from "@cicluz/db/schema";
import { pastaMigrations } from "@cicluz/db/migrar";
import { Clientes } from "@cicluz/shared";

// Migration 0078 (clientes no servidor, P-71; SQL aguardando aprovação do Rodrigo). Um Postgres à parte recebe as migrations até a
// 0077, ganha cargos, pessoas e exceções FICTÍCIOS, e só então recebe a 0078: confere as permissões dadas (P-71, 10) e o registro
// delas, as regras que o banco garante nos clientes e, no fim, que o rollback (db/rollback/0078_clientes.sql) desce tudo.

let container: StartedPostgreSqlContainer;
let pool: pg.Pool;
let pasta77: string;
const EMPRESA = "00000000-0000-4000-8000-0000000000c1";
const ATOR = "u-admin";
const CARGO_VER = "00000000-0000-4000-8000-00000000a001"; // só compras_visualizar
const CARGO_GRAVA = "00000000-0000-4000-8000-00000000a002"; // compras_solicitar (sem visualizar)
const CARGO_CAIXA = "00000000-0000-4000-8000-00000000a003"; // nada de Compras
const CARGO_INATIVO = "00000000-0000-4000-8000-00000000a004"; // desativado, com compras_receber
const rollback = fileURLToPath(
  new URL("../../db/rollback/0078_clientes.sql", import.meta.url),
);

async function sql(texto: string, valores: unknown[] = []) {
  return (await pool.query(texto, valores)).rows as Record<string, unknown>[];
}

beforeAll(async () => {
  container = await new PostgreSqlContainer("postgres:17-alpine").start();
  pool = new pg.Pool({ connectionString: container.getConnectionUri() });
  pasta77 = mkdtempSync(join(tmpdir(), "migr77-"));
  cpSync(pastaMigrations, pasta77, { recursive: true });
  const jornal = JSON.parse(
    readFileSync(join(pasta77, "meta", "_journal.json"), "utf8"),
  );
  const depois = jornal.entries.filter(
    (e: { idx: number }) => e.idx >= 77,
  ) as Array<{ tag: string }>;
  depois.forEach((e) => rmSync(join(pasta77, e.tag + ".sql")));
  jornal.entries = jornal.entries.filter((e: { idx: number }) => e.idx < 77);
  writeFileSync(join(pasta77, "meta", "_journal.json"), JSON.stringify(jornal));
  await migrate(drizzle(pool), { migrationsFolder: pasta77 });

  await sql(
    `INSERT INTO empresas (id, nome) VALUES ($1, 'Empresa Teste Clientes')`,
    [EMPRESA],
  );
  const pessoas: [string, string, number | null][] = [
    [ATOR, "administrador", null],
    ["u-ve", "usuario", null], // cargo VER
    ["u-grava", "usuario", null], // cargo GRAVA
    ["u-caixa", "usuario", null], // cargo CAIXA + exceção compras_visualizar liberada
    ["u-negado", "usuario", null], // cargo VER + exceção compras_visualizar negada
    ["u-grava-negado", "usuario", null], // cargo GRAVA + exceção compras_solicitar negada
    ["u-posto", "usuario", 1], // conta de posto: cargo CAIXA + exceção compras_cotar liberada
  ];
  for (const [id, papel, pdv] of pessoas) {
    await sql(
      `INSERT INTO "user" (id, name, email) VALUES ($1, $1, $1 || '@exemplo.test')`,
      [id],
    );
    await sql(
      `INSERT INTO perfis_usuarios (usuario_id, empresa_id, nome, papel, posto_pdv, posto_turno, acessos_configurados_em) VALUES ($1, $2, $1, $3, $4, $5, now())`,
      [id, EMPRESA, papel, pdv, pdv ? "manha" : null],
    );
  }
  for (const [id, nome, ativo] of [
    [CARGO_VER, "Ver compras", true],
    [CARGO_GRAVA, "Solicita compras", true],
    [CARGO_CAIXA, "Caixa", true],
    [CARGO_INATIVO, "Recebedor antigo", false],
  ] as const)
    await sql(
      `INSERT INTO cargos_acesso (id, empresa_id, nome, ativo) VALUES ($1, $2, $3, $4)`,
      [id, EMPRESA, nome, ativo],
    );
  for (const [cargo, perm] of [
    [CARGO_VER, "compras_visualizar"],
    [CARGO_GRAVA, "compras_solicitar"],
    [CARGO_CAIXA, "caixa_operar"],
    [CARGO_INATIVO, "compras_receber"],
  ])
    await sql(
      `INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, $2)`,
      [cargo, perm],
    );
  for (const [u, cargo] of [
    ["u-ve", CARGO_VER],
    ["u-grava", CARGO_GRAVA],
    ["u-caixa", CARGO_CAIXA],
    ["u-negado", CARGO_VER],
    ["u-grava-negado", CARGO_GRAVA],
    ["u-posto", CARGO_CAIXA],
  ])
    await sql(
      `INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`,
      [u, cargo],
    );
  for (const [u, perm, ok] of [
    ["u-caixa", "compras_visualizar", true],
    ["u-negado", "compras_visualizar", false],
    ["u-grava-negado", "compras_solicitar", false],
    ["u-posto", "compras_cotar", true],
  ] as const)
    await sql(
      `INSERT INTO usuarios_permissoes (usuario_id, permissao, permitido) VALUES ($1, $2, $3)`,
      [u, perm, ok],
    );

  // Agora a 0078 (todas as migrations; a 0078 é a única pendente).
  await migrate(drizzle(pool), { migrationsFolder: pastaMigrations });
}, 240000);

afterAll(async () => {
  await pool?.end();
  await container?.stop();
  if (pasta77) rmSync(pasta77, { recursive: true, force: true });
});

const permissoesDoCargo = async (cargo: string) =>
  (
    await sql(
      `SELECT permissao FROM cargos_acesso_permissoes WHERE cargo_id = $1 ORDER BY permissao`,
      [cargo],
    )
  ).map((r) => r["permissao"]);
const excecoes = async (u: string) =>
  Object.fromEntries(
    (
      await sql(
        `SELECT permissao, permitido FROM usuarios_permissoes WHERE usuario_id = $1 AND permissao LIKE 'clientes_%'`,
        [u],
      )
    ).map((r) => [r["permissao"], r["permitido"]]),
  );

describe("migration 0078: permissões de clientes (P-71, 10)", () => {
  it("cargos: quem vê Compras vê clientes; quem grava, também cadastra (inclusive cargo desativado)", async () => {
    expect(await permissoesDoCargo(CARGO_VER)).toEqual([
      "clientes_visualizar",
      "compras_visualizar",
    ]);
    expect(await permissoesDoCargo(CARGO_GRAVA)).toEqual([
      "clientes_cadastrar",
      "clientes_visualizar",
      "compras_solicitar",
    ]);
    expect(await permissoesDoCargo(CARGO_CAIXA)).toEqual(["caixa_operar"]);
    expect(await permissoesDoCargo(CARGO_INATIVO)).toEqual([
      "clientes_cadastrar",
      "clientes_visualizar",
      "compras_receber",
    ]);
  });
  it("exceções: o acesso a clientes fica igual ao de Compras hoje; negado continua negado; posto nunca cadastra", async () => {
    expect(await excecoes("u-ve")).toEqual({}); // o cargo já resolve
    expect(await excecoes("u-grava")).toEqual({});
    expect(await excecoes("u-caixa")).toEqual({ clientes_visualizar: true });
    expect(await excecoes("u-negado")).toEqual({ clientes_visualizar: false });
    expect(await excecoes("u-grava-negado")).toEqual({
      clientes_visualizar: false,
      clientes_cadastrar: false,
    });
    expect(await excecoes("u-posto")).toEqual({ clientes_visualizar: true }); // cotar liberado, mas cadastrar não abre em posto
    expect(await excecoes(ATOR)).toEqual({});
  });
  it("dados pessoais (Rodrigo, 13/12/2026): a migration não dá clientes_dados_pessoais nem fornecedores_dados_pessoais a ninguém", async () => {
    const dadas = await sql(
      `SELECT 'cargo' AS onde, permissao FROM cargos_acesso_permissoes WHERE permissao LIKE '%_dados_pessoais'
       UNION ALL SELECT 'pessoa', permissao FROM usuarios_permissoes WHERE permissao LIKE '%_dados_pessoais'
       UNION ALL SELECT 'registro', permissao FROM permissoes_auditoria_migracao WHERE permissao LIKE '%_dados_pessoais'`,
    );
    expect(dadas).toEqual([]);
  });
  it("cada acesso dado fica registrado, e o registro não muda nem é apagado", async () => {
    const linhas = await sql(
      `SELECT alvo_tipo, alvo_id, permissao, permitido FROM permissoes_auditoria_migracao WHERE migracao = '0078_clientes'`,
    );
    expect(linhas.filter((l) => l["alvo_tipo"] === "cargo")).toHaveLength(5);
    expect(linhas.filter((l) => l["alvo_tipo"] === "usuario")).toHaveLength(5);
    expect(linhas).toContainEqual({
      alvo_tipo: "usuario",
      alvo_id: "u-negado",
      permissao: "clientes_visualizar",
      permitido: false,
    });
    await expect(
      sql(`DELETE FROM permissoes_auditoria_migracao`),
    ).rejects.toThrow(/não muda nem é apagado/);
  });
});

describe("migration 0078: o banco defende o cadastro de clientes", () => {
  const base = `INSERT INTO clientes (empresa_id, id, tipo_pessoa, cadastro, nome_exibicao, criado_por, atualizado_por`;
  it("aceita dois clientes com o mesmo CPF (hash) e o mesmo CNPJ na mesma empresa (P-71, 2)", async () => {
    await sql(
      `${base}, cpf_cifrado, cpf_hash) VALUES ($1, 'cl-a', 'fisica', 'completo', 'Ana Teste', $2, $2, 'v1:k1:x', 'h-cpf-1'), ($1, 'cl-b', 'fisica', 'completo', 'Ana Teste', $2, $2, 'v1:k1:y', 'h-cpf-1')`,
      [EMPRESA, ATOR],
    );
    await sql(
      `${base}, cnpj) VALUES ($1, 'cl-c', 'juridica', 'simples', 'Alfa', $2, $2, '11.222.333/0001-81'), ($1, 'cl-d', 'juridica', 'simples', 'Alfa 2', $2, $2, '11.222.333/0001-81')`,
      [EMPRESA, ATOR],
    );
    expect(
      (
        await sql(
          `SELECT count(*)::int AS n FROM clientes WHERE cpf_hash = 'h-cpf-1'`,
        )
      )[0]?.["n"],
    ).toBe(2);
  });
  it("recusa tipo, modalidade e situação fora da lista; CPF cifrado sem hash; endereço aberto na PF", async () => {
    await expect(
      sql(`${base}) VALUES ($1, 'cl-x', 'outra', 'simples', 'X', $2, $2)`, [
        EMPRESA,
        ATOR,
      ]),
    ).rejects.toThrow(/clientes_tipo_pessoa_check/);
    await expect(
      sql(`${base}) VALUES ($1, 'cl-x', 'fisica', 'meio', 'X', $2, $2)`, [
        EMPRESA,
        ATOR,
      ]),
    ).rejects.toThrow(/clientes_cadastro_check/);
    await expect(
      sql(
        `${base}, situacao) VALUES ($1, 'cl-x', 'fisica', 'simples', 'X', $2, $2, 'excluido')`,
        [EMPRESA, ATOR],
      ),
    ).rejects.toThrow(/clientes_situacao_check/);
    await expect(
      sql(
        `${base}, cpf_cifrado) VALUES ($1, 'cl-x', 'fisica', 'simples', 'X', $2, $2, 'v1:k1:z')`,
        [EMPRESA, ATOR],
      ),
    ).rejects.toThrow(/clientes_cpf_hash_check/);
    await expect(
      sql(
        `${base}, endereco_pj) VALUES ($1, 'cl-x', 'fisica', 'simples', 'X', $2, $2, '{"cep":"30130-000"}')`,
        [EMPRESA, ATOR],
      ),
    ).rejects.toThrow(/clientes_endereco_pj_check/);
    await expect(
      sql(
        `${base}) VALUES ($1, 'cl-x', 'fisica', 'simples', 'X', 'u-ninguem', 'u-ninguem')`,
        [EMPRESA],
      ),
    ).rejects.toThrow(/foreign key/);
  });
  it("contrato: só as chaves conhecidas; centavos inteiros, ≥ 0 e com teto; a empresa contratada sai numa coluna gerada", async () => {
    const ct = (json: string) =>
      sql(
        `${base}, contrato) VALUES ($1, 'cl-k', 'juridica', 'completo', 'K', $2, $2, $3::jsonb)`,
        [EMPRESA, ATOR, json],
      );
    await expect(ct(`{"segredo": 1}`)).rejects.toThrow(
      /clientes_contrato_chaves_check/,
    );
    await expect(ct(`{"valorCentavos": -1}`)).rejects.toThrow(
      /clientes_contrato_valor_check/,
    );
    await expect(ct(`{"valorCentavos": 10.5}`)).rejects.toThrow(
      /clientes_contrato_valor_check/,
    );
    await expect(ct(`{"valorCentavos": "100"}`)).rejects.toThrow(
      /clientes_contrato_valor_check/,
    );
    await expect(ct(`{"valorCentavos": 100000000000}`)).rejects.toThrow(
      /clientes_contrato_valor_check/,
    );
    await ct(
      `{"temDocumento": true, "contratadaEmpresaId": "emp-matriz", "valorCentavos": 99999999999, "vencimentoDia": null}`,
    );
    expect(
      (
        await sql(
          `SELECT contratada_empresa_doc_id FROM clientes WHERE id = 'cl-k'`,
        )
      )[0]?.["contratada_empresa_doc_id"],
    ).toBe("emp-matriz");
    await sql(
      `UPDATE clientes SET contrato = contrato || '{"contratadaEmpresaId": ""}' WHERE id = 'cl-k'`,
    );
    expect(
      (
        await sql(
          `SELECT contratada_empresa_doc_id FROM clientes WHERE id = 'cl-k'`,
        )
      )[0]?.["contratada_empresa_doc_id"],
    ).toBeNull();
  });
  it("a lista de chaves do banco é a mesma do esquema Zod do contrato", () => {
    expect([...CHAVES_CONTRATO_CLIENTE].sort()).toEqual(
      Object.keys(Clientes.contratoClienteSchema.shape).sort(),
    );
  });
  it("clientes_origem: o original guardado não muda nem é apagado, e o mesmo original não entra duas vezes", async () => {
    const guardar = () =>
      sql(
        `INSERT INTO clientes_origem (empresa_id, cliente_id, motivo, original_cifrado, original_hmac, recebido_por) VALUES ($1, 'cl-a', 'transferencia', 'v1:k1:o', 'hmac-1', $2)`,
        [EMPRESA, ATOR],
      );
    await guardar();
    await expect(guardar()).rejects.toThrow(/clientes_origem_uq/);
    await expect(
      sql(`UPDATE clientes_origem SET detalhe = 'x'`),
    ).rejects.toThrow(/não muda nem é apagado/);
    await expect(sql(`DELETE FROM clientes_origem`)).rejects.toThrow(
      /não muda nem é apagado/,
    );
    await expect(sql(`TRUNCATE clientes_origem`)).rejects.toThrow(
      /não muda nem é apagado/,
    );
    await expect(
      sql(
        `INSERT INTO clientes_origem (empresa_id, cliente_id, motivo, original_cifrado, original_hmac, recebido_por) VALUES ($1, 'cl-z', 'perdido', 'v1', 'h', $2)`,
        [EMPRESA, ATOR],
      ),
    ).rejects.toThrow(/clientes_origem_motivo_check/);
  });
  it("clientes_transferencia: só conclui com a contagem igual e sem quarentena; a limpeza do documento só depois de concluir", async () => {
    await sql(
      `INSERT INTO clientes_transferencia (empresa_id, esperados, recebidos, iniciada_por) VALUES ($1, 3, 2, $2)`,
      [EMPRESA, ATOR],
    );
    const concluir = () =>
      sql(
        `UPDATE clientes_transferencia SET situacao = 'concluida', concluida_em = now(), concluida_por = $2 WHERE empresa_id = $1`,
        [EMPRESA, ATOR],
      );
    await expect(concluir()).rejects.toThrow(
      /clientes_transferencia_conclusao_check/,
    );
    await expect(
      sql(
        `UPDATE clientes_transferencia SET documento_limpo_em = now(), documento_limpo_por = $2 WHERE empresa_id = $1`,
        [EMPRESA, ATOR],
      ),
    ).rejects.toThrow(/clientes_transferencia_limpeza_check/);
    await sql(
      `UPDATE clientes_transferencia SET recebidos = 3 WHERE empresa_id = $1`,
      [EMPRESA],
    );
    await concluir();
    expect(
      (await sql(`SELECT situacao FROM clientes_transferencia`))[0]?.[
        "situacao"
      ],
    ).toBe("concluida");
  });
});

describe("rollback da 0078", () => {
  it("para sozinho se os clientes já saíram do documento; senão desce tabelas, funções e as permissões de clientes", async () => {
    const texto = readFileSync(rollback, "utf8");
    await sql(
      `UPDATE clientes_transferencia SET documento_limpo_em = now(), documento_limpo_por = $2 WHERE empresa_id = $1`,
      [EMPRESA, ATOR],
    );
    await expect(sql(texto)).rejects.toThrow(/devolva-os ao documento/);
    await sql(
      `UPDATE clientes_transferencia SET documento_limpo_em = NULL, documento_limpo_por = NULL WHERE empresa_id = $1`,
      [EMPRESA],
    );
    await sql(texto);
    const tabelas = await sql(
      `SELECT table_name FROM information_schema.tables WHERE table_name IN ('clientes', 'clientes_origem', 'clientes_transferencia', 'permissoes_auditoria_migracao')`,
    );
    expect(tabelas).toEqual([]);
    const funcoes = await sql(
      `SELECT proname FROM pg_proc WHERE proname IN ('clientes_origem_imutavel', 'permissoes_auditoria_migracao_imutavel')`,
    );
    expect(funcoes).toEqual([]);
    expect(
      await sql(
        `SELECT 1 FROM cargos_acesso_permissoes WHERE permissao LIKE 'clientes_%'`,
      ),
    ).toEqual([]);
    expect(
      await sql(
        `SELECT 1 FROM usuarios_permissoes WHERE permissao LIKE 'clientes_%'`,
      ),
    ).toEqual([]);
    // O que existia antes continua lá.
    expect(await permissoesDoCargo(CARGO_VER)).toEqual(["compras_visualizar"]);
    expect(await excecoes("u-negado")).toEqual({});
    expect(
      (
        await sql(
          `SELECT permitido FROM usuarios_permissoes WHERE usuario_id = 'u-negado' AND permissao = 'compras_visualizar'`,
        )
      )[0]?.["permitido"],
    ).toBe(false);
  });
});
