-- Como se pede com vários processos (Zé, 11/12/2026; SQL aprovado no mesmo dia): todos os processos do produto, na ordem da produção.
-- Só cria a tabela e copia o processo que cada produto já tem (fica como o primeiro da lista). Não muda nem apaga nada.
CREATE TABLE "produtos_processos" (
	"empresa_id" uuid NOT NULL,
	"produto_id" text NOT NULL,
	"processo_id" text NOT NULL,
	"ordem" smallint NOT NULL,
	CONSTRAINT "produtos_processos_pk" PRIMARY KEY("empresa_id","produto_id","processo_id"),
	CONSTRAINT "produtos_processos_ordem_uq" UNIQUE("empresa_id","produto_id","ordem"),
	CONSTRAINT "produtos_processos_ordem_check" CHECK ("produtos_processos"."ordem" >= 0)
);
--> statement-breakpoint
ALTER TABLE "produtos_processos" ADD CONSTRAINT "produtos_processos_produto_fk" FOREIGN KEY ("empresa_id","produto_id") REFERENCES "public"."produtos"("empresa_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produtos_processos" ADD CONSTRAINT "produtos_processos_processo_fk" FOREIGN KEY ("empresa_id","processo_id") REFERENCES "public"."tipos_processo"("empresa_id","id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
-- O processo que cada produto já tem entra como o primeiro da lista.
INSERT INTO "produtos_processos" ("empresa_id", "produto_id", "processo_id", "ordem")
SELECT "empresa_id", "produto_id", "processo_id", 0 FROM "produtos_regra_pedido" WHERE "processo_id" IS NOT NULL
ON CONFLICT DO NOTHING;
