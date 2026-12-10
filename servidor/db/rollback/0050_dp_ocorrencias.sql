-- Desfaz a 0050: apaga as ocorrências do servidor (e o histórico de situação). Rodar só com ordem do Marco e depois de exportar
-- os registros: o que foi lançado no servidor some (o aparelho não guarda mais cópia desde a 08a).
DROP TABLE IF EXISTS "ocorrencia_situacoes";
DROP TABLE IF EXISTS "ocorrencias";
