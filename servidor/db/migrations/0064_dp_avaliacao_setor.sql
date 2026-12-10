CREATE TABLE "dp_avaliacoes_setor" (
	"empresa_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"local_id" text NOT NULL,
	"avaliado_por" text NOT NULL,
	"avaliado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"observacao" text DEFAULT '' NOT NULL,
	CONSTRAINT "dp_avaliacoes_setor_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "dp_avaliacoes_setor_observacao_check" CHECK (char_length("dp_avaliacoes_setor"."observacao") <= 500)
);
--> statement-breakpoint
CREATE TABLE "dp_avaliacoes_setor_itens" (
	"empresa_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"avaliacao_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"bem_id" text,
	"produto_id" text,
	"nome" text NOT NULL,
	"estado" text,
	"motivo" text,
	"detalhe" text DEFAULT '' NOT NULL,
	"sugestao" text DEFAULT '' NOT NULL,
	"quantidade" numeric(12, 3),
	"situacao" text NOT NULL,
	"prazo" date,
	"manutencao_id" text,
	"solicitacao_ref" text,
	"decidido_por" text,
	"decidido_em" timestamp with time zone,
	"motivo_descarte" text DEFAULT '' NOT NULL,
	CONSTRAINT "dp_avaliacoes_setor_itens_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "dp_avaliacoes_setor_itens_tipo_check" CHECK (("dp_avaliacoes_setor_itens"."tipo" = 'bem' AND "dp_avaliacoes_setor_itens"."produto_id" IS NULL AND "dp_avaliacoes_setor_itens"."quantidade" IS NULL AND "dp_avaliacoes_setor_itens"."estado" IN ('funciona', 'parcial', 'nao_funciona', 'faltando') AND ("dp_avaliacoes_setor_itens"."bem_id" IS NOT NULL OR "dp_avaliacoes_setor_itens"."estado" = 'faltando')) OR ("dp_avaliacoes_setor_itens"."tipo" = 'insumo' AND "dp_avaliacoes_setor_itens"."bem_id" IS NULL AND "dp_avaliacoes_setor_itens"."estado" IS NULL AND "dp_avaliacoes_setor_itens"."motivo" IS NULL AND "dp_avaliacoes_setor_itens"."quantidade" > 0)),
	CONSTRAINT "dp_avaliacoes_setor_itens_motivo_check" CHECK ("dp_avaliacoes_setor_itens"."motivo" IS NULL OR "dp_avaliacoes_setor_itens"."motivo" IN ('falta_peca', 'defeito_desgaste', 'limpeza_manutencao', 'uso_inadequado')),
	CONSTRAINT "dp_avaliacoes_setor_itens_situacao_check" CHECK ("dp_avaliacoes_setor_itens"."situacao" IN ('ok', 'pendente', 'confirmada', 'descartada') AND (("dp_avaliacoes_setor_itens"."situacao" = 'ok') = ("dp_avaliacoes_setor_itens"."tipo" = 'bem' AND "dp_avaliacoes_setor_itens"."estado" = 'funciona')) AND (("dp_avaliacoes_setor_itens"."decidido_em" IS NULL) = ("dp_avaliacoes_setor_itens"."situacao" IN ('ok', 'pendente'))) AND (("dp_avaliacoes_setor_itens"."decidido_por" IS NULL) = ("dp_avaliacoes_setor_itens"."decidido_em" IS NULL))),
	CONSTRAINT "dp_avaliacoes_setor_itens_textos_check" CHECK (char_length(btrim("dp_avaliacoes_setor_itens"."nome")) BETWEEN 1 AND 200 AND char_length("dp_avaliacoes_setor_itens"."detalhe") <= 500 AND char_length("dp_avaliacoes_setor_itens"."sugestao") <= 500 AND char_length("dp_avaliacoes_setor_itens"."motivo_descarte") <= 500)
);
--> statement-breakpoint
ALTER TABLE "dp_avaliacoes_setor" ADD CONSTRAINT "dp_avaliacoes_setor_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_avaliacoes_setor" ADD CONSTRAINT "dp_avaliacoes_setor_avaliado_por_user_id_fk" FOREIGN KEY ("avaliado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_avaliacoes_setor_itens" ADD CONSTRAINT "dp_avaliacoes_setor_itens_decidido_por_user_id_fk" FOREIGN KEY ("decidido_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_avaliacoes_setor_itens" ADD CONSTRAINT "dp_avaliacoes_setor_itens_avaliacao_fk" FOREIGN KEY ("empresa_id","avaliacao_id") REFERENCES "public"."dp_avaliacoes_setor"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dp_avaliacoes_setor_local_idx" ON "dp_avaliacoes_setor" USING btree ("empresa_id","local_id","avaliado_em");--> statement-breakpoint
CREATE INDEX "dp_avaliacoes_setor_itens_avaliacao_idx" ON "dp_avaliacoes_setor_itens" USING btree ("empresa_id","avaliacao_id");--> statement-breakpoint
CREATE INDEX "dp_avaliacoes_setor_itens_pendentes_idx" ON "dp_avaliacoes_setor_itens" USING btree ("empresa_id","situacao") WHERE "dp_avaliacoes_setor_itens"."situacao" = 'pendente';