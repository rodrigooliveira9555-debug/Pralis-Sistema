CREATE TABLE "estoques_horario" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"nome" text NOT NULL,
	"janela_inicio" time NOT NULL,
	"janela_fim" time NOT NULL,
	"forma" text NOT NULL,
	"regra_sobra" text NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"criado_por" text,
	"atualizado_por" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "estoques_horario_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "estoques_horario_janela_check" CHECK ("estoques_horario"."janela_fim" > "estoques_horario"."janela_inicio"),
	CONSTRAINT "estoques_horario_forma_check" CHECK ("estoques_horario"."forma" in ('automatico', 'manual')),
	CONSTRAINT "estoques_horario_sobra_check" CHECK ("estoques_horario"."regra_sobra" in ('proximo', 'reaproveitamento', 'perda'))
);
--> statement-breakpoint
CREATE TABLE "produtos_estoques_horario" (
	"empresa_id" uuid NOT NULL,
	"estoque_id" text NOT NULL,
	"produto_id" text NOT NULL,
	"quantidade_padrao" numeric(12, 3),
	"horario_limite" time,
	CONSTRAINT "produtos_estoques_horario_pk" PRIMARY KEY("empresa_id","estoque_id","produto_id"),
	CONSTRAINT "produtos_estoques_horario_quantidade_check" CHECK ("produtos_estoques_horario"."quantidade_padrao" is null or "produtos_estoques_horario"."quantidade_padrao" > 0)
);
--> statement-breakpoint
ALTER TABLE "produtos_estoques_horario" ADD CONSTRAINT "produtos_estoques_horario_estoque_fk" FOREIGN KEY ("empresa_id","estoque_id") REFERENCES "public"."estoques_horario"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produtos_estoques_horario" ADD CONSTRAINT "produtos_estoques_horario_produto_fk" FOREIGN KEY ("empresa_id","produto_id") REFERENCES "public"."produtos"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "estoques_horario_nome_uq" ON "estoques_horario" USING btree ("empresa_id",lower(btrim("nome")));--> statement-breakpoint
CREATE INDEX "produtos_estoques_horario_produto_idx" ON "produtos_estoques_horario" USING btree ("empresa_id","produto_id");