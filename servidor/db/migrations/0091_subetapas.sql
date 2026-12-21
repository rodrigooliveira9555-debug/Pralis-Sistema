-- 0091: demanda de 21/12/2026, entrega 4 (plano e SQL aprovados pelo Zé em 21/12, P-99). As sub-etapas de cada etapa da ficha técnica,
-- no desenho do Rodrigo (folha 1), e a conversão das fichas salvas: cada bem com tempo vira uma sub-etapa Patrimônio; a etapa sem bem com
-- tempo vira uma sub-etapa Patrimônio com o tempo dela; cada 5S vira uma sub-etapa (Organização → Organizar, Higiene → Higienizar; os
-- outros sensos vão para a observação); os ingredientes da etapa viram uma sub-etapa Ingredientes. As tabelas de antes (bens, 5S e
-- itens da etapa) ficam como estão: nada se apaga. Para desfazer: servidor/db/rollback/0091_subetapas.sql.
CREATE TABLE "producao_ficha_subetapa_itens" (
	"empresa_id" uuid NOT NULL,
	"subetapa_id" text NOT NULL,
	"ordem" smallint NOT NULL,
	"bem_id" text,
	"produto_id" text,
	"estrutura_id" text,
	"quantidade" numeric(12, 4),
	"unidade" text,
	"principal" boolean DEFAULT false NOT NULL,
	CONSTRAINT "producao_ficha_subetapa_itens_pk" PRIMARY KEY("empresa_id","subetapa_id","ordem"),
	CONSTRAINT "producao_ficha_subetapa_itens_um_check" CHECK (num_nonnulls("producao_ficha_subetapa_itens"."bem_id", "producao_ficha_subetapa_itens"."produto_id", "producao_ficha_subetapa_itens"."estrutura_id") = 1),
	CONSTRAINT "producao_ficha_subetapa_itens_ordem_check" CHECK ("producao_ficha_subetapa_itens"."ordem" >= 0),
	CONSTRAINT "producao_ficha_subetapa_itens_quantidade_check" CHECK ("producao_ficha_subetapa_itens"."quantidade" is null or "producao_ficha_subetapa_itens"."quantidade" > 0),
	CONSTRAINT "producao_ficha_subetapa_itens_principal_check" CHECK (not "producao_ficha_subetapa_itens"."principal" or "producao_ficha_subetapa_itens"."bem_id" is not null)
);
--> statement-breakpoint
CREATE TABLE "producao_ficha_subetapas" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"etapa_id" text NOT NULL,
	"ordem" smallint NOT NULL,
	"tipo" text NOT NULL,
	"nivel" text,
	"tarefas" text[] DEFAULT '{}'::text[] NOT NULL,
	"tempo_min" numeric(12, 4) DEFAULT '0' NOT NULL,
	"tempo_modo" text DEFAULT 'fixo' NOT NULL,
	"acompanhamento" text DEFAULT 'com' NOT NULL,
	"minutos_presos" numeric(12, 4),
	"junto_anterior" boolean DEFAULT false NOT NULL,
	"observacao" text,
	"origem" text,
	CONSTRAINT "producao_ficha_subetapas_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "producao_ficha_subetapas_ordem_check" CHECK ("producao_ficha_subetapas"."ordem" >= 0),
	CONSTRAINT "producao_ficha_subetapas_tipo_check" CHECK ("producao_ficha_subetapas"."tipo" in ('patrimonio', 'embalagem', 'limpeza', 'ingredientes')),
	CONSTRAINT "producao_ficha_subetapas_nivel_check" CHECK ("producao_ficha_subetapas"."nivel" is null or "producao_ficha_subetapas"."nivel" in ('ajudante', 'iniciante', 'intermediario', 'avancado', 'especialista')),
	CONSTRAINT "producao_ficha_subetapas_tarefas_check" CHECK ("producao_ficha_subetapas"."tarefas" <@ ARRAY['organizar', 'higienizar', 'deslocar', 'conferir']::text[]),
	CONSTRAINT "producao_ficha_subetapas_tempo_check" CHECK ("producao_ficha_subetapas"."tempo_min" >= 0),
	CONSTRAINT "producao_ficha_subetapas_modo_check" CHECK ("producao_ficha_subetapas"."tempo_modo" in ('fixo', 'por_unidade', 'por_ciclo')),
	CONSTRAINT "producao_ficha_subetapas_acompanhamento_check" CHECK ("producao_ficha_subetapas"."acompanhamento" in ('com', 'sem', 'parcial')),
	CONSTRAINT "producao_ficha_subetapas_presos_check" CHECK ("producao_ficha_subetapas"."minutos_presos" is null or ("producao_ficha_subetapas"."acompanhamento" = 'parcial' and "producao_ficha_subetapas"."minutos_presos" >= 0 and "producao_ficha_subetapas"."minutos_presos" <= "producao_ficha_subetapas"."tempo_min")),
	CONSTRAINT "producao_ficha_subetapas_observacao_check" CHECK ("producao_ficha_subetapas"."observacao" is null or length("producao_ficha_subetapas"."observacao") <= 500),
	CONSTRAINT "producao_ficha_subetapas_origem_check" CHECK ("producao_ficha_subetapas"."origem" is null or "producao_ficha_subetapas"."origem" in ('bem', 'etapa', '5s', 'itens'))
);
--> statement-breakpoint
ALTER TABLE "producao_ficha_subetapa_itens" ADD CONSTRAINT "producao_ficha_subetapa_itens_subetapa_fk" FOREIGN KEY ("empresa_id","subetapa_id") REFERENCES "public"."producao_ficha_subetapas"("empresa_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ficha_subetapa_itens" ADD CONSTRAINT "producao_ficha_subetapa_itens_bem_fk" FOREIGN KEY ("empresa_id","bem_id") REFERENCES "public"."patrimonio_bens"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ficha_subetapa_itens" ADD CONSTRAINT "producao_ficha_subetapa_itens_produto_fk" FOREIGN KEY ("empresa_id","produto_id") REFERENCES "public"."produtos"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ficha_subetapa_itens" ADD CONSTRAINT "producao_ficha_subetapa_itens_estrutura_fk" FOREIGN KEY ("empresa_id","estrutura_id") REFERENCES "public"."producao_ficha_estrutura"("empresa_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ficha_subetapas" ADD CONSTRAINT "producao_ficha_subetapas_etapa_fk" FOREIGN KEY ("empresa_id","etapa_id") REFERENCES "public"."producao_ficha_etapas"("empresa_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "producao_ficha_subetapa_itens_bem_idx" ON "producao_ficha_subetapa_itens" USING btree ("empresa_id","bem_id");--> statement-breakpoint
CREATE INDEX "producao_ficha_subetapa_itens_produto_idx" ON "producao_ficha_subetapa_itens" USING btree ("empresa_id","produto_id");--> statement-breakpoint
CREATE INDEX "producao_ficha_subetapas_etapa_idx" ON "producao_ficha_subetapas" USING btree ("empresa_id","etapa_id");
--> statement-breakpoint
-- 1. Cada bem com tempo próprio vira uma sub-etapa Patrimônio (o tempo, o modo, o acompanhamento e o "junto" dele; o nível da etapa).
INSERT INTO "producao_ficha_subetapas" ("empresa_id", "id", "etapa_id", "ordem", "tipo", "nivel", "tarefas", "tempo_min", "tempo_modo", "acompanhamento", "minutos_presos", "junto_anterior", "origem")
SELECT b."empresa_id", 'sub-' || b."etapa_id" || '-b' || b."ordem", b."etapa_id", b."ordem", 'patrimonio', e."nivel_minimo", '{}'::text[], b."tempo_min",
  coalesce(b."tempo_modo", 'por_ciclo'), b."acompanhamento", CASE WHEN b."acompanhamento" = 'parcial' THEN b."minutos_presos" END,
  b."junto_anterior" AND row_number() OVER (PARTITION BY b."empresa_id", b."etapa_id" ORDER BY b."ordem") > 1, 'bem'
FROM "producao_ficha_etapa_bens" b
JOIN "producao_ficha_etapas" e ON e."empresa_id" = b."empresa_id" AND e."id" = b."etapa_id"
WHERE b."tempo_min" IS NOT NULL AND b."acompanhamento" IS NOT NULL;
--> statement-breakpoint
INSERT INTO "producao_ficha_subetapa_itens" ("empresa_id", "subetapa_id", "ordem", "bem_id", "principal")
SELECT b."empresa_id", 'sub-' || b."etapa_id" || '-b' || b."ordem", 0, b."bem_id", b."principal"
FROM "producao_ficha_etapa_bens" b
WHERE b."tempo_min" IS NOT NULL AND b."acompanhamento" IS NOT NULL;
--> statement-breakpoint
-- 2. A etapa sem bem com tempo vira uma sub-etapa Patrimônio com o tempo da própria etapa (se ela tem tempo ou bens).
INSERT INTO "producao_ficha_subetapas" ("empresa_id", "id", "etapa_id", "ordem", "tipo", "nivel", "tarefas", "tempo_min", "tempo_modo", "acompanhamento", "minutos_presos", "junto_anterior", "origem")
SELECT e."empresa_id", 'sub-' || e."id" || '-e', e."id", 0, 'patrimonio', e."nivel_minimo", '{}'::text[], e."tempo_min", e."tempo_modo", e."acompanhamento",
  CASE WHEN e."acompanhamento" = 'parcial' THEN e."minutos_presos" END, false, 'etapa'
FROM "producao_ficha_etapas" e
WHERE NOT EXISTS (SELECT 1 FROM "producao_ficha_etapa_bens" b WHERE b."empresa_id" = e."empresa_id" AND b."etapa_id" = e."id" AND b."tempo_min" IS NOT NULL AND b."acompanhamento" IS NOT NULL)
  AND (e."tempo_min" > 0 OR EXISTS (SELECT 1 FROM "producao_ficha_etapa_bens" b WHERE b."empresa_id" = e."empresa_id" AND b."etapa_id" = e."id"));
--> statement-breakpoint
-- 3. Os bens sem tempo entram como itens da primeira sub-etapa Patrimônio da etapa (a do passo 1 de menor ordem, ou a do passo 2).
INSERT INTO "producao_ficha_subetapa_itens" ("empresa_id", "subetapa_id", "ordem", "bem_id", "principal")
SELECT b."empresa_id", s."id",
  (SELECT count(*) FROM "producao_ficha_subetapa_itens" i WHERE i."empresa_id" = s."empresa_id" AND i."subetapa_id" = s."id") + row_number() OVER (PARTITION BY b."empresa_id", b."etapa_id" ORDER BY b."ordem") - 1,
  b."bem_id", b."principal"
FROM "producao_ficha_etapa_bens" b
JOIN LATERAL (
  SELECT x."empresa_id", x."id" FROM "producao_ficha_subetapas" x
  WHERE x."empresa_id" = b."empresa_id" AND x."etapa_id" = b."etapa_id" AND x."origem" IN ('bem', 'etapa')
  ORDER BY x."ordem" LIMIT 1
) s ON true
WHERE b."tempo_min" IS NULL OR b."acompanhamento" IS NULL;
--> statement-breakpoint
-- 4. Cada 5S vira uma sub-etapa: o "onde" dá o tipo e o senso dá a tarefa; Utilização, Padronização e Disciplina vão para a observação.
INSERT INTO "producao_ficha_subetapas" ("empresa_id", "id", "etapa_id", "ordem", "tipo", "nivel", "tarefas", "tempo_min", "tempo_modo", "acompanhamento", "observacao", "origem")
SELECT a."empresa_id", 'sub-' || a."id", a."etapa_id", 40 + a."ordem",
  CASE WHEN a."escopo" = 'ingrediente' THEN 'ingredientes' ELSE 'patrimonio' END, e."nivel_minimo",
  CASE a."senso" WHEN 'organizacao' THEN ARRAY['organizar']::text[] WHEN 'higiene' THEN ARRAY['higienizar']::text[] ELSE '{}'::text[] END,
  a."tempo_min", a."tempo_modo", 'com',
  CASE
    WHEN a."senso" IN ('utilizacao', 'padronizacao', 'disciplina') THEN
      'Senso do 5S de antes: ' || CASE a."senso" WHEN 'utilizacao' THEN 'Utilização' WHEN 'padronizacao' THEN 'Padronização' ELSE 'Disciplina' END || coalesce(' (' || a."tipo" || ')', '')
    ELSE a."tipo"
  END,
  '5s'
FROM "producao_ficha_etapa_apoio" a
JOIN "producao_ficha_etapas" e ON e."empresa_id" = a."empresa_id" AND e."id" = a."etapa_id";
--> statement-breakpoint
-- Os bens do 5S; sem bem marcado (= todos os da etapa daquele papel), os bens da etapa com esse papel.
INSERT INTO "producao_ficha_subetapa_itens" ("empresa_id", "subetapa_id", "ordem", "bem_id")
SELECT x."empresa_id", x."subetapa_id", row_number() OVER (PARTITION BY x."empresa_id", x."subetapa_id" ORDER BY x."bem_id") - 1, x."bem_id"
FROM (
  SELECT ab."empresa_id", 'sub-' || ab."apoio_id" AS "subetapa_id", ab."bem_id"
  FROM "producao_ficha_etapa_apoio_bens" ab
  UNION
  SELECT a."empresa_id", 'sub-' || a."id", b."bem_id"
  FROM "producao_ficha_etapa_apoio" a
  JOIN "producao_ficha_etapa_bens" b ON b."empresa_id" = a."empresa_id" AND b."etapa_id" = a."etapa_id" AND b."papel" = a."escopo"
  WHERE a."escopo" IN ('equipamento', 'utensilio')
    AND NOT EXISTS (SELECT 1 FROM "producao_ficha_etapa_apoio_bens" ab WHERE ab."empresa_id" = a."empresa_id" AND ab."apoio_id" = a."id")
) x;
--> statement-breakpoint
-- 5. Os ingredientes da etapa viram uma sub-etapa Ingredientes (só marca as linhas da estrutura; tempo 0).
INSERT INTO "producao_ficha_subetapas" ("empresa_id", "id", "etapa_id", "ordem", "tipo", "tempo_min", "tempo_modo", "acompanhamento", "origem")
SELECT DISTINCT i."empresa_id", 'sub-' || i."etapa_id" || '-i', i."etapa_id", 90, 'ingredientes', 0, 'fixo', 'com', 'itens'
FROM "producao_ficha_etapa_itens" i;
--> statement-breakpoint
INSERT INTO "producao_ficha_subetapa_itens" ("empresa_id", "subetapa_id", "ordem", "estrutura_id")
SELECT i."empresa_id", 'sub-' || i."etapa_id" || '-i', row_number() OVER (PARTITION BY i."empresa_id", i."etapa_id" ORDER BY s."ordem", i."estrutura_id") - 1, i."estrutura_id"
FROM "producao_ficha_etapa_itens" i
JOIN "producao_ficha_estrutura" s ON s."empresa_id" = i."empresa_id" AND s."id" = i."estrutura_id";