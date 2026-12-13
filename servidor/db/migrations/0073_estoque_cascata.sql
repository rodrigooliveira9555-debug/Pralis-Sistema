CREATE TABLE "produtos_estoque_niveis" (
	"empresa_id" uuid NOT NULL,
	"produto_id" text NOT NULL,
	"id" text NOT NULL,
	"ordem" smallint NOT NULL,
	"nome" text NOT NULL,
	"minimo" numeric(12, 3),
	"maximo" numeric(12, 3),
	"bem_id" text,
	"setor_id" text,
	"tempo_alimentacao_h" numeric(6, 2),
	"atualizado_por" text,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "produtos_estoque_niveis_pk" PRIMARY KEY("empresa_id","produto_id","id"),
	CONSTRAINT "produtos_estoque_niveis_ordem_check" CHECK ("produtos_estoque_niveis"."ordem" between 1 and 9),
	CONSTRAINT "produtos_estoque_niveis_nome_check" CHECK (length(btrim("produtos_estoque_niveis"."nome")) between 1 and 40),
	CONSTRAINT "produtos_estoque_niveis_minimo_check" CHECK ("produtos_estoque_niveis"."minimo" is null or "produtos_estoque_niveis"."minimo" >= 0),
	CONSTRAINT "produtos_estoque_niveis_maximo_check" CHECK ("produtos_estoque_niveis"."maximo" is null or ("produtos_estoque_niveis"."maximo" > 0 and ("produtos_estoque_niveis"."minimo" is null or "produtos_estoque_niveis"."maximo" >= "produtos_estoque_niveis"."minimo"))),
	CONSTRAINT "produtos_estoque_niveis_tempo_check" CHECK ("produtos_estoque_niveis"."tempo_alimentacao_h" is null or "produtos_estoque_niveis"."tempo_alimentacao_h" > 0)
);
--> statement-breakpoint
CREATE TABLE "produtos_estoque_niveis_movimentos" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"produto_id" text NOT NULL,
	"nivel_id" text NOT NULL,
	"tipo" text NOT NULL,
	"quantidade" numeric(12, 3) NOT NULL,
	"disponivel_em" timestamp with time zone,
	"origem_id" text,
	"por" text,
	"em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "produtos_estoque_niveis_movimentos_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "produtos_estoque_niveis_movimentos_tipo_check" CHECK ("produtos_estoque_niveis_movimentos"."tipo" in ('entrada_producao', 'transferencia_saida', 'transferencia_entrada', 'ajuste_contagem')),
	CONSTRAINT "produtos_estoque_niveis_movimentos_quantidade_check" CHECK ("produtos_estoque_niveis_movimentos"."quantidade" <> 0),
	CONSTRAINT "produtos_estoque_niveis_movimentos_sinal_check" CHECK (("produtos_estoque_niveis_movimentos"."tipo" in ('entrada_producao', 'transferencia_entrada') and "produtos_estoque_niveis_movimentos"."quantidade" > 0) or ("produtos_estoque_niveis_movimentos"."tipo" = 'transferencia_saida' and "produtos_estoque_niveis_movimentos"."quantidade" < 0) or "produtos_estoque_niveis_movimentos"."tipo" = 'ajuste_contagem')
);
--> statement-breakpoint
ALTER TABLE "produtos_estoque_niveis" ADD CONSTRAINT "produtos_estoque_niveis_produto_fk" FOREIGN KEY ("empresa_id","produto_id") REFERENCES "public"."produtos"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produtos_estoque_niveis" ADD CONSTRAINT "produtos_estoque_niveis_bem_fk" FOREIGN KEY ("empresa_id","bem_id") REFERENCES "public"."patrimonio_bens"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produtos_estoque_niveis_movimentos" ADD CONSTRAINT "produtos_estoque_niveis_movimentos_produto_fk" FOREIGN KEY ("empresa_id","produto_id") REFERENCES "public"."produtos"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "produtos_estoque_niveis_ordem_uq" ON "produtos_estoque_niveis" USING btree ("empresa_id","produto_id","ordem");--> statement-breakpoint
CREATE UNIQUE INDEX "produtos_estoque_niveis_nome_uq" ON "produtos_estoque_niveis" USING btree ("empresa_id","produto_id",lower(btrim("nome")));--> statement-breakpoint
CREATE INDEX "produtos_estoque_niveis_bem_idx" ON "produtos_estoque_niveis" USING btree ("empresa_id","bem_id");--> statement-breakpoint
CREATE INDEX "produtos_estoque_niveis_movimentos_produto_idx" ON "produtos_estoque_niveis_movimentos" USING btree ("empresa_id","produto_id","nivel_id");--> statement-breakpoint
CREATE UNIQUE INDEX "produtos_estoque_niveis_movimentos_origem_uq" ON "produtos_estoque_niveis_movimentos" USING btree ("empresa_id","tipo","origem_id") WHERE "produtos_estoque_niveis_movimentos"."origem_id" is not null;