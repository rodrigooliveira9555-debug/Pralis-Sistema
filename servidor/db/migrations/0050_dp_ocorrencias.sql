CREATE TABLE "ocorrencia_situacoes" (
	"empresa_id" uuid NOT NULL,
	"ocorrencia_id" text NOT NULL,
	"ordem" integer NOT NULL,
	"de" text,
	"para" text NOT NULL,
	"por" text NOT NULL,
	"em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ocorrencia_situacoes_empresa_id_ocorrencia_id_ordem_pk" PRIMARY KEY("empresa_id","ocorrencia_id","ordem")
);
--> statement-breakpoint
CREATE TABLE "ocorrencias" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"colaborador_id" text NOT NULL,
	"tipo" text NOT NULL,
	"data" date NOT NULL,
	"dias" smallint,
	"matriz_linha_id" text,
	"matriz_categoria_id" text,
	"matriz_subcategoria_id" text,
	"categoria_nome" text,
	"subcategoria_nome" text,
	"documento_nome" text,
	"situacao" text NOT NULL,
	"comunicado" boolean NOT NULL,
	"motivo" text,
	"observacao" text,
	"dados_medicos_cifrados" text,
	"versao" integer DEFAULT 1 NOT NULL,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_por" text NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ocorrencias_empresa_id_id_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "ocorrencias_tipo_check" CHECK ("ocorrencias"."tipo" IN ('declaracao','falta_injustificada','falta_justificada','advertencia','suspensao','justa_causa')),
	CONSTRAINT "ocorrencias_dias_check" CHECK ("ocorrencias"."dias" IS NULL OR "ocorrencias"."dias" BETWEEN 1 AND 366),
	CONSTRAINT "ocorrencias_situacao_check" CHECK ("ocorrencias"."situacao" IN ('rascunho','registrado','analise_dp','analise_juridica','aprovado','documento_emitido','aguardando_ciencia','concluido','cancelado','pendente','em_analise','justificada','nao_justificada')),
	CONSTRAINT "ocorrencias_motivo_check" CHECK ("ocorrencias"."motivo" IS NULL OR char_length("ocorrencias"."motivo") <= 1000),
	CONSTRAINT "ocorrencias_observacao_check" CHECK ("ocorrencias"."observacao" IS NULL OR char_length("ocorrencias"."observacao") <= 1000),
	CONSTRAINT "ocorrencias_dias_obrigatorio_check" CHECK ("ocorrencias"."tipo" NOT IN ('falta_injustificada','falta_justificada','suspensao') OR "ocorrencias"."dias" IS NOT NULL),
	CONSTRAINT "ocorrencias_suspensao_check" CHECK ("ocorrencias"."tipo" <> 'suspensao' OR "ocorrencias"."dias" <= 30),
	CONSTRAINT "ocorrencias_justa_causa_check" CHECK ("ocorrencias"."tipo" <> 'justa_causa' OR ("ocorrencias"."motivo" IS NOT NULL AND char_length(trim("ocorrencias"."motivo")) > 0)),
	CONSTRAINT "ocorrencias_medicos_check" CHECK ("ocorrencias"."dados_medicos_cifrados" IS NULL OR "ocorrencias"."tipo" IN ('declaracao','falta_justificada'))
);
--> statement-breakpoint
ALTER TABLE "ocorrencia_situacoes" ADD CONSTRAINT "ocorrencia_situacoes_ocorrencia_fk" FOREIGN KEY ("empresa_id","ocorrencia_id") REFERENCES "public"."ocorrencias"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_colaborador_fk" FOREIGN KEY ("empresa_id","colaborador_id") REFERENCES "public"."colaboradores"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ocorrencias_colaborador_idx" ON "ocorrencias" USING btree ("empresa_id","colaborador_id","data");--> statement-breakpoint
CREATE UNIQUE INDEX "ocorrencias_uma_medida_uq" ON "ocorrencias" USING btree ("empresa_id","colaborador_id","data","matriz_subcategoria_id") WHERE "ocorrencias"."tipo" IN ('advertencia','suspensao','justa_causa') AND "ocorrencias"."situacao" <> 'cancelado' AND "ocorrencias"."matriz_subcategoria_id" IS NOT NULL;