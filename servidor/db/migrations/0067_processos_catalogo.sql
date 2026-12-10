-- Ficha do Produto — Estrutura e Processos, Bloco A (A1), 10/12/2026: catálogo único de processos.
-- Carga inicial dos 19 processos do PDF de 09/12/2026 em CADA empresa, na tabela que já existe (tipos_processo).
-- Só insere: não muda nem apaga nada. Se a empresa já tem o mesmo id ou o mesmo nome (sem diferença de maiúsculas,
-- índice tipos_processo_nome_uq), aquele processo fica como está. Os ids são fixos (patrimonio-dominio.ts › PROCESSOS_INICIAIS)
-- para a Ficha Técnica antiga achar o par dos 9 grupos de antes (PROCESSOS_ANTIGOS). Empresa criada depois recebe a mesma
-- carga pelo servidor (patrimonio.repository.ts › inserirProcessosIniciais).
INSERT INTO "tipos_processo" ("empresa_id", "id", "nome", "ativo")
SELECT e."id", p."id", p."nome", true
FROM "empresas" e
CROSS JOIN (VALUES
  ('proc-pre-pesar', 'Pré-pesar'),
  ('proc-separar-bases', 'Separar bases'),
  ('proc-picar', 'Picar'),
  ('proc-temperar', 'Temperar'),
  ('proc-misturar', 'Misturar'),
  ('proc-dividir', 'Dividir'),
  ('proc-modelar', 'Modelar'),
  ('proc-fermentar', 'Fermentar'),
  ('proc-refogar', 'Refogar'),
  ('proc-cozinhar', 'Cozinhar'),
  ('proc-assar', 'Assar'),
  ('proc-fritar', 'Fritar'),
  ('proc-aquecer', 'Aquecer'),
  ('proc-resfriar', 'Resfriar'),
  ('proc-porcionar', 'Porcionar'),
  ('proc-montar', 'Montar'),
  ('proc-decorar', 'Decorar'),
  ('proc-embalar', 'Embalar'),
  ('proc-armazenar', 'Armazenar')
) AS p("id", "nome")
ON CONFLICT DO NOTHING;
