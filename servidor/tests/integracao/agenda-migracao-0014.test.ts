import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pastaMigrations } from "@cicluz/db/migrar";

// Migration 0014 (P-58, aprovada pelo Zé em 30/11/2026) com dados no formato ANTIGO: um Postgres à parte recebe as
// migrations até a 0013, ganha compromissos com a ação única (acao_tela/acao_quantidade) e progresso, e só então
// recebe a 0014. Confere que nada se perde: a ação vai para uma atividade, o progresso vai junto, as colunas saem.
// Dados fictícios. As chaves estrangeiras ficam desligadas na carga (session_replication_role), só para não montar
// empresa, contas e listas: as checagens (CHECK) continuam valendo.

let container: StartedPostgreSqlContainer;
let pool: pg.Pool;
let pasta13: string;
const EMPRESA = "00000000-0000-4000-8000-000000000001";

beforeAll(async () => {
  container = await new PostgreSqlContainer("public.ecr.aws/docker/library/postgres:17-alpine").start();
  pool = new pg.Pool({ connectionString: container.getConnectionUri() });
  // Cópia das migrations até a 0013 (o journal termina nela; as de depois ficam de fora, senão o drizzle pula a 0014).
  pasta13 = mkdtempSync(join(tmpdir(), "migr13-"));
  cpSync(pastaMigrations, pasta13, { recursive: true });
  const jornal = JSON.parse(readFileSync(join(pasta13, "meta", "_journal.json"), "utf8"));
  const depois = jornal.entries.filter((e: { idx: number }) => e.idx >= 14) as Array<{ tag: string }>;
  depois.forEach((e) => rmSync(join(pasta13, e.tag + ".sql")));
  jornal.entries = jornal.entries.filter((e: { idx: number }) => e.idx < 14);
  writeFileSync(join(pasta13, "meta", "_journal.json"), JSON.stringify(jornal));
  await migrate(drizzle(pool), { migrationsFolder: pasta13 });
}, 180000);

afterAll(async () => {
  await pool?.end();
  await container?.stop();
  if (pasta13) rmSync(pasta13, { recursive: true, force: true });
});

describe("migration 0014: a ação única do compromisso vira atividade (P-58)", () => {
  it("leva ação, quantidade e progresso para a atividade; executor = primeiro responsável, ou o gestor", async () => {
    const c = await pool.connect();
    try {
      await c.query("SET session_replication_role = replica");
      const base = `"empresa_id","grupo_id","gestor_id","criado_por","atualizado_por","vinculo_tela","vinculo_titulo"`;
      const vals = `'${EMPRESA}','lista-loja','u-gestor','u-gestor','u-gestor','#/saidas-mercadorias/cadastros-geral/compras-produtos','MER - Produtos'`;
      await c.query(`INSERT INTO agenda_estado (empresa_id, versao) VALUES ('${EMPRESA}', 7)`);
      // Com responsável e progresso; com subtarefa antiga; sem responsável; sem ação (não muda).
      await c.query(`INSERT INTO agenda_compromissos (${base},"id","titulo","data","acao_tela","acao_quantidade","subtarefas") VALUES
        (${vals},'ag-com-resp','Excluir 5 produtos','2026-12-01','produtos:excluir',5,'[]'),
        (${vals},'ag-com-sub','Salvar a ficha','2026-12-01','tela:salvar',2,'[{"id":"sub-1","titulo":"Separar","concluida":false,"concluidaEm":""}]'),
        (${vals},'ag-sem-resp','Cadastrar produtos',NULL,'produtos:cadastrar',1,'[]'),
        (${vals},'ag-sem-acao','Só um lembrete',NULL,NULL,NULL,'[]')`);
      await c.query(`INSERT INTO agenda_participantes (empresa_id, compromisso_id, usuario_id, responsavel, ver, concluir, ordem, criado_por) VALUES
        ('${EMPRESA}','ag-com-resp','u-ana',true,true,true,1,'u-gestor'), ('${EMPRESA}','ag-com-resp','u-bia',true,true,true,0,'u-gestor'),
        ('${EMPRESA}','ag-com-resp','u-leitor',false,true,false,0,'u-gestor')`);
      await c.query(`INSERT INTO agenda_acoes_progresso (empresa_id, compromisso_id, ocorrencia, feitas) VALUES ('${EMPRESA}','ag-com-resp','2026-12-01',3)`);
      await c.query("SET session_replication_role = DEFAULT");
    } finally {
      c.release();
    }

    await migrate(drizzle(pool), { migrationsFolder: pastaMigrations });

    const linhas = (await pool.query(`SELECT id, subtarefas FROM agenda_compromissos ORDER BY id`)).rows as Array<{ id: string; subtarefas: Array<Record<string, unknown>> }>;
    const de = (id: string) => linhas.find((l) => l.id === id)!.subtarefas;
    const [ativ] = de("ag-com-resp");
    expect(ativ).toMatchObject({ titulo: "Excluir 5 produtos", concluida: false, executorId: "u-bia", supervisorIds: [], acoes: [{ id: "acao-1", acao: "produtos:excluir", quantidade: 5, grupo: "" }] });
    expect(String(ativ!["id"])).toMatch(/^sub-acao-[0-9a-f]{20}$/);
    // A subtarefa antiga fica e a atividade nova entra depois dela.
    expect(de("ag-com-sub").map((s) => s["titulo"])).toEqual(["Separar", "Salvar a ficha"]);
    expect(de("ag-sem-resp")[0]).toMatchObject({ executorId: "u-gestor", acoes: [{ acao: "produtos:cadastrar", quantidade: 1 }] });
    expect(de("ag-sem-acao")).toEqual([]);
    // O progresso vai junto, com a atividade e a ação.
    const pr = (await pool.query(`SELECT compromisso_id, atividade_id, acao_id, feitas FROM agenda_acoes_progresso`)).rows;
    expect(pr).toEqual([{ compromisso_id: "ag-com-resp", atividade_id: ativ!["id"], acao_id: "acao-1", feitas: 3 }]);
    // As colunas antigas saíram; a versão da Agenda subiu (os aparelhos buscam tudo de novo).
    const cols = (await pool.query(`SELECT column_name FROM information_schema.columns WHERE table_name = 'agenda_compromissos' AND column_name LIKE 'acao_%'`)).rows;
    expect(cols).toEqual([]);
    expect((await pool.query(`SELECT versao FROM agenda_estado WHERE empresa_id = '${EMPRESA}'`)).rows[0].versao).toBe("8");
  });
});
