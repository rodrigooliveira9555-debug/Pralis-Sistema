CREATE TABLE "ocorrencia_catalogo" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"tipo" text NOT NULL,
	"grupo" text NOT NULL,
	"nivel" text,
	"categoria_id" text NOT NULL,
	"categoria_nome" text NOT NULL,
	"subcategoria_id" text,
	"subcategoria_nome" text,
	"documento_id" text,
	"exige_dp" boolean DEFAULT false NOT NULL,
	"exige_juridico" boolean DEFAULT false NOT NULL,
	"orientacao" text,
	"ativo" boolean DEFAULT true NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_por" text NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ocorrencia_catalogo_empresa_id_id_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "ocorrencia_catalogo_tipo_check" CHECK ("ocorrencia_catalogo"."tipo" IN ('declaracao','falta_injustificada','falta_justificada','advertencia','suspensao','justa_causa')),
	CONSTRAINT "ocorrencia_catalogo_grupo_check" CHECK ("ocorrencia_catalogo"."grupo" IN ('A','B','C','D','E')),
	CONSTRAINT "ocorrencia_catalogo_nivel_check" CHECK ("ocorrencia_catalogo"."nivel" IS NULL OR "ocorrencia_catalogo"."nivel" IN ('leve','medio','grave','registro','positiva')),
	CONSTRAINT "ocorrencia_catalogo_nivel_punicao_check" CHECK ("ocorrencia_catalogo"."grupo" = 'E' OR "ocorrencia_catalogo"."nivel" IS NULL OR "ocorrencia_catalogo"."nivel" IN ('leve','medio','grave')),
	CONSTRAINT "ocorrencia_catalogo_grupo_e_check" CHECK ("ocorrencia_catalogo"."grupo" <> 'E' OR ("ocorrencia_catalogo"."tipo" IN ('declaracao','falta_justificada') AND ("ocorrencia_catalogo"."nivel" IS NULL OR "ocorrencia_catalogo"."nivel" IN ('registro','positiva')))),
	CONSTRAINT "ocorrencia_catalogo_orientacao_check" CHECK ("ocorrencia_catalogo"."orientacao" IS NULL OR char_length("ocorrencia_catalogo"."orientacao") <= 1000)
);
--> statement-breakpoint
CREATE TABLE "ocorrencia_escala" (
	"empresa_id" uuid NOT NULL,
	"nivel" text NOT NULL,
	"passo" smallint NOT NULL,
	"medida" text NOT NULL,
	"dias_min" smallint,
	"dias_max" smallint,
	"versao" integer DEFAULT 1 NOT NULL,
	"atualizado_por" text NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ocorrencia_escala_empresa_id_nivel_passo_pk" PRIMARY KEY("empresa_id","nivel","passo"),
	CONSTRAINT "ocorrencia_escala_nivel_check" CHECK ("ocorrencia_escala"."nivel" IN ('leve','medio','grave')),
	CONSTRAINT "ocorrencia_escala_passo_check" CHECK ("ocorrencia_escala"."passo" BETWEEN 1 AND 10),
	CONSTRAINT "ocorrencia_escala_medida_check" CHECK ("ocorrencia_escala"."medida" IN ('comunicado','advertencia','suspensao','suspensao_ou_justa_causa','justa_causa')),
	CONSTRAINT "ocorrencia_escala_dias_check" CHECK (("ocorrencia_escala"."medida" IN ('suspensao','suspensao_ou_justa_causa')) = ("ocorrencia_escala"."dias_min" IS NOT NULL AND "ocorrencia_escala"."dias_max" IS NOT NULL)),
	CONSTRAINT "ocorrencia_escala_dias_faixa_check" CHECK ("ocorrencia_escala"."dias_min" IS NULL OR ("ocorrencia_escala"."dias_min" BETWEEN 1 AND 30 AND "ocorrencia_escala"."dias_max" BETWEEN "ocorrencia_escala"."dias_min" AND 30))
);
--> statement-breakpoint
ALTER TABLE "ocorrencia_catalogo" ADD CONSTRAINT "ocorrencia_catalogo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ocorrencia_escala" ADD CONSTRAINT "ocorrencia_escala_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ocorrencia_catalogo_uq" ON "ocorrencia_catalogo" USING btree ("empresa_id","tipo","categoria_id",coalesce("subcategoria_id", '')) WHERE "ocorrencia_catalogo"."ativo";