CREATE TABLE "producao_agenda_ocorrencias" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"agenda_id" text NOT NULL,
	"previsto" text NOT NULL,
	"data" text NOT NULL,
	"hora" text NOT NULL,
	"pedido_id" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "producao_agenda_ocorrencias_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "producao_agenda_ocorrencias_uq" UNIQUE("empresa_id","agenda_id","previsto")
);
--> statement-breakpoint
CREATE TABLE "producao_agendas" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"status" text DEFAULT 'ativa' NOT NULL,
	"produto_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"quantidades" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"inicio" text NOT NULL,
	"hora" text NOT NULL,
	"regra" jsonb NOT NULL,
	"termino" jsonb,
	"excecoes" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"janela_de" text NOT NULL,
	"janela_ate" text NOT NULL,
	"entrega" text DEFAULT 'seguinte' NOT NULL,
	"responsavel_id" text,
	"unidade_id" text,
	"serie_anterior_id" text,
	"versao" integer DEFAULT 1 NOT NULL,
	"atualizado_por" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "producao_agendas_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "producao_agendas_status_check" CHECK ("producao_agendas"."status" in ('ativa', 'encerrada')),
	CONSTRAINT "producao_agendas_entrega_check" CHECK ("producao_agendas"."entrega" in ('seguinte', 'mesmo')),
	CONSTRAINT "producao_agendas_inicio_check" CHECK ("producao_agendas"."inicio" ~ '^\d{4}-\d{2}-\d{2}$'),
	CONSTRAINT "producao_agendas_horas_check" CHECK ("producao_agendas"."hora" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' and "producao_agendas"."janela_de" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' and "producao_agendas"."janela_ate" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
	CONSTRAINT "producao_agendas_produtos_check" CHECK (jsonb_typeof("producao_agendas"."produto_ids") = 'array')
);
--> statement-breakpoint
CREATE TABLE "producao_ordem_etapas" (
	"empresa_id" uuid NOT NULL,
	"ordem_id" text NOT NULL,
	"numero" smallint NOT NULL,
	"etapa_id" text,
	"processo" text,
	"parte" text,
	"local_id" text,
	"instrucao" text,
	"kg" numeric(12, 3),
	"lotes" numeric(10, 2),
	"tempo" numeric(10, 2),
	"tempo_equipe" numeric(10, 2),
	"ingredientes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"recursos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"inicio" timestamp with time zone,
	"fim" timestamp with time zone,
	"responsavel_id" text,
	CONSTRAINT "producao_ordem_etapas_pk" PRIMARY KEY("empresa_id","ordem_id","numero"),
	CONSTRAINT "producao_ordem_etapas_numero_check" CHECK ("producao_ordem_etapas"."numero" > 0),
	CONSTRAINT "producao_ordem_etapas_tempos_check" CHECK (("producao_ordem_etapas"."tempo" is null or "producao_ordem_etapas"."tempo" >= 0) and ("producao_ordem_etapas"."tempo_equipe" is null or "producao_ordem_etapas"."tempo_equipe" >= 0)),
	CONSTRAINT "producao_ordem_etapas_fim_check" CHECK ("producao_ordem_etapas"."fim" is null or "producao_ordem_etapas"."inicio" is null or "producao_ordem_etapas"."fim" >= "producao_ordem_etapas"."inicio")
);
--> statement-breakpoint
CREATE TABLE "producao_ordens" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"numero" integer NOT NULL,
	"pedido_id" text,
	"origem" text NOT NULL,
	"aprovado_por" text,
	"produto_id" text NOT NULL,
	"ficha_id" text,
	"quantidade" numeric(12, 3) NOT NULL,
	"data_entrega" text NOT NULL,
	"janela_de" text NOT NULL,
	"janela_ate" text NOT NULL,
	"status" text DEFAULT 'ativa' NOT NULL,
	"local_producao_id" text,
	"unidade_id" text,
	"tratamento" text,
	"estoque_lancado" timestamp with time zone,
	"pendencias_estoque" jsonb,
	"cascata_pendente" jsonb,
	"entrada_cascata_em" timestamp with time zone,
	"entrada_cascata_recusada" text,
	"versao" integer DEFAULT 1 NOT NULL,
	"atualizado_por" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "producao_ordens_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "producao_ordens_numero_uq" UNIQUE("empresa_id","numero"),
	CONSTRAINT "producao_ordens_numero_check" CHECK ("producao_ordens"."numero" > 0),
	CONSTRAINT "producao_ordens_origem_check" CHECK ("producao_ordens"."origem" in ('pedido', 'massa_base', 'reposicao')),
	CONSTRAINT "producao_ordens_status_check" CHECK ("producao_ordens"."status" in ('ativa', 'cancelada')),
	CONSTRAINT "producao_ordens_quantidade_check" CHECK ("producao_ordens"."quantidade" > 0),
	CONSTRAINT "producao_ordens_data_check" CHECK ("producao_ordens"."data_entrega" ~ '^\d{4}-\d{2}-\d{2}$')
);
--> statement-breakpoint
CREATE TABLE "producao_pedido_itens" (
	"empresa_id" uuid NOT NULL,
	"pedido_id" text NOT NULL,
	"produto_id" text NOT NULL,
	"posicao" smallint NOT NULL,
	"quantidade" numeric(12, 3),
	"do_estoque" numeric(12, 3),
	"produzir" numeric(12, 3),
	"com_estoque" boolean,
	"conferencia" text,
	"local_producao_id" text,
	"tratamento" text,
	"entrou_estoque" numeric(12, 3),
	"real" numeric(12, 3),
	"recebido" numeric(12, 3),
	"sobra" numeric(12, 3),
	"descarte" numeric(12, 3),
	"entrada_horario_em" timestamp with time zone,
	CONSTRAINT "producao_pedido_itens_pk" PRIMARY KEY("empresa_id","pedido_id","produto_id"),
	CONSTRAINT "producao_pedido_itens_qtd_check" CHECK (("producao_pedido_itens"."quantidade" is null or "producao_pedido_itens"."quantidade" >= 0) and ("producao_pedido_itens"."do_estoque" is null or "producao_pedido_itens"."do_estoque" >= 0) and ("producao_pedido_itens"."produzir" is null or "producao_pedido_itens"."produzir" >= 0)),
	CONSTRAINT "producao_pedido_itens_saida_check" CHECK (("producao_pedido_itens"."entrou_estoque" is null or "producao_pedido_itens"."entrou_estoque" >= 0) and ("producao_pedido_itens"."real" is null or "producao_pedido_itens"."real" >= 0) and ("producao_pedido_itens"."recebido" is null or "producao_pedido_itens"."recebido" >= 0) and ("producao_pedido_itens"."sobra" is null or "producao_pedido_itens"."sobra" >= 0) and ("producao_pedido_itens"."descarte" is null or "producao_pedido_itens"."descarte" >= 0)),
	CONSTRAINT "producao_pedido_itens_conferencia_check" CHECK ("producao_pedido_itens"."conferencia" is null or "producao_pedido_itens"."conferencia" in ('nenhuma', '1', '2')),
	CONSTRAINT "producao_pedido_itens_tratamento_check" CHECK ("producao_pedido_itens"."tratamento" is null or "producao_pedido_itens"."tratamento" in ('', 'transferencia', 'compra_venda', 'a_definir'))
);
--> statement-breakpoint
CREATE TABLE "producao_pedidos" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"numero" integer NOT NULL,
	"origem" text NOT NULL,
	"agenda_id" text,
	"estoque_horario_id" text,
	"estoque_horario_nome" text,
	"horario_limite" text,
	"status" text DEFAULT 'rascunho' NOT NULL,
	"data_entrega" text NOT NULL,
	"janela_de" text NOT NULL,
	"janela_ate" text NOT NULL,
	"responsavel_id" text,
	"unidade_id" text,
	"observacao" text,
	"motor" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"eventos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"conferente_id" text,
	"conferir_so" text,
	"conferente_loja_id" text,
	"ciente" jsonb,
	"enviado_em" timestamp with time zone,
	"abastecido_em" timestamp with time zone,
	"fechado_em" timestamp with time zone,
	"versao" integer DEFAULT 1 NOT NULL,
	"atualizado_por" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "producao_pedidos_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "producao_pedidos_numero_uq" UNIQUE("empresa_id","numero"),
	CONSTRAINT "producao_pedidos_numero_check" CHECK ("producao_pedidos"."numero" > 0),
	CONSTRAINT "producao_pedidos_origem_check" CHECK ("producao_pedidos"."origem" in ('agendamento', 'extra', 'estoque_horario')),
	CONSTRAINT "producao_pedidos_status_check" CHECK ("producao_pedidos"."status" in ('rascunho', 'enviado', 'pronto', 'conferencia_loja', 'abastecido', 'cancelado')),
	CONSTRAINT "producao_pedidos_conferir_check" CHECK ("producao_pedidos"."conferir_so" is null or "producao_pedidos"."conferir_so" in ('todos', 'curva')),
	CONSTRAINT "producao_pedidos_data_check" CHECK ("producao_pedidos"."data_entrega" ~ '^\d{4}-\d{2}-\d{2}$'),
	CONSTRAINT "producao_pedidos_janela_check" CHECK ("producao_pedidos"."janela_de" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' and "producao_pedidos"."janela_ate" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
);
--> statement-breakpoint
ALTER TABLE "producao_agenda_ocorrencias" ADD CONSTRAINT "producao_agenda_ocorrencias_agenda_fk" FOREIGN KEY ("empresa_id","agenda_id") REFERENCES "public"."producao_agendas"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_agendas" ADD CONSTRAINT "producao_agendas_empresa_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ordem_etapas" ADD CONSTRAINT "producao_ordem_etapas_ordem_fk" FOREIGN KEY ("empresa_id","ordem_id") REFERENCES "public"."producao_ordens"("empresa_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ordens" ADD CONSTRAINT "producao_ordens_empresa_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ordens" ADD CONSTRAINT "producao_ordens_pedido_fk" FOREIGN KEY ("empresa_id","pedido_id") REFERENCES "public"."producao_pedidos"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ordens" ADD CONSTRAINT "producao_ordens_produto_fk" FOREIGN KEY ("empresa_id","produto_id") REFERENCES "public"."produtos"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ordens" ADD CONSTRAINT "producao_ordens_ficha_fk" FOREIGN KEY ("empresa_id","ficha_id") REFERENCES "public"."producao_fichas_tecnicas"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_pedido_itens" ADD CONSTRAINT "producao_pedido_itens_pedido_fk" FOREIGN KEY ("empresa_id","pedido_id") REFERENCES "public"."producao_pedidos"("empresa_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_pedido_itens" ADD CONSTRAINT "producao_pedido_itens_produto_fk" FOREIGN KEY ("empresa_id","produto_id") REFERENCES "public"."produtos"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_pedidos" ADD CONSTRAINT "producao_pedidos_empresa_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_pedidos" ADD CONSTRAINT "producao_pedidos_agenda_fk" FOREIGN KEY ("empresa_id","agenda_id") REFERENCES "public"."producao_agendas"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "producao_ordens_pedido_idx" ON "producao_ordens" USING btree ("empresa_id","pedido_id");--> statement-breakpoint
CREATE INDEX "producao_ordens_entrega_idx" ON "producao_ordens" USING btree ("empresa_id","data_entrega");--> statement-breakpoint
CREATE INDEX "producao_ordens_ficha_idx" ON "producao_ordens" USING btree ("empresa_id","ficha_id");--> statement-breakpoint
CREATE INDEX "producao_pedido_itens_produto_idx" ON "producao_pedido_itens" USING btree ("empresa_id","produto_id");--> statement-breakpoint
CREATE INDEX "producao_pedidos_entrega_idx" ON "producao_pedidos" USING btree ("empresa_id","data_entrega");