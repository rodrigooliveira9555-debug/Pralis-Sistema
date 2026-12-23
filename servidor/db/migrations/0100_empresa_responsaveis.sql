-- Dados da Empresa (Configurações › Empresa; migração para React, 22/12/2026). Os dados pessoais de quem assina pela empresa (CPF, RG,
-- WhatsApp, e-mail, nascimento, endereço, estado civil, profissão e a representação legal) saem do documento cicluz-compras-v1 › empresas e
-- vêm para esta tabela, cifrados campo a campo (CLAUDE.md 7.5; P-107). A chave é a mesma DADOS_PESSOAIS_CHAVE do DP e dos Clientes. As
-- empresas continuam no documento (os contratos, a Produção e os locais leem dali). Só acrescenta: não muda nem apaga nenhum dado.
-- Assinante que sai da ficha não é apagado: removido_em marca a linha (CLAUDE.md 7.7).
-- Desfazer: db/rollback/0100_empresa_responsaveis.sql.
CREATE TABLE "empresa_responsaveis" (
	"empresa_id" uuid NOT NULL,
	"unidade_id" text NOT NULL,
	"id" text NOT NULL,
	"ordem" integer DEFAULT 0 NOT NULL,
	"cargo" text DEFAULT '' NOT NULL,
	"nome" text DEFAULT '' NOT NULL,
	"cpf_cifrado" text,
	"cpf_hash" text,
	"whatsapp_cifrado" text,
	"email_cifrado" text,
	"pessoais_cifrado" text,
	"original_cifrado" text,
	"removido_em" timestamp with time zone,
	"criado_por" text NOT NULL,
	"atualizado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "empresa_responsaveis_empresa_id_unidade_id_id_pk" PRIMARY KEY("empresa_id","unidade_id","id"),
	CONSTRAINT "empresa_responsaveis_unidade_check" CHECK (length("empresa_responsaveis"."unidade_id") between 1 and 80),
	CONSTRAINT "empresa_responsaveis_id_check" CHECK (length("empresa_responsaveis"."id") between 1 and 80),
	CONSTRAINT "empresa_responsaveis_ordem_check" CHECK ("empresa_responsaveis"."ordem" between 0 and 999),
	CONSTRAINT "empresa_responsaveis_cargo_check" CHECK ("empresa_responsaveis"."cargo" in ('', 'proprietario', 'socio-proprietario', 'diretor-nao-socio', 'procurador')),
	CONSTRAINT "empresa_responsaveis_nome_check" CHECK (char_length("empresa_responsaveis"."nome") <= 160),
	CONSTRAINT "empresa_responsaveis_cpf_hash_check" CHECK (("empresa_responsaveis"."cpf_cifrado" is null) = ("empresa_responsaveis"."cpf_hash" is null))
);
--> statement-breakpoint
ALTER TABLE "empresa_responsaveis" ADD CONSTRAINT "empresa_responsaveis_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "empresa_responsaveis_cpf_hash_idx" ON "empresa_responsaveis" USING btree ("empresa_id","cpf_hash");