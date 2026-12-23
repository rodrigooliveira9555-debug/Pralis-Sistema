-- MER e DES - Fornecedores (migração para React, 22/12/2026). Os dados pessoais (CPF, razão social, WhatsApp, e-mail, contatos, quem assina e o
-- endereço da pessoa física) saem do documento cicluz-compras-v1 › fornecedores e vêm para esta tabela, cifrados campo a campo (CLAUDE.md
-- 7.5; P-107). A chave é a mesma DADOS_PESSOAIS_CHAVE do DP, dos Clientes e dos Dados da Empresa. O fornecedor continua no documento com a
-- parte aberta (as outras telas leem dali). Só acrescenta: não muda nem apaga nenhum dado. Excluir marca removido_em (CLAUDE.md 7.7).
-- Desfazer: db/rollback/0102_fornecedores_pessoais.sql.
CREATE TABLE "fornecedores_pessoais" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"cpf_cifrado" text,
	"cpf_hash" text,
	"razao_social_cifrada" text,
	"whatsapp_cifrado" text,
	"email_cifrado" text,
	"pessoais_cifrado" text NOT NULL,
	"original_cifrado" text,
	"versao" integer DEFAULT 1 NOT NULL,
	"removido_em" timestamp with time zone,
	"criado_por" text NOT NULL,
	"atualizado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fornecedores_pessoais_empresa_id_id_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "fornecedores_pessoais_id_check" CHECK (length("fornecedores_pessoais"."id") between 1 and 120),
	CONSTRAINT "fornecedores_pessoais_versao_check" CHECK ("fornecedores_pessoais"."versao" >= 1),
	CONSTRAINT "fornecedores_pessoais_cpf_hash_check" CHECK (("fornecedores_pessoais"."cpf_cifrado" is null) = ("fornecedores_pessoais"."cpf_hash" is null))
);
--> statement-breakpoint
ALTER TABLE "fornecedores_pessoais" ADD CONSTRAINT "fornecedores_pessoais_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fornecedores_pessoais_cpf_hash_idx" ON "fornecedores_pessoais" USING btree ("empresa_id","cpf_hash");