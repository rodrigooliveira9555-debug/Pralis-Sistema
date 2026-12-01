import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pastaMigrations } from "@cicluz/db/migrar";

// Migration 0024 (P-72) com dados no formato ANTIGO: um Postgres à parte recebe as migrations até a 0023, ganha
// locais nos 4 níveis de antes (Área › Setor › Local › Sublocal) e só então recebe a 0024. Confere que o tipo sai
// do nível (1 = área, resto = setor), que o limite de 4 níveis caiu e que o banco recusa setor na raiz e tipo
// desconhecido. Dados fictícios; a FK da empresa fica desligada na carga (session_replication_role), os CHECK valem.

let container: StartedPostgreSqlContainer;
let pool: pg.Pool;
let pasta23: string;
const EMPRESA = "00000000-0000-4000-8000-000000000024";

beforeAll(async () => {
  container = await new PostgreSqlContainer("postgres:17-alpine").start();
  pool = new pg.Pool({ connectionString: container.getConnectionUri() });
  pasta23 = mkdtempSync(join(tmpdir(), "migr23-"));
  cpSync(pastaMigrations, pasta23, { recursive: true });
  const jornal = JSON.parse(readFileSync(join(pasta23, "meta", "_journal.json"), "utf8"));
  const depois = jornal.entries.filter((e: { idx: number }) => e.idx >= 24) as Array<{ tag: string }>;
  depois.forEach((e) => rmSync(join(pasta23, e.tag + ".sql")));
  jornal.entries = jornal.entries.filter((e: { idx: number }) => e.idx < 24);
  writeFileSync(join(pasta23, "meta", "_journal.json"), JSON.stringify(jornal));
  await migrate(drizzle(pool), { migrationsFolder: pasta23 });
}, 180000);

afterAll(async () => {
  await pool?.end();
  await container?.stop();
  if (pasta23) rmSync(pasta23, { recursive: true, force: true });
});

const inserir = (c: pg.PoolClient, valores: string) =>
  c.query(`INSERT INTO locais (empresa_id, id, pai_id, nivel, ordem, nome) VALUES ${valores}`);

describe("migration 0024: tipo área/setor nos locais e fim do limite de 4 níveis (P-72)", () => {
  it("preenche o tipo pelo nível, aceita mais de 4 níveis e recusa setor na raiz e tipo desconhecido", async () => {
    const c = await pool.connect();
    try {
      await c.query("SET session_replication_role = replica");
      await inserir(
        c,
        `('${EMPRESA}','a1',NULL,1,0,'Produção'), ('${EMPRESA}','a2',NULL,1,1,'Loja'), ('${EMPRESA}','s1','a1',2,0,'Confeitaria'),
         ('${EMPRESA}','l1','s1',3,0,'Bancada'), ('${EMPRESA}','sl1','l1',4,0,'Gaveta')`
      );
      // Antes da 0024 o quinto nível é recusado.
      await expect(inserir(c, `('${EMPRESA}','n5','sl1',5,0,'Fundo')`)).rejects.toMatchObject({ constraint: "locais_nivel_check" });
      await c.query("SET session_replication_role = DEFAULT");
    } finally {
      c.release();
    }

    await migrate(drizzle(pool), { migrationsFolder: pastaMigrations });

    const linhas = (await pool.query(`SELECT id, nivel, tipo FROM locais WHERE empresa_id = '${EMPRESA}' ORDER BY nivel, id`)).rows;
    expect(linhas).toEqual([
      { id: "a1", nivel: 1, tipo: "area" },
      { id: "a2", nivel: 1, tipo: "area" },
      { id: "s1", nivel: 2, tipo: "setor" },
      { id: "l1", nivel: 3, tipo: "setor" },
      { id: "sl1", nivel: 4, tipo: "setor" }
    ]);

    const c2 = await pool.connect();
    try {
      await c2.query("SET session_replication_role = replica");
      const com = (valores: string) => c2.query(`INSERT INTO locais (empresa_id, id, pai_id, nivel, tipo, ordem, nome) VALUES ${valores}`);
      // Área dentro de área, além de 4 níveis.
      await com(`('${EMPRESA}','x2','a2',2,'area',0,'A2'), ('${EMPRESA}','x3','x2',3,'area',0,'A3'), ('${EMPRESA}','x4','x3',4,'area',0,'A4'), ('${EMPRESA}','x5','x4',5,'setor',0,'S1')`);
      await expect(com(`('${EMPRESA}','r9',NULL,1,'setor',2,'Setor na raiz')`)).rejects.toMatchObject({ constraint: "locais_raiz_area_check" });
      await expect(com(`('${EMPRESA}','t9','a1',2,'local',9,'Tipo antigo')`)).rejects.toMatchObject({ constraint: "locais_tipo_check" });
      await expect(com(`('${EMPRESA}','z0',NULL,0,'area',3,'Nível zero')`)).rejects.toMatchObject({ constraint: "locais_nivel_check" });
      await expect(c2.query(`INSERT INTO locais (empresa_id, id, pai_id, nivel, ordem, nome) VALUES ('${EMPRESA}','sem','a1',2,9,'Sem tipo')`)).rejects.toMatchObject({ code: "23502" });
    } finally {
      await c2.query("SET session_replication_role = DEFAULT");
      c2.release();
    }
  });
});
