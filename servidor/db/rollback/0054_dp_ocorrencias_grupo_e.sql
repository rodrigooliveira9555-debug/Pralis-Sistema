-- Desfaz a 0054 (tipos novos do grupo E nas ocorrências, DP bloco 08d): volta os CHECKs da 0050 e da 0053.
-- Falha de propósito se já houver ocorrência ou linha do catálogo com tipo novo (férias, afastamento, retorno de afastamento, licença,
-- falta legal, reconhecimento) ou dado médico no afastamento: nada é apagado. Exportar e decidir antes.
ALTER TABLE "ocorrencia_catalogo" DROP CONSTRAINT "ocorrencia_catalogo_so_grupo_e_check";
ALTER TABLE "ocorrencia_catalogo" DROP CONSTRAINT "ocorrencia_catalogo_tipo_check";
ALTER TABLE "ocorrencia_catalogo" DROP CONSTRAINT "ocorrencia_catalogo_grupo_e_check";
ALTER TABLE "ocorrencias" DROP CONSTRAINT "ocorrencias_tipo_check";
ALTER TABLE "ocorrencias" DROP CONSTRAINT "ocorrencias_dias_obrigatorio_check";
ALTER TABLE "ocorrencias" DROP CONSTRAINT "ocorrencias_medicos_check";
ALTER TABLE "ocorrencia_catalogo" ADD CONSTRAINT "ocorrencia_catalogo_tipo_check" CHECK ("ocorrencia_catalogo"."tipo" IN ('declaracao','falta_injustificada','falta_justificada','advertencia','suspensao','justa_causa'));
ALTER TABLE "ocorrencia_catalogo" ADD CONSTRAINT "ocorrencia_catalogo_grupo_e_check" CHECK ("ocorrencia_catalogo"."grupo" <> 'E' OR ("ocorrencia_catalogo"."tipo" IN ('declaracao','falta_justificada') AND ("ocorrencia_catalogo"."nivel" IS NULL OR "ocorrencia_catalogo"."nivel" IN ('registro','positiva'))));
ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_tipo_check" CHECK ("ocorrencias"."tipo" IN ('declaracao','falta_injustificada','falta_justificada','advertencia','suspensao','justa_causa'));
ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_dias_obrigatorio_check" CHECK ("ocorrencias"."tipo" NOT IN ('falta_injustificada','falta_justificada','suspensao') OR "ocorrencias"."dias" IS NOT NULL);
ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_medicos_check" CHECK ("ocorrencias"."dados_medicos_cifrados" IS NULL OR "ocorrencias"."tipo" IN ('declaracao','falta_justificada'));
