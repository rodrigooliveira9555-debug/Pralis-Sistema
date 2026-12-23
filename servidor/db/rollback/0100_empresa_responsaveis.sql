-- Plano de reversão da migration 0100 (assinantes da empresa com os dados pessoais cifrados; migração Compras/Empresa, 22/12/2026). NÃO é
-- executado pelo drizzle: rode à mão, só se for preciso desfazer, e volte a API e o site para a versão anterior junto.
-- ATENÇÃO: depois da cópia, o documento cicluz-compras-v1 › empresas guarda de cada assinante só { id, cargo, nome }; os dados pessoais
-- estão SÓ nesta tabela (cifrados) e nas versões antigas do documento (documentos_historico). Antes de apagar a tabela, devolva os dados
-- ao documento pela API nova (GET /api/empresas com a chave configurada mostra tudo aberto para o administrador) ou restaure a versão do
-- documento de antes da cópia a partir de documentos_historico. Sem isso, os dados pessoais dos assinantes se perdem.
DROP TABLE IF EXISTS "empresa_responsaveis";
