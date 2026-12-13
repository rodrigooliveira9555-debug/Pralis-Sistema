-- VND - Clientes no servidor (P-71, Rodrigo 12/12/2026; plano docs/CLIENTES_NO_SERVIDOR_PLANO.md). SQL AGUARDANDO APROVAÇÃO DO RODRIGO.
-- Cria clientes (por empresa, sem unicidade de CPF/CNPJ, dado pessoal cifrado campo a campo), clientes_origem (original cifrado,
-- só INSERT), clientes_transferencia (estado da cópia por empresa) e permissoes_auditoria_migracao (o que a migration deu de acesso).
-- Dá clientes_visualizar a quem vê ou grava em Compras e clientes_cadastrar a quem grava (cargos e exceções por pessoa).
-- Ajuste pedido pelo Rodrigo (13/12/2026): "Quem tem acesso a cadastra, e depois o acesso à informação só com o administrador
-- autorizando." Ver e cadastrar NÃO abrem os dados pessoais (CPF, WhatsApp, e-mail, razão social, pessoais, responsável): isso é a
-- permissão clientes_dados_pessoais, que esta migration NÃO dá a ninguém (só o papel administrador tem; os demais, quando ele liberar).
-- Não muda nem apaga nenhum dado existente: só acrescenta. Desfazer: db/rollback/0078_clientes.sql.
CREATE TABLE "clientes" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"tipo_pessoa" text NOT NULL,
	"cadastro" text NOT NULL,
	"situacao" text DEFAULT 'ativo' NOT NULL,
	"status_cadastro" text,
	"origem" text,
	"nome_exibicao" text NOT NULL,
	"nome" text,
	"cpf_cifrado" text,
	"cpf_hash" text,
	"whatsapp_cifrado" text,
	"whatsapp_hash" text,
	"email_cifrado" text,
	"cnpj" text,
	"razao_social_cifrada" text,
	"nome_fantasia" text,
	"regime_tributario" text,
	"endereco_pj" jsonb,
	"pessoais_cifrado" text,
	"responsavel_cifrado" text,
	"contrato" jsonb,
	"contratada_empresa_doc_id" text GENERATED ALWAYS AS (NULLIF("contrato" ->> 'contratadaEmpresaId', '')) STORED,
	"historico" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"criado_por" text NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_por" text NOT NULL,
	CONSTRAINT "clientes_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "clientes_id_check" CHECK (length("clientes"."id") BETWEEN 1 AND 80),
	CONSTRAINT "clientes_tipo_pessoa_check" CHECK ("clientes"."tipo_pessoa" IN ('fisica', 'juridica')),
	CONSTRAINT "clientes_cadastro_check" CHECK ("clientes"."cadastro" IN ('simples', 'completo')),
	CONSTRAINT "clientes_situacao_check" CHECK ("clientes"."situacao" IN ('ativo', 'inativo')),
	CONSTRAINT "clientes_status_cadastro_check" CHECK ("clientes"."status_cadastro" IS NULL OR "clientes"."status_cadastro" = 'recebido'),
	CONSTRAINT "clientes_origem_check" CHECK ("clientes"."origem" IS NULL OR "clientes"."origem" = 'link-teste'),
	CONSTRAINT "clientes_nome_exibicao_check" CHECK (length("clientes"."nome_exibicao") <= 160),
	CONSTRAINT "clientes_regime_check" CHECK ("clientes"."regime_tributario" IS NULL OR "clientes"."regime_tributario" IN ('', 'mei', 'simples', 'presumido', 'real', 'imune-isenta', 'nao-informado')),
	CONSTRAINT "clientes_cpf_hash_check" CHECK (("clientes"."cpf_cifrado" IS NULL) = ("clientes"."cpf_hash" IS NULL)),
	CONSTRAINT "clientes_whatsapp_hash_check" CHECK ("clientes"."whatsapp_hash" IS NULL OR "clientes"."whatsapp_cifrado" IS NOT NULL),
	CONSTRAINT "clientes_endereco_pj_check" CHECK ("clientes"."endereco_pj" IS NULL OR ("clientes"."tipo_pessoa" = 'juridica' AND jsonb_typeof("clientes"."endereco_pj") = 'object')),
	CONSTRAINT "clientes_contrato_chaves_check" CHECK ("clientes"."contrato" IS NULL OR (jsonb_typeof("clientes"."contrato") = 'object' AND ("clientes"."contrato" - ARRAY['tem', 'temDocumento', 'contratadaEmpresaId', 'contratanteEmpresaId', 'clienteMensal', 'formaPagamento', 'recorrencia', 'recorrenciaPersonalizada', 'terminoMensal', 'diaPagamento', 'vencimentoDia', 'vencimentoData', 'valorCentavos', 'salarioMinimo', 'inicio', 'fim', 'reajuste', 'reajustePercentual', 'observacoes', 'rescisao', 'renovacao', 'modeloId', 'modeloNome', 'modeloVersao', 'clausulas', 'atividadesIncluidas', 'atividadesExcluidas', 'camposAdicionaisDef', 'camposAdicionais', 'objeto']::text[]) = '{}'::jsonb)),
	CONSTRAINT "clientes_contrato_valor_check" CHECK ("clientes"."contrato" IS NULL OR "clientes"."contrato" -> 'valorCentavos' IS NULL OR jsonb_typeof("clientes"."contrato" -> 'valorCentavos') = 'null' OR (jsonb_typeof("clientes"."contrato" -> 'valorCentavos') = 'number' AND ("clientes"."contrato" ->> 'valorCentavos')::numeric BETWEEN 0 AND 99999999999 AND ("clientes"."contrato" ->> 'valorCentavos')::numeric = trunc(("clientes"."contrato" ->> 'valorCentavos')::numeric))),
	CONSTRAINT "clientes_historico_check" CHECK (jsonb_typeof("clientes"."historico") = 'array'),
	CONSTRAINT "clientes_versao_check" CHECK ("clientes"."versao" >= 1)
);
--> statement-breakpoint
CREATE TABLE "clientes_origem" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cliente_id" text NOT NULL,
	"motivo" text NOT NULL,
	"original_cifrado" text NOT NULL,
	"original_hmac" text NOT NULL,
	"documento_historico_id" bigint,
	"detalhe" text,
	"recebido_em" timestamp with time zone DEFAULT now() NOT NULL,
	"recebido_por" text NOT NULL,
	CONSTRAINT "clientes_origem_motivo_check" CHECK ("clientes_origem"."motivo" IN ('transferencia', 'quarentena', 'historico')),
	CONSTRAINT "clientes_origem_cliente_check" CHECK (length("clientes_origem"."cliente_id") BETWEEN 1 AND 200),
	CONSTRAINT "clientes_origem_detalhe_check" CHECK ("clientes_origem"."detalhe" IS NULL OR length("clientes_origem"."detalhe") <= 500)
);
--> statement-breakpoint
CREATE TABLE "clientes_transferencia" (
	"empresa_id" uuid PRIMARY KEY NOT NULL,
	"situacao" text DEFAULT 'em_andamento' NOT NULL,
	"esperados" integer DEFAULT 0 NOT NULL,
	"recebidos" integer DEFAULT 0 NOT NULL,
	"quarentena" integer DEFAULT 0 NOT NULL,
	"iniciada_em" timestamp with time zone DEFAULT now() NOT NULL,
	"iniciada_por" text NOT NULL,
	"concluida_em" timestamp with time zone,
	"concluida_por" text,
	"documento_limpo_em" timestamp with time zone,
	"documento_limpo_por" text,
	CONSTRAINT "clientes_transferencia_situacao_check" CHECK ("clientes_transferencia"."situacao" IN ('em_andamento', 'concluida')),
	CONSTRAINT "clientes_transferencia_contagens_check" CHECK ("clientes_transferencia"."esperados" >= 0 AND "clientes_transferencia"."recebidos" >= 0 AND "clientes_transferencia"."quarentena" >= 0),
	CONSTRAINT "clientes_transferencia_conclusao_check" CHECK (("clientes_transferencia"."situacao" = 'concluida') = ("clientes_transferencia"."concluida_em" IS NOT NULL AND "clientes_transferencia"."concluida_por" IS NOT NULL) AND ("clientes_transferencia"."situacao" <> 'concluida' OR ("clientes_transferencia"."recebidos" = "clientes_transferencia"."esperados" AND "clientes_transferencia"."quarentena" = 0))),
	CONSTRAINT "clientes_transferencia_limpeza_check" CHECK (("clientes_transferencia"."documento_limpo_em" IS NULL) = ("clientes_transferencia"."documento_limpo_por" IS NULL) AND ("clientes_transferencia"."documento_limpo_em" IS NULL OR "clientes_transferencia"."situacao" = 'concluida'))
);
--> statement-breakpoint
CREATE TABLE "permissoes_auditoria_migracao" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"empresa_id" uuid NOT NULL,
	"migracao" text NOT NULL,
	"alvo_tipo" text NOT NULL,
	"alvo_id" text NOT NULL,
	"permissao" text NOT NULL,
	"permitido" boolean NOT NULL,
	"regra" text NOT NULL,
	"em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "permissoes_auditoria_migracao_alvo_check" CHECK ("permissoes_auditoria_migracao"."alvo_tipo" IN ('cargo', 'usuario'))
);
--> statement-breakpoint
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_criado_por_user_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_atualizado_por_user_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clientes_origem" ADD CONSTRAINT "clientes_origem_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clientes_origem" ADD CONSTRAINT "clientes_origem_documento_historico_id_documentos_historico_id_fk" FOREIGN KEY ("documento_historico_id") REFERENCES "public"."documentos_historico"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clientes_origem" ADD CONSTRAINT "clientes_origem_recebido_por_user_id_fk" FOREIGN KEY ("recebido_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clientes_transferencia" ADD CONSTRAINT "clientes_transferencia_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clientes_transferencia" ADD CONSTRAINT "clientes_transferencia_iniciada_por_user_id_fk" FOREIGN KEY ("iniciada_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clientes_transferencia" ADD CONSTRAINT "clientes_transferencia_concluida_por_user_id_fk" FOREIGN KEY ("concluida_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clientes_transferencia" ADD CONSTRAINT "clientes_transferencia_documento_limpo_por_user_id_fk" FOREIGN KEY ("documento_limpo_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "permissoes_auditoria_migracao" ADD CONSTRAINT "permissoes_auditoria_migracao_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "clientes_lista_idx" ON "clientes" USING btree ("empresa_id","situacao","nome_exibicao");--> statement-breakpoint
CREATE INDEX "clientes_cpf_hash_idx" ON "clientes" USING btree ("empresa_id","cpf_hash");--> statement-breakpoint
CREATE INDEX "clientes_whatsapp_hash_idx" ON "clientes" USING btree ("empresa_id","whatsapp_hash");--> statement-breakpoint
CREATE INDEX "clientes_cnpj_idx" ON "clientes" USING btree ("empresa_id","cnpj");--> statement-breakpoint
CREATE INDEX "clientes_contratada_idx" ON "clientes" USING btree ("empresa_id","contratada_empresa_doc_id");--> statement-breakpoint
CREATE UNIQUE INDEX "clientes_origem_uq" ON "clientes_origem" USING btree ("empresa_id","cliente_id","motivo","original_hmac");--> statement-breakpoint
CREATE INDEX "clientes_origem_empresa_idx" ON "clientes_origem" USING btree ("empresa_id","motivo");--> statement-breakpoint
CREATE INDEX "permissoes_auditoria_migracao_empresa_idx" ON "permissoes_auditoria_migracao" USING btree ("empresa_id","migracao");--> statement-breakpoint
-- O original guardado de cada cliente não muda nem é apagado (P-71, 6 e 17).
CREATE FUNCTION "clientes_origem_imutavel"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Original de cliente guardado não muda nem é apagado (clientes_origem)';
END $$;--> statement-breakpoint
CREATE TRIGGER "clientes_origem_sem_alterar" BEFORE UPDATE OR DELETE ON "clientes_origem"
  FOR EACH ROW EXECUTE FUNCTION "clientes_origem_imutavel"();--> statement-breakpoint
CREATE TRIGGER "clientes_origem_sem_esvaziar" BEFORE TRUNCATE ON "clientes_origem"
  FOR EACH STATEMENT EXECUTE FUNCTION "clientes_origem_imutavel"();--> statement-breakpoint
-- O registro do que a migration deu de acesso também não muda nem é apagado.
CREATE FUNCTION "permissoes_auditoria_migracao_imutavel"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Registro de acesso dado por migration não muda nem é apagado (permissoes_auditoria_migracao)';
END $$;--> statement-breakpoint
CREATE TRIGGER "permissoes_auditoria_migracao_sem_alterar" BEFORE UPDATE OR DELETE ON "permissoes_auditoria_migracao"
  FOR EACH ROW EXECUTE FUNCTION "permissoes_auditoria_migracao_imutavel"();--> statement-breakpoint
CREATE TRIGGER "permissoes_auditoria_migracao_sem_esvaziar" BEFORE TRUNCATE ON "permissoes_auditoria_migracao"
  FOR EACH STATEMENT EXECUTE FUNCTION "permissoes_auditoria_migracao_imutavel"();--> statement-breakpoint
-- P-71 (10): todo cargo de acesso (ativo ou desativado) que vê ou grava em Compras passa a ver os clientes.
WITH "novas" AS (
  INSERT INTO "cargos_acesso_permissoes" ("cargo_id", "permissao")
  SELECT DISTINCT "cargo_id", 'clientes_visualizar' FROM "cargos_acesso_permissoes"
  WHERE "permissao" IN ('compras_visualizar', 'compras_solicitar', 'compras_cotar', 'compras_aprovar', 'compras_receber')
  ON CONFLICT DO NOTHING
  RETURNING "cargo_id", "permissao"
)
INSERT INTO "permissoes_auditoria_migracao" ("empresa_id", "migracao", "alvo_tipo", "alvo_id", "permissao", "permitido", "regra")
SELECT c."empresa_id", '0078_clientes', 'cargo', n."cargo_id"::text, n."permissao", true, 'P-71 (10): o cargo vê ou grava em Compras'
FROM "novas" n JOIN "cargos_acesso" c ON c."id" = n."cargo_id";--> statement-breakpoint
-- P-71 (10): todo cargo que grava em Compras (solicita, cota, aprova ou recebe) passa também a cadastrar clientes (sem ver os
-- dados pessoais gravados: ajuste do Rodrigo de 13/12/2026).
WITH "novas" AS (
  INSERT INTO "cargos_acesso_permissoes" ("cargo_id", "permissao")
  SELECT DISTINCT "cargo_id", 'clientes_cadastrar' FROM "cargos_acesso_permissoes"
  WHERE "permissao" IN ('compras_solicitar', 'compras_cotar', 'compras_aprovar', 'compras_receber')
  ON CONFLICT DO NOTHING
  RETURNING "cargo_id", "permissao"
)
INSERT INTO "permissoes_auditoria_migracao" ("empresa_id", "migracao", "alvo_tipo", "alvo_id", "permissao", "permitido", "regra")
SELECT c."empresa_id", '0078_clientes', 'cargo', n."cargo_id"::text, n."permissao", true, 'P-71 (10): o cargo grava em Compras'
FROM "novas" n JOIN "cargos_acesso" c ON c."id" = n."cargo_id";--> statement-breakpoint
-- P-71 (10): exceções por pessoa. Para quem tem exceção em alguma permissão de Compras, o acesso a clientes passa a ser o mesmo
-- que a pessoa tem HOJE em Compras (exceção vence o cargo, como em resolverPermissoes): negado continua negado, liberado continua
-- liberado. Só grava exceção onde o cargo, sozinho, daria outra coisa. Administrador já tem tudo; conta de posto nunca recebe
-- clientes_cadastrar liberado (NUNCA_EM_POSTO).
WITH "pessoas" AS (
  SELECT u."usuario_id", u."empresa_id", u."posto_pdv" FROM "perfis_usuarios" u
  WHERE u."papel" <> 'administrador'
    AND EXISTS (SELECT 1 FROM "usuarios_permissoes" e WHERE e."usuario_id" = u."usuario_id"
                AND e."permissao" IN ('compras_visualizar', 'compras_solicitar', 'compras_cotar', 'compras_aprovar', 'compras_receber'))
), "efetivas" AS (
  SELECT p."usuario_id", p."empresa_id", p."posto_pdv", k."chave",
    COALESCE(
      (SELECT e."permitido" FROM "usuarios_permissoes" e WHERE e."usuario_id" = p."usuario_id" AND e."permissao" = k."chave"),
      EXISTS (SELECT 1 FROM "usuarios_cargos_acesso" uc
              JOIN "cargos_acesso" c ON c."id" = uc."cargo_id" AND c."ativo"
              JOIN "cargos_acesso_permissoes" cp ON cp."cargo_id" = c."id" AND cp."permissao" = k."chave"
              WHERE uc."usuario_id" = p."usuario_id")
    ) AS "tem"
  FROM "pessoas" p
  CROSS JOIN (VALUES ('compras_visualizar'), ('compras_solicitar'), ('compras_cotar'), ('compras_aprovar'), ('compras_receber')) AS k("chave")
), "alvo" AS (
  SELECT "usuario_id", "empresa_id", "posto_pdv",
    bool_or("tem") AS "ve",
    bool_or("tem") FILTER (WHERE "chave" <> 'compras_visualizar') AS "grava"
  FROM "efetivas" GROUP BY "usuario_id", "empresa_id", "posto_pdv"
), "pelo_cargo" AS (
  SELECT a.*,
    EXISTS (SELECT 1 FROM "usuarios_cargos_acesso" uc JOIN "cargos_acesso" c ON c."id" = uc."cargo_id" AND c."ativo"
            JOIN "cargos_acesso_permissoes" cp ON cp."cargo_id" = c."id" AND cp."permissao" = 'clientes_visualizar'
            WHERE uc."usuario_id" = a."usuario_id") AS "cargo_ve",
    EXISTS (SELECT 1 FROM "usuarios_cargos_acesso" uc JOIN "cargos_acesso" c ON c."id" = uc."cargo_id" AND c."ativo"
            JOIN "cargos_acesso_permissoes" cp ON cp."cargo_id" = c."id" AND cp."permissao" = 'clientes_cadastrar'
            WHERE uc."usuario_id" = a."usuario_id") AS "cargo_cadastra"
  FROM "alvo" a
), "excecoes" AS (
  SELECT "usuario_id", "empresa_id", 'clientes_visualizar' AS "permissao", "ve" AS "permitido" FROM "pelo_cargo" WHERE "ve" <> "cargo_ve"
  UNION ALL
  SELECT "usuario_id", "empresa_id", 'clientes_cadastrar', "grava" FROM "pelo_cargo"
  WHERE "grava" <> "cargo_cadastra" AND NOT ("grava" AND "posto_pdv" IS NOT NULL)
), "novas" AS (
  INSERT INTO "usuarios_permissoes" ("usuario_id", "permissao", "permitido")
  SELECT "usuario_id", "permissao", "permitido" FROM "excecoes"
  ON CONFLICT DO NOTHING
  RETURNING "usuario_id", "permissao", "permitido"
)
INSERT INTO "permissoes_auditoria_migracao" ("empresa_id", "migracao", "alvo_tipo", "alvo_id", "permissao", "permitido", "regra")
SELECT x."empresa_id", '0078_clientes', 'usuario', n."usuario_id", n."permissao", n."permitido", 'P-71 (10): exceção da pessoa em Compras copiada para clientes'
FROM "novas" n JOIN "excecoes" x ON x."usuario_id" = n."usuario_id" AND x."permissao" = n."permissao";
