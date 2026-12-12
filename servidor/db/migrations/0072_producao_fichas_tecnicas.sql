-- Ficha do Produto — Estrutura e Processos, Bloco C (= entrega 6 da migração React), 10/12/2026: a Ficha Técnica sai do documento
-- cicluz-producao-v1 › fichas para tabelas (o documento fica como estava). Só cria tabelas e a carga dos 5 componentes; não muda nem
-- apaga nada que já existe. A cópia das fichas antigas é feita pelo servidor na primeira leitura (producao_copias_documento › "fichas").
CREATE TABLE "producao_componentes" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"nome" text NOT NULL,
	"ordem" smallint DEFAULT 0 NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "producao_componentes_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "producao_componentes_nome_check" CHECK (length(trim("producao_componentes"."nome")) between 1 and 40),
	CONSTRAINT "producao_componentes_ordem_check" CHECK ("producao_componentes"."ordem" >= 0)
);
--> statement-breakpoint
CREATE TABLE "producao_ficha_estrutura" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"ficha_id" text NOT NULL,
	"ordem" smallint NOT NULL,
	"componente_id" text NOT NULL,
	"produto_id" text NOT NULL,
	"quantidade" numeric(14, 4) NOT NULL,
	"unidade" text NOT NULL,
	CONSTRAINT "producao_ficha_estrutura_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "producao_ficha_estrutura_ordem_check" CHECK ("producao_ficha_estrutura"."ordem" >= 0),
	CONSTRAINT "producao_ficha_estrutura_quantidade_check" CHECK ("producao_ficha_estrutura"."quantidade" > 0),
	CONSTRAINT "producao_ficha_estrutura_unidade_check" CHECK (length(trim("producao_ficha_estrutura"."unidade")) between 1 and 10)
);
--> statement-breakpoint
CREATE TABLE "producao_ficha_etapa_apoio" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"etapa_id" text NOT NULL,
	"ordem" smallint NOT NULL,
	"tipo" text NOT NULL,
	"escopo" text NOT NULL,
	"tempo_min" numeric(10, 2) NOT NULL,
	CONSTRAINT "producao_ficha_etapa_apoio_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "producao_ficha_etapa_apoio_ordem_check" CHECK ("producao_ficha_etapa_apoio"."ordem" >= 0),
	CONSTRAINT "producao_ficha_etapa_apoio_tipo_check" CHECK (length(trim("producao_ficha_etapa_apoio"."tipo")) between 1 and 40),
	CONSTRAINT "producao_ficha_etapa_apoio_escopo_check" CHECK ("producao_ficha_etapa_apoio"."escopo" in ('equipamento', 'utensilio', 'ingrediente')),
	CONSTRAINT "producao_ficha_etapa_apoio_tempo_check" CHECK ("producao_ficha_etapa_apoio"."tempo_min" >= 0)
);
--> statement-breakpoint
CREATE TABLE "producao_ficha_etapa_bens" (
	"empresa_id" uuid NOT NULL,
	"etapa_id" text NOT NULL,
	"bem_id" text NOT NULL,
	"papel" text NOT NULL,
	"principal" boolean DEFAULT false NOT NULL,
	"ordem" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "producao_ficha_etapa_bens_pk" PRIMARY KEY("empresa_id","etapa_id","bem_id"),
	CONSTRAINT "producao_ficha_etapa_bens_papel_check" CHECK ("producao_ficha_etapa_bens"."papel" in ('equipamento', 'utensilio')),
	CONSTRAINT "producao_ficha_etapa_bens_ordem_check" CHECK ("producao_ficha_etapa_bens"."ordem" >= 0)
);
--> statement-breakpoint
CREATE TABLE "producao_ficha_etapa_itens" (
	"empresa_id" uuid NOT NULL,
	"etapa_id" text NOT NULL,
	"estrutura_id" text NOT NULL,
	CONSTRAINT "producao_ficha_etapa_itens_pk" PRIMARY KEY("empresa_id","etapa_id","estrutura_id")
);
--> statement-breakpoint
CREATE TABLE "producao_ficha_etapas" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"ficha_id" text NOT NULL,
	"ordem" smallint NOT NULL,
	"automatica" text,
	"processo_id" text,
	"processo_antigo" text,
	"alvo_componente_id" text,
	"local_id" text,
	"instrucao" text,
	"faixa_de" numeric(12, 3),
	"faixa_ate" numeric(12, 3),
	"gargalo" boolean DEFAULT false NOT NULL,
	"capacidade_min" numeric(12, 3),
	"capacidade_max" numeric(12, 3),
	"capacidade_unidade" text,
	"tempo_min" numeric(10, 2) DEFAULT '0' NOT NULL,
	"acompanhamento" text NOT NULL,
	"minutos_presos" numeric(10, 2),
	"nivel_minimo" text,
	"cargo_key" text,
	"cargo_nome" text,
	"cargos_alternativos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "producao_ficha_etapas_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "producao_ficha_etapas_ordem_check" CHECK ("producao_ficha_etapas"."ordem" >= 0),
	CONSTRAINT "producao_ficha_etapas_automatica_check" CHECK ("producao_ficha_etapas"."automatica" is null or "producao_ficha_etapas"."automatica" in ('pre_pesagem', 'separar_bases')),
	CONSTRAINT "producao_ficha_etapas_processo_check" CHECK ("producao_ficha_etapas"."processo_id" is not null or "producao_ficha_etapas"."processo_antigo" is not null),
	CONSTRAINT "producao_ficha_etapas_instrucao_check" CHECK ("producao_ficha_etapas"."instrucao" is null or length("producao_ficha_etapas"."instrucao") <= 500),
	CONSTRAINT "producao_ficha_etapas_faixa_check" CHECK (("producao_ficha_etapas"."faixa_de" is null or "producao_ficha_etapas"."faixa_de" >= 0) and ("producao_ficha_etapas"."faixa_ate" is null or "producao_ficha_etapas"."faixa_ate" >= 0) and ("producao_ficha_etapas"."faixa_de" is null or "producao_ficha_etapas"."faixa_ate" is null or "producao_ficha_etapas"."faixa_de" <= "producao_ficha_etapas"."faixa_ate")),
	CONSTRAINT "producao_ficha_etapas_capacidade_check" CHECK (("producao_ficha_etapas"."capacidade_min" is null or "producao_ficha_etapas"."capacidade_min" >= 0) and ("producao_ficha_etapas"."capacidade_max" is null or "producao_ficha_etapas"."capacidade_max" > 0) and ("producao_ficha_etapas"."capacidade_min" is null or "producao_ficha_etapas"."capacidade_max" is null or "producao_ficha_etapas"."capacidade_min" <= "producao_ficha_etapas"."capacidade_max") and ("producao_ficha_etapas"."capacidade_unidade" is null or "producao_ficha_etapas"."capacidade_unidade" in ('KG', 'LT', 'UN', 'UTS'))),
	CONSTRAINT "producao_ficha_etapas_tempo_check" CHECK ("producao_ficha_etapas"."tempo_min" >= 0),
	CONSTRAINT "producao_ficha_etapas_acompanhamento_check" CHECK ("producao_ficha_etapas"."acompanhamento" in ('com', 'sem', 'parcial')),
	CONSTRAINT "producao_ficha_etapas_presos_check" CHECK ("producao_ficha_etapas"."minutos_presos" is null or ("producao_ficha_etapas"."acompanhamento" = 'parcial' and "producao_ficha_etapas"."minutos_presos" >= 0 and "producao_ficha_etapas"."minutos_presos" <= "producao_ficha_etapas"."tempo_min")),
	CONSTRAINT "producao_ficha_etapas_nivel_check" CHECK ("producao_ficha_etapas"."nivel_minimo" is null or "producao_ficha_etapas"."nivel_minimo" in ('ajudante', 'iniciante', 'intermediario', 'avancado', 'especialista')),
	CONSTRAINT "producao_ficha_etapas_cargos_check" CHECK (jsonb_typeof("producao_ficha_etapas"."cargos_alternativos") = 'array')
);
--> statement-breakpoint
CREATE TABLE "producao_fichas_tecnicas" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"produto_id" text NOT NULL,
	"nome" text NOT NULL,
	"padrao" boolean DEFAULT false NOT NULL,
	"ativa" boolean DEFAULT true NOT NULL,
	"rende" numeric(12, 3) NOT NULL,
	"producao_de" numeric(12, 3),
	"producao_ate" numeric(12, 3),
	"peso_final_kg" numeric(12, 3),
	"peso_unitario_g" numeric(12, 3),
	"porcao_g" numeric(12, 3),
	"versao" integer DEFAULT 1 NOT NULL,
	"atualizado_por" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "producao_fichas_tecnicas_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "producao_fichas_tecnicas_padrao_ativa_check" CHECK (not "producao_fichas_tecnicas"."padrao" or "producao_fichas_tecnicas"."ativa"),
	CONSTRAINT "producao_fichas_tecnicas_nome_check" CHECK (length(trim("producao_fichas_tecnicas"."nome")) between 1 and 60),
	CONSTRAINT "producao_fichas_tecnicas_rende_check" CHECK ("producao_fichas_tecnicas"."rende" > 0),
	CONSTRAINT "producao_fichas_tecnicas_faixa_check" CHECK (("producao_fichas_tecnicas"."producao_de" is null or "producao_fichas_tecnicas"."producao_de" >= 0) and ("producao_fichas_tecnicas"."producao_ate" is null or "producao_fichas_tecnicas"."producao_ate" >= 0) and ("producao_fichas_tecnicas"."producao_de" is null or "producao_fichas_tecnicas"."producao_ate" is null or "producao_fichas_tecnicas"."producao_de" <= "producao_fichas_tecnicas"."producao_ate")),
	CONSTRAINT "producao_fichas_tecnicas_pesos_check" CHECK (("producao_fichas_tecnicas"."peso_final_kg" is null or "producao_fichas_tecnicas"."peso_final_kg" >= 0) and ("producao_fichas_tecnicas"."peso_unitario_g" is null or "producao_fichas_tecnicas"."peso_unitario_g" > 0) and ("producao_fichas_tecnicas"."porcao_g" is null or "producao_fichas_tecnicas"."porcao_g" > 0))
);
--> statement-breakpoint
ALTER TABLE "producao_componentes" ADD CONSTRAINT "producao_componentes_empresa_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ficha_estrutura" ADD CONSTRAINT "producao_ficha_estrutura_ficha_fk" FOREIGN KEY ("empresa_id","ficha_id") REFERENCES "public"."producao_fichas_tecnicas"("empresa_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ficha_estrutura" ADD CONSTRAINT "producao_ficha_estrutura_componente_fk" FOREIGN KEY ("empresa_id","componente_id") REFERENCES "public"."producao_componentes"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ficha_estrutura" ADD CONSTRAINT "producao_ficha_estrutura_produto_fk" FOREIGN KEY ("empresa_id","produto_id") REFERENCES "public"."produtos"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_apoio" ADD CONSTRAINT "producao_ficha_etapa_apoio_etapa_fk" FOREIGN KEY ("empresa_id","etapa_id") REFERENCES "public"."producao_ficha_etapas"("empresa_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_bens" ADD CONSTRAINT "producao_ficha_etapa_bens_etapa_fk" FOREIGN KEY ("empresa_id","etapa_id") REFERENCES "public"."producao_ficha_etapas"("empresa_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_bens" ADD CONSTRAINT "producao_ficha_etapa_bens_bem_fk" FOREIGN KEY ("empresa_id","bem_id") REFERENCES "public"."patrimonio_bens"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_itens" ADD CONSTRAINT "producao_ficha_etapa_itens_etapa_fk" FOREIGN KEY ("empresa_id","etapa_id") REFERENCES "public"."producao_ficha_etapas"("empresa_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_itens" ADD CONSTRAINT "producao_ficha_etapa_itens_estrutura_fk" FOREIGN KEY ("empresa_id","estrutura_id") REFERENCES "public"."producao_ficha_estrutura"("empresa_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ficha_etapas" ADD CONSTRAINT "producao_ficha_etapas_ficha_fk" FOREIGN KEY ("empresa_id","ficha_id") REFERENCES "public"."producao_fichas_tecnicas"("empresa_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ficha_etapas" ADD CONSTRAINT "producao_ficha_etapas_processo_fk" FOREIGN KEY ("empresa_id","processo_id") REFERENCES "public"."tipos_processo"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ficha_etapas" ADD CONSTRAINT "producao_ficha_etapas_alvo_fk" FOREIGN KEY ("empresa_id","alvo_componente_id") REFERENCES "public"."producao_componentes"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ficha_etapas" ADD CONSTRAINT "producao_ficha_etapas_local_fk" FOREIGN KEY ("empresa_id","local_id") REFERENCES "public"."producao_locais"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_fichas_tecnicas" ADD CONSTRAINT "producao_fichas_tecnicas_produto_fk" FOREIGN KEY ("empresa_id","produto_id") REFERENCES "public"."produtos"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "producao_componentes_nome_uq" ON "producao_componentes" USING btree ("empresa_id",lower("nome"));--> statement-breakpoint
CREATE INDEX "producao_ficha_estrutura_ficha_idx" ON "producao_ficha_estrutura" USING btree ("empresa_id","ficha_id");--> statement-breakpoint
CREATE INDEX "producao_ficha_estrutura_produto_idx" ON "producao_ficha_estrutura" USING btree ("empresa_id","produto_id");--> statement-breakpoint
CREATE INDEX "producao_ficha_etapa_apoio_etapa_idx" ON "producao_ficha_etapa_apoio" USING btree ("empresa_id","etapa_id");--> statement-breakpoint
CREATE INDEX "producao_ficha_etapa_bens_bem_idx" ON "producao_ficha_etapa_bens" USING btree ("empresa_id","bem_id");--> statement-breakpoint
CREATE UNIQUE INDEX "producao_ficha_etapa_bens_principal_uq" ON "producao_ficha_etapa_bens" USING btree ("empresa_id","etapa_id") WHERE "producao_ficha_etapa_bens"."principal";--> statement-breakpoint
CREATE INDEX "producao_ficha_etapas_ficha_idx" ON "producao_ficha_etapas" USING btree ("empresa_id","ficha_id");--> statement-breakpoint
CREATE INDEX "producao_ficha_etapas_processo_idx" ON "producao_ficha_etapas" USING btree ("empresa_id","processo_id");--> statement-breakpoint
CREATE UNIQUE INDEX "producao_ficha_etapas_gargalo_uq" ON "producao_ficha_etapas" USING btree ("empresa_id","ficha_id") WHERE "producao_ficha_etapas"."gargalo";--> statement-breakpoint
CREATE INDEX "producao_fichas_tecnicas_produto_idx" ON "producao_fichas_tecnicas" USING btree ("empresa_id","produto_id");--> statement-breakpoint
CREATE UNIQUE INDEX "producao_fichas_tecnicas_padrao_uq" ON "producao_fichas_tecnicas" USING btree ("empresa_id","produto_id") WHERE "producao_fichas_tecnicas"."padrao";
--> statement-breakpoint
-- Carga inicial dos componentes (PDF 2.1) em CADA empresa, com ids fixos; empresa criada depois recebe a mesma carga pelo servidor.
INSERT INTO "producao_componentes" ("empresa_id", "id", "nome", "ordem", "ativo")
SELECT e."id", c."id", c."nome", c."ordem", true
FROM "empresas" e
CROSS JOIN (VALUES
  ('comp-ingrediente', 'Ingrediente', 0),
  ('comp-massa', 'Massa', 1),
  ('comp-recheio', 'Recheio', 2),
  ('comp-cobertura', 'Cobertura', 3),
  ('comp-embalagem', 'Embalagem', 4)
) AS c("id", "nome", "ordem")
ON CONFLICT DO NOTHING;