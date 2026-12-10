-- Desfaz a 0068 (plano de cargos, DP item 3.8): apaga os degraus e as carreiras, nesta ordem (o degrau aponta para a carreira).
-- Não toca em salário: ele continua só em cicluz-salarios-vigencias-v1. ATENÇÃO: perde o plano preenchido. Exportar antes:
-- SELECT * FROM dp_carreiras; SELECT * FROM dp_carreira_degraus;
DROP TABLE "dp_carreira_degraus";
DROP TABLE "dp_carreiras";
