-- 0024 (P-72, Rodrigo, 01/12/2026; AGUARDANDO APROVAÇÃO): DES - Área / Setor / Local deixa de ser Área › Setor › Local ›
-- Sublocal (4 níveis fixos). Área pode ficar dentro de área sem limite; setor só dentro de área ou de setor (até
-- Setor › Subsetor › Subsetor). Cada local ganha o tipo; os que já existem recebem o tipo pelo nível, como o site deduz
-- (nível 1 = área, o resto = setor). O limite de 4 níveis cai (fica só nível >= 1) e a raiz passa a ser sempre área.
-- "locais" é projeção do documento cicluz-location-tree-v1: a API (regra 2 do projetor) reconstrói tudo no boot.
-- Plano de reversão: servidor/db/rollback/0024_locais_tipo_area_setor.sql.
ALTER TABLE "locais" ADD COLUMN "tipo" text;--> statement-breakpoint
UPDATE "locais" SET "tipo" = CASE WHEN "nivel" = 1 THEN 'area' ELSE 'setor' END;--> statement-breakpoint
ALTER TABLE "locais" ALTER COLUMN "tipo" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "locais" ADD CONSTRAINT "locais_tipo_check" CHECK ("locais"."tipo" in ('area', 'setor'));--> statement-breakpoint
ALTER TABLE "locais" ADD CONSTRAINT "locais_raiz_area_check" CHECK ("locais"."pai_id" is not null or "locais"."tipo" = 'area');--> statement-breakpoint
ALTER TABLE "locais" DROP CONSTRAINT "locais_nivel_check";--> statement-breakpoint
ALTER TABLE "locais" ADD CONSTRAINT "locais_nivel_check" CHECK ("locais"."nivel" >= 1);
