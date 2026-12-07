CREATE TABLE "uniforme_cargo_pecas" (
	"empresa_id" uuid NOT NULL,
	"cargo_chave" text NOT NULL,
	"peca_id" text NOT NULL,
	"quantidade" smallint NOT NULL,
	CONSTRAINT "uniforme_cargo_pecas_empresa_id_cargo_chave_peca_id_pk" PRIMARY KEY("empresa_id","cargo_chave","peca_id"),
	CONSTRAINT "uniforme_cargo_pecas_qtd_check" CHECK ("uniforme_cargo_pecas"."quantidade" BETWEEN 1 AND 3)
);
--> statement-breakpoint
CREATE TABLE "uniforme_cargos" (
	"empresa_id" uuid NOT NULL,
	"cargo_chave" text NOT NULL,
	"cargo_nome" text NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"atualizado_por" text NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uniforme_cargos_empresa_id_cargo_chave_pk" PRIMARY KEY("empresa_id","cargo_chave")
);
--> statement-breakpoint
CREATE TABLE "uniforme_compra_itens" (
	"empresa_id" uuid NOT NULL,
	"compra_id" text NOT NULL,
	"peca_id" text NOT NULL,
	"quantidade" integer NOT NULL,
	"valor_unitario_centavos" integer NOT NULL,
	CONSTRAINT "uniforme_compra_itens_empresa_id_compra_id_peca_id_pk" PRIMARY KEY("empresa_id","compra_id","peca_id"),
	CONSTRAINT "uniforme_compra_itens_qtd_check" CHECK ("uniforme_compra_itens"."quantidade" >= 1),
	CONSTRAINT "uniforme_compra_itens_valor_check" CHECK ("uniforme_compra_itens"."valor_unitario_centavos" > 0)
);
--> statement-breakpoint
CREATE TABLE "uniforme_compras" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"data" date NOT NULL,
	"fornecedor_id" text,
	"fornecedor_nome" text,
	"whatsapp" text,
	"situacao" text DEFAULT 'ativo' NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uniforme_compras_empresa_id_id_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "uniforme_compras_situacao_check" CHECK ("uniforme_compras"."situacao" IN ('ativo','corrigido','cancelado')),
	CONSTRAINT "uniforme_compras_whatsapp_check" CHECK ("uniforme_compras"."whatsapp" IS NULL OR "uniforme_compras"."whatsapp" ~ '^[0-9]{10,11}$')
);
--> statement-breakpoint
CREATE TABLE "uniforme_movimento_itens" (
	"empresa_id" uuid NOT NULL,
	"movimento_id" text NOT NULL,
	"peca_id" text NOT NULL,
	"quantidade" integer NOT NULL,
	"valor_unitario_centavos" integer,
	CONSTRAINT "uniforme_movimento_itens_empresa_id_movimento_id_peca_id_pk" PRIMARY KEY("empresa_id","movimento_id","peca_id"),
	CONSTRAINT "uniforme_movimento_itens_qtd_check" CHECK ("uniforme_movimento_itens"."quantidade" >= 1),
	CONSTRAINT "uniforme_movimento_itens_valor_check" CHECK ("uniforme_movimento_itens"."valor_unitario_centavos" IS NULL OR "uniforme_movimento_itens"."valor_unitario_centavos" > 0)
);
--> statement-breakpoint
CREATE TABLE "uniforme_movimentos" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"tipo" text NOT NULL,
	"data" date NOT NULL,
	"colaborador_id" text,
	"colaborador_nome" text NOT NULL,
	"cargo_nome" text,
	"devolucao_de" text,
	"situacao" text DEFAULT 'ativo' NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uniforme_movimentos_empresa_id_id_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "uniforme_movimentos_tipo_check" CHECK ("uniforme_movimentos"."tipo" IN ('entregue','vendido','devolvido','descartado')),
	CONSTRAINT "uniforme_movimentos_situacao_check" CHECK ("uniforme_movimentos"."situacao" IN ('ativo','corrigido','cancelado')),
	CONSTRAINT "uniforme_movimentos_origem_check" CHECK ("uniforme_movimentos"."devolucao_de" IS NULL OR "uniforme_movimentos"."tipo" = 'devolvido')
);
--> statement-breakpoint
CREATE TABLE "uniforme_pecas" (
	"empresa_id" uuid NOT NULL,
	"peca_id" text NOT NULL,
	"estoque_inicial" integer,
	"custo_centavos" integer,
	"venda_centavos" integer,
	"versao" integer DEFAULT 1 NOT NULL,
	"atualizado_por" text NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uniforme_pecas_empresa_id_peca_id_pk" PRIMARY KEY("empresa_id","peca_id"),
	CONSTRAINT "uniforme_pecas_id_check" CHECK ("uniforme_pecas"."peca_id" ~ '^uni-[0-9]{2,}$'),
	CONSTRAINT "uniforme_pecas_inicial_check" CHECK ("uniforme_pecas"."estoque_inicial" IS NULL OR "uniforme_pecas"."estoque_inicial" >= 0),
	CONSTRAINT "uniforme_pecas_custo_check" CHECK ("uniforme_pecas"."custo_centavos" IS NULL OR "uniforme_pecas"."custo_centavos" > 0),
	CONSTRAINT "uniforme_pecas_venda_check" CHECK ("uniforme_pecas"."venda_centavos" IS NULL OR "uniforme_pecas"."venda_centavos" > 0)
);
--> statement-breakpoint
ALTER TABLE "uniforme_cargo_pecas" ADD CONSTRAINT "uniforme_cargo_pecas_cargo_fk" FOREIGN KEY ("empresa_id","cargo_chave") REFERENCES "public"."uniforme_cargos"("empresa_id","cargo_chave") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uniforme_cargos" ADD CONSTRAINT "uniforme_cargos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uniforme_compra_itens" ADD CONSTRAINT "uniforme_compra_itens_compra_fk" FOREIGN KEY ("empresa_id","compra_id") REFERENCES "public"."uniforme_compras"("empresa_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uniforme_compras" ADD CONSTRAINT "uniforme_compras_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uniforme_movimento_itens" ADD CONSTRAINT "uniforme_movimento_itens_movimento_fk" FOREIGN KEY ("empresa_id","movimento_id") REFERENCES "public"."uniforme_movimentos"("empresa_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uniforme_movimentos" ADD CONSTRAINT "uniforme_movimentos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uniforme_movimentos" ADD CONSTRAINT "uniforme_movimentos_colaborador_fk" FOREIGN KEY ("empresa_id","colaborador_id") REFERENCES "public"."colaboradores"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uniforme_movimentos" ADD CONSTRAINT "uniforme_movimentos_origem_fk" FOREIGN KEY ("empresa_id","devolucao_de") REFERENCES "public"."uniforme_movimentos"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uniforme_pecas" ADD CONSTRAINT "uniforme_pecas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "uniforme_movimentos_colaborador_idx" ON "uniforme_movimentos" USING btree ("empresa_id","colaborador_id");