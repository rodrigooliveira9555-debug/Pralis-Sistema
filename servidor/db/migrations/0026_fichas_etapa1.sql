CREATE TABLE "produtos_regra_pedido" (
	"empresa_id" uuid NOT NULL,
	"produto_id" text NOT NULL,
	"processo_id" text,
	"equipamento_id" text,
	"base_do_estoque" boolean,
	"base_produto_id" text,
	"unidade" text DEFAULT 'un' NOT NULL,
	"minimo" numeric(12, 3),
	"utensilio_padrao_id" text,
	"multiplo" boolean DEFAULT true NOT NULL,
	"maximo" numeric(12, 3),
	"capacidade_hora" numeric(12, 3),
	"modelo" text,
	"modo_estoque" text,
	"janela_inicio" time,
	"janela_fim" time,
	"horario_limite" time,
	"versao" integer DEFAULT 1 NOT NULL,
	"atualizado_por" text,
	"atualizado_em" timestamp with time zone DEFAULT now(),
	CONSTRAINT "produtos_regra_pedido_empresa_id_produto_id_pk" PRIMARY KEY("empresa_id","produto_id"),
	CONSTRAINT "produtos_regra_pedido_unidade_check" CHECK ("produtos_regra_pedido"."unidade" in ('un', 'kg')),
	CONSTRAINT "produtos_regra_pedido_minimo_check" CHECK ("produtos_regra_pedido"."minimo" is null or "produtos_regra_pedido"."minimo" > 0),
	CONSTRAINT "produtos_regra_pedido_maximo_check" CHECK ("produtos_regra_pedido"."maximo" is null or "produtos_regra_pedido"."minimo" is null or "produtos_regra_pedido"."maximo" >= "produtos_regra_pedido"."minimo"),
	CONSTRAINT "produtos_regra_pedido_capacidade_check" CHECK ("produtos_regra_pedido"."capacidade_hora" is null or "produtos_regra_pedido"."capacidade_hora" > 0),
	CONSTRAINT "produtos_regra_pedido_modelo_check" CHECK ("produtos_regra_pedido"."modelo" is null or "produtos_regra_pedido"."modelo" in ('estoque', 'direto', 'estoque_horario')),
	CONSTRAINT "produtos_regra_pedido_modo_check" CHECK ("produtos_regra_pedido"."modo_estoque" is null or "produtos_regra_pedido"."modo_estoque" in ('automatico', 'semiautomatico', 'manual')),
	CONSTRAINT "produtos_regra_pedido_janela_check" CHECK ("produtos_regra_pedido"."janela_inicio" is null or "produtos_regra_pedido"."janela_fim" is null or "produtos_regra_pedido"."janela_fim" > "produtos_regra_pedido"."janela_inicio")
);
--> statement-breakpoint
CREATE TABLE "produtos_utensilios" (
	"empresa_id" uuid NOT NULL,
	"produto_id" text NOT NULL,
	"utensilio_id" text NOT NULL,
	"quantidade" numeric(12, 3) NOT NULL,
	CONSTRAINT "produtos_utensilios_empresa_id_produto_id_utensilio_id_pk" PRIMARY KEY("empresa_id","produto_id","utensilio_id"),
	CONSTRAINT "produtos_utensilios_quantidade_check" CHECK ("produtos_utensilios"."quantidade" > 0)
);
--> statement-breakpoint
ALTER TABLE "produtos_regra_pedido" ADD CONSTRAINT "produtos_regra_pedido_produto_fk" FOREIGN KEY ("empresa_id","produto_id") REFERENCES "public"."produtos"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produtos_regra_pedido" ADD CONSTRAINT "produtos_regra_pedido_processo_fk" FOREIGN KEY ("empresa_id","processo_id") REFERENCES "public"."tipos_processo"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produtos_regra_pedido" ADD CONSTRAINT "produtos_regra_pedido_equipamento_fk" FOREIGN KEY ("empresa_id","equipamento_id") REFERENCES "public"."patrimonio_bens"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produtos_regra_pedido" ADD CONSTRAINT "produtos_regra_pedido_utensilio_fk" FOREIGN KEY ("empresa_id","utensilio_padrao_id") REFERENCES "public"."patrimonio_bens"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produtos_regra_pedido" ADD CONSTRAINT "produtos_regra_pedido_base_fk" FOREIGN KEY ("empresa_id","base_produto_id") REFERENCES "public"."produtos"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produtos_utensilios" ADD CONSTRAINT "produtos_utensilios_regra_fk" FOREIGN KEY ("empresa_id","produto_id") REFERENCES "public"."produtos_regra_pedido"("empresa_id","produto_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produtos_utensilios" ADD CONSTRAINT "produtos_utensilios_utensilio_fk" FOREIGN KEY ("empresa_id","utensilio_id") REFERENCES "public"."patrimonio_bens"("empresa_id","id") ON DELETE no action ON UPDATE no action;