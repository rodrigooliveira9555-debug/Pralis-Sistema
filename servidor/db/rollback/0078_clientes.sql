-- Plano de reversão da migration 0078 (clientes no servidor, P-71, 12/12/2026). NÃO é executado pelo drizzle: rode à mão, só se for
-- preciso desfazer, e volte a API e o site para a versão anterior junto (as chaves clientes_* deixam de existir no código).
-- ATENÇÃO: desfazer APAGA os clientes copiados para a tabela e os originais guardados (clientes_origem). Antes, exporte:
--   \copy (select * from clientes) to 'clientes.csv' csv header
--   \copy (select * from clientes_origem) to 'clientes_origem.csv' csv header
--   \copy (select * from clientes_transferencia) to 'clientes_transferencia.csv' csv header
--   \copy (select * from permissoes_auditoria_migracao) to 'permissoes_auditoria_migracao.csv' csv header
-- Se os clientes já saíram do documento cicluz-compras-v1 (documento_limpo_em preenchido), a tabela é o único lugar deles: a
-- reversão para aqui sozinha; primeiro devolva os clientes ao documento.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "clientes_transferencia" WHERE "documento_limpo_em" IS NOT NULL) THEN
    RAISE EXCEPTION 'Os clientes já saíram do documento em alguma empresa: devolva-os ao documento antes de desfazer a 0078';
  END IF;
END $$;
-- Tira as permissões de clientes dos cargos e das exceções por pessoa (as dadas pela 0078 e as que alguém deu depois).
DELETE FROM "cargos_acesso_permissoes" WHERE "permissao" IN ('clientes_visualizar', 'clientes_cadastrar');
DELETE FROM "usuarios_permissoes" WHERE "permissao" IN ('clientes_visualizar', 'clientes_cadastrar');
DROP TABLE IF EXISTS "permissoes_auditoria_migracao";
DROP TABLE IF EXISTS "clientes_transferencia";
DROP TABLE IF EXISTS "clientes_origem";
DROP TABLE IF EXISTS "clientes";
DROP FUNCTION IF EXISTS "clientes_origem_imutavel"();
DROP FUNCTION IF EXISTS "permissoes_auditoria_migracao_imutavel"();
-- Depois, tire a linha da 0078 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos
-- da 0078 (db/migrations/0078_clientes.sql, meta/0078_snapshot.json e a entrada do meta/_journal.json).
