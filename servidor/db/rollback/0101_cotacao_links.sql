-- Plano de reversão da migration 0101. NÃO é executado pelo drizzle: rode à mão, junto com a volta da API. Os links já enviados aos
-- fornecedores param de abrir; as cotações e as respostas continuam no documento do Compras.
DROP TABLE IF EXISTS "cotacao_links";
