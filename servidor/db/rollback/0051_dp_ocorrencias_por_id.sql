-- Desfaz a 0051: tira o id de quem registrou cada passagem do histórico das ocorrências (o nome continua em "por").
ALTER TABLE "ocorrencia_situacoes" DROP COLUMN "por_id";
