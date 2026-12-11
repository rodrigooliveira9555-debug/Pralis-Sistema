-- Desfaz a 0070 (WhatsApp pela Evolution, TESTE): tira o vínculo do aviso com a mensagem e apaga convites, chamados e mensagens, nesta
-- ordem (o convite aponta para o chamado e para a mensagem; a ocorrência, para a mensagem). O aviso_em das ocorrências fica como está.
-- ATENÇÃO: perde o registro de envios, respostas e convites. Exportar antes:
--   SELECT * FROM whatsapp_mensagens; SELECT * FROM dp_cobertura_chamados; SELECT * FROM dp_cobertura_convites;
ALTER TABLE "ocorrencias" DROP CONSTRAINT "ocorrencias_aviso_mensagem_check";
ALTER TABLE "ocorrencias" DROP COLUMN "aviso_mensagem_id";
DROP TABLE "dp_cobertura_convites";
DROP TABLE "dp_cobertura_chamados";
DROP TABLE "whatsapp_mensagens";
