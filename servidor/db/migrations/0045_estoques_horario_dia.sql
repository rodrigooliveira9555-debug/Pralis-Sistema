CREATE TABLE "estoques_horario_fechamentos" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"data" date NOT NULL,
	"estoque_id" text NOT NULL,
	"por" text,
	"em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "estoques_horario_fechamentos_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "estoques_horario_fechamentos_dia_uq" UNIQUE("empresa_id","data","estoque_id")
);
--> statement-breakpoint
CREATE TABLE "estoques_horario_movimentos" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"data" date NOT NULL,
	"estoque_id" text NOT NULL,
	"produto_id" text NOT NULL,
	"tipo" text NOT NULL,
	"quantidade" numeric(12, 3) NOT NULL,
	"origem_id" text,
	"por" text,
	"em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "estoques_horario_movimentos_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "estoques_horario_movimentos_tipo_check" CHECK ("estoques_horario_movimentos"."tipo" in ('entrada_producao', 'puxada', 'ajuste_contagem', 'sobra_para_proximo', 'sobra_recebida', 'reaproveitamento', 'perda')),
	CONSTRAINT "estoques_horario_movimentos_quantidade_check" CHECK ("estoques_horario_movimentos"."quantidade" <> 0)
);
--> statement-breakpoint
ALTER TABLE "estoques_horario_fechamentos" ADD CONSTRAINT "estoques_horario_fechamentos_estoque_fk" FOREIGN KEY ("empresa_id","estoque_id") REFERENCES "public"."estoques_horario"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estoques_horario_movimentos" ADD CONSTRAINT "estoques_horario_movimentos_estoque_fk" FOREIGN KEY ("empresa_id","estoque_id") REFERENCES "public"."estoques_horario"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estoques_horario_movimentos" ADD CONSTRAINT "estoques_horario_movimentos_produto_fk" FOREIGN KEY ("empresa_id","produto_id") REFERENCES "public"."produtos"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "estoques_horario_movimentos_dia_idx" ON "estoques_horario_movimentos" USING btree ("empresa_id","data","estoque_id");--> statement-breakpoint
CREATE UNIQUE INDEX "estoques_horario_movimentos_origem_uq" ON "estoques_horario_movimentos" USING btree ("empresa_id","tipo","origem_id","produto_id") WHERE "estoques_horario_movimentos"."origem_id" is not null;