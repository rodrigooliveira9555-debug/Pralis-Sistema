-- O link do fornecedor na cotação (P-104; migração Compras/Empresa, 22/12/2026). Só acrescenta: o resumo (sha-256) do token de cada link e a que
-- empresa e convite ele pertence. A cotação continua no documento do Compras. Desfazer: db/rollback/0101_cotacao_links.sql.
CREATE TABLE "cotacao_links" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"empresa_id" uuid NOT NULL,
	"convite_id" text NOT NULL,
	"rodada_id" text NOT NULL,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"expira_em" timestamp with time zone NOT NULL,
	CONSTRAINT "cotacao_links_hash_check" CHECK ("cotacao_links"."token_hash" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
ALTER TABLE "cotacao_links" ADD CONSTRAINT "cotacao_links_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cotacao_links" ADD CONSTRAINT "cotacao_links_criado_por_user_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cotacao_links_convite_idx" ON "cotacao_links" USING btree ("empresa_id","convite_id");