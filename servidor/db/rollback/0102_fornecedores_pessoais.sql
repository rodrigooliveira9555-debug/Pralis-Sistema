-- Plano de reversão da migration 0102 (dados pessoais dos fornecedores, cifrados; migração Compras/Empresa, 22/12/2026). NÃO é executado
-- pelo drizzle: rode à mão, só se for preciso desfazer, e volte a API e o site para a versão anterior junto.
-- ATENÇÃO: depois da cópia, o documento cicluz-compras-v1 › fornecedores guarda só a parte aberta; o CPF, a razão social, os contatos e quem
-- assina estão SÓ nesta tabela (cifrados) e nas versões antigas do documento (documentos_historico). Antes de apagar a tabela, devolva os
-- dados ao documento pela API nova (GET /api/fornecedores/:id com a chave configurada mostra tudo aberto para o administrador) ou restaure a
-- versão do documento de antes da cópia. Sem isso, os dados pessoais dos fornecedores se perdem.
-- Os cadastros recebidos pelo link e ainda não decididos ficam cifrados em convites_cadastro.dados ({"cifrado": …}): decida todos antes.
DROP TABLE IF EXISTS "fornecedores_pessoais";
