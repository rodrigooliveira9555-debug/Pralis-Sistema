-- Desfaz a 0053 (catálogo e escada das ocorrências, DP bloco 08c). APAGA o catálogo e a escada gravados no servidor:
-- exportar antes. As ocorrências (0050) não dependem destas tabelas (guardam ids e nomes no próprio registro).
DROP TABLE IF EXISTS "ocorrencia_escala";
DROP TABLE IF EXISTS "ocorrencia_catalogo";
