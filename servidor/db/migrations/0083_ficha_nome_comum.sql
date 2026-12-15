-- P-97, entrega 1 (Zé, 15/12/2026; SQL aprovado no mesmo dia): a ficha técnica usa o nome comum (o ingrediente, que é o item da TACO) e o
-- custo vem da compra recente mais barata. Nada é apagado.

-- 1) Quantos dias contam como "compra recente" (Parâmetros de Custo). Vazio = 90.
ALTER TABLE "producao_parametros_custo" ADD COLUMN "janela_compra_dias" smallint;--> statement-breakpoint
ALTER TABLE "producao_parametros_custo" ADD CONSTRAINT "producao_parametros_custo_janela_check" CHECK ("producao_parametros_custo"."janela_compra_dias" is null or "producao_parametros_custo"."janela_compra_dias" between 1 and 730);--> statement-breakpoint

-- 2) Um item da TACO = um nome comum: ingredientes ATIVOS repetidos no mesmo código passam as marcas para o mais antigo e ficam inativos.
WITH grupos AS (
  SELECT empresa_id, id,
         row_number() OVER (PARTITION BY empresa_id, taco_codigo ORDER BY criado_em, id) AS n,
         first_value(id) OVER (PARTITION BY empresa_id, taco_codigo ORDER BY criado_em, id) AS fica
  FROM producao_ingredientes WHERE ativo AND taco_codigo IS NOT NULL
), repetidos AS (SELECT * FROM grupos WHERE n > 1),
movidos AS (
  UPDATE producao_ingrediente_produtos ip SET ingrediente_id = r.fica, ordem = ip.ordem + 100 * r.n
  FROM repetidos r WHERE ip.empresa_id = r.empresa_id AND ip.ingrediente_id = r.id RETURNING 1
)
UPDATE producao_ingredientes i
   SET ativo = false, produto_principal_id = null, versao = i.versao + 1, atualizado_em = now(), atualizado_por = 'migracao-0083'
FROM repetidos r WHERE i.empresa_id = r.empresa_id AND i.id = r.id;--> statement-breakpoint
CREATE UNIQUE INDEX "producao_ingredientes_taco_uq" ON "producao_ingredientes" USING btree ("empresa_id","taco_codigo") WHERE "producao_ingredientes"."ativo" AND "producao_ingredientes"."taco_codigo" IS NOT NULL;--> statement-breakpoint

-- 3) A linha da ficha aponta para o nome comum; a marca de hoje fica em produto_id. Produto feito por nós (base) não muda.
ALTER TABLE "producao_ficha_estrutura" ADD COLUMN "ingrediente_id" text;--> statement-breakpoint
ALTER TABLE "producao_ficha_estrutura" ADD CONSTRAINT "producao_ficha_estrutura_ingrediente_fk" FOREIGN KEY ("empresa_id","ingrediente_id") REFERENCES "public"."producao_ingredientes"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "producao_ficha_estrutura_ingrediente_idx" ON "producao_ficha_estrutura" USING btree ("empresa_id","ingrediente_id");--> statement-breakpoint
UPDATE producao_ficha_estrutura e SET ingrediente_id = ip.ingrediente_id
FROM producao_ingrediente_produtos ip, produtos p
WHERE ip.empresa_id = e.empresa_id AND ip.produto_id = e.produto_id
  AND p.empresa_id = e.empresa_id AND p.id = e.produto_id AND p.origem <> 'fabricado';
