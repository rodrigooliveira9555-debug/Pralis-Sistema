# Área ConPlus em React + TypeScript — plano (03/12/2026)

Pedido do Marco (03/12/2026): reescrever a área ConPlus do S2 (hoje `dist/conplus/`, JS puro, Saídas › API) na
linguagem nova, igual ao DP, dentro do S2, testando e funcionando, já com o que a ConPlus respondeu em 03/12.

## Onde fica
- **Tela:** conteúdo em React, aberto **dentro da moldura do S2** (Marco, 04/12/2026: "a tela certa é assim", como VND - API Cartões / Stone). `servidor/telas-site/src/base/conplus.ts` cria a tela no padrão do S2 e monta `/novo/embutida/conplus.js`. A página própria `/novo/conplus` saiu.
- **No menu:** o cartão continua em **Saídas · Despesas › API**, onde já está. Decisão do Marco de 27/11/2026, registrada
  na P-57 do PROJECT_BRAIN/11. Bate também com a especificação do Rodrigo: "cada bloco tem Cadastros, Lançamentos e APIs".
- **Ao clicar:** o cartão (`conplus:area`) abre a tela do S2; o Voltar da barra de baixo leva a Saídas › API.

## Regra do repositório que muda o desenho
Diz o `servidor/telas/README.md`: "dado novo vai para tabela no servidor, nunca para o `localStorage`". Por isso, os
dados que hoje ficam no aparelho (`cicluz-conplus-v1`) passam para tabelas no servidor. O CPF e o nome vão cifrados
com a cifra do DP (#201, `DADOS_PESSOAIS_CHAVE`).

## Tabelas (migration 0034; a 0032 e a 0033 ficaram com os blocos 03a e 03b do DP)
```sql
-- Códigos do Questor, das planilhas que a ConPlus mandou ("Tabelas de codigos"): uma linha por código.
CREATE TABLE "conplus_codigos" (
  "empresa_id" uuid NOT NULL REFERENCES "empresas"("id"),
  "tabela" text NOT NULL,                 -- cargos, escalas, filiais, organograma, local_contabil, periodos_calculo,
                                          -- sindicatos, municipios, bancos, agencias, tipos_logradouro, tipos_contrato,
                                          -- estados, paises, orgaos_emissores, conselhos, causas_demissao,
                                          -- tipos_fato_prazo, empresas, eventos
  "cnpj" text NOT NULL DEFAULT '',        -- '' = tabela geral; senão os 14 dígitos da empresa
  "codigo" text NOT NULL,
  "descricao" text NOT NULL,
  "dados" jsonb NOT NULL DEFAULT '{}',    -- as outras colunas da planilha, como vieram
  "importado_em" timestamptz NOT NULL DEFAULT now(),
  "importado_por" text NOT NULL REFERENCES "user"("id"),
  PRIMARY KEY ("empresa_id", "tabela", "cnpj", "codigo"),
  CHECK ("cnpj" = '' OR "cnpj" ~ '^[0-9]{14}$')
);

-- Contratos da ConPlus: os ativos da planilha e o vínculo CPF ↔ contrato feito à mão. Liga o retorno da folha ao cadastro.
CREATE TABLE "conplus_contratos" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "empresa_id" uuid NOT NULL REFERENCES "empresas"("id"),
  "cnpj" text NOT NULL CHECK ("cnpj" ~ '^[0-9]{14}$'),
  "contrato" integer NOT NULL CHECK ("contrato" > 0),   -- CODIGOFUNCCONTR
  "nome_cifrado" text NOT NULL,
  "cpf_cifrado" text NOT NULL,
  "cpf_busca" text NOT NULL,                             -- hash de busca do CPF (cifra do DP)
  "data_admissao" date,
  "data_demissao" date,
  "codigo_estab" text,
  "codigo_tipo_contrato" text,
  "descr_tipo_contrato" text,
  "origem" text NOT NULL CHECK ("origem" IN ('conplus', 'manual')),
  "criado_em" timestamptz NOT NULL DEFAULT now(),
  "atualizado_em" timestamptz NOT NULL DEFAULT now(),
  "atualizado_por" text NOT NULL REFERENCES "user"("id"),
  UNIQUE ("empresa_id", "cnpj", "contrato")
);
CREATE INDEX "conplus_contratos_cpf_busca_idx" ON "conplus_contratos" ("empresa_id", "cpf_busca");

-- Eventos variáveis lançados no S2 (registro E). O SEQ só cresce: apagar um lançamento não devolve o número.
CREATE TABLE "conplus_eventos" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "empresa_id" uuid NOT NULL REFERENCES "empresas"("id"),
  "cnpj" text NOT NULL CHECK ("cnpj" ~ '^[0-9]{14}$'),
  "periodo" integer NOT NULL CHECK ("periodo" > 0),     -- CODIGOPERCALCULO (tabela de períodos de cálculo)
  "contrato" integer NOT NULL CHECK ("contrato" > 0),
  "seq" integer NOT NULL CHECK ("seq" > 0),
  "evento" integer NOT NULL CHECK ("evento" > 0),
  "referencia_centesimos" integer NOT NULL CHECK ("referencia_centesimos" >= 0),  -- 1,00 = 100
  "valor_centavos" integer NOT NULL CHECK ("valor_centavos" >= 0),
  "criado_por" text NOT NULL REFERENCES "user"("id"),
  "criado_em" timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("empresa_id", "cnpj", "periodo", "contrato", "seq")
);
CREATE TABLE "conplus_eventos_seq" (
  "empresa_id" uuid NOT NULL REFERENCES "empresas"("id"),
  "cnpj" text NOT NULL,
  "periodo" integer NOT NULL,
  "contrato" integer NOT NULL,
  "ultimo" integer NOT NULL CHECK ("ultimo" > 0),
  PRIMARY KEY ("empresa_id", "cnpj", "periodo", "contrato")
);
```
Rollback: `DROP TABLE` das quatro, na ordem inversa. Nenhuma tabela existente muda, e não há dado para migrar: os 82
ativos e as tabelas entram de novo pela importação das planilhas da ConPlus.

## O que a resposta da ConPlus (03/12) muda
- **Registro E:**
  - a coluna 2 leva o **código da empresa no Questor**, não o CNPJ (planilha Empresas: TNP 257, Lisboa 33, Burpiz 208,
    Instituto 426; homologação 8999);
  - a coluna 3 leva o período da tabela "Periodos de calculo";
  - o novo modelo é `E;8999;3;99;1;318;1,00;0,00;;;;;0;`.
- **Obrigatórios:**
  - deixam de ser obrigatórios: A12 CODIGOSIND e B3 PISFUNC;
  - passam a ser obrigatórios: B30 TMPRESID, B75 DESCRTIPOJORNADA, E7 REFEREVENTO e E8 VALOREVENTO.
- **Códigos:** A19 aceita também 3 e 4; B67 aceita 05; A11 vai até 26; A10 passa a ter a lista do eSocial.
- **Campos com tabela de códigos** (cargo, escala, filial, organograma, local contábil, sindicato, município, banco,
  agência, tipo de logradouro…): viram uma lista para escolher, com a tabela importada da empresa. A conferência recusa
  código que não está na tabela, porque o Questor grava dado errado sem avisar.
- **Antes do envio:**
  - CPF que já tem contrato ativo na ConPlus é um alerta;
  - banco e agência fora das planilhas são um erro;
  - no arquivo, o nome sugerido e a nota de envio dizem "por e-mail à analista, até 24 h antes da contratação".
- **Adiantamento** (parâmetro por empresa):
  - Instituto Cicluz: RECEBEADTO = 3, com PERCADTO vazio;
  - TNP, Lisboa e Burpiz: PERCADTO = 40,00, e o RECEBEADTO fica pendente do DP.

## Entrega (uma branch, um commit por passo)
1. **Regras puras em TypeScript** no `shared/src/conplus/`: layout A–E, regras de campo, montagem, Windows-1252,
   conferência, leitura, SEQ e conversão do cadastro. Vêm de `dist/conplus/*.js`, com os testes atuais portados para o
   Vitest. Os arquivos gerados continuam idênticos, byte a byte, aos modelos da ConPlus.
2. **Resposta da ConPlus** aplicada nas regras, com testes.
3. **Migration, repositório, serviço e rotas da API**, com a cifra para nome e CPF e as permissões, e testes de
   integração (rodam na CI; sem Docker local):
   - `GET/POST /api/conplus/codigos` (importa a planilha da ConPlus);
   - `GET/POST /api/conplus/contratos`;
   - `GET/POST/DELETE /api/conplus/eventos`.
4. **Tela `/novo/conplus`** com as abas Admissão, Eventos, Ler arquivo, Códigos, Colaboradores e Retorno, nas 4
   larguras e nos dois temas, com teste de tela no Playwright.
5. **Remove o caminho antigo:**
   - apaga `dist/conplus/` e as linhas dela no `index.html`;
   - o cartão do menu passa a abrir `/novo/conplus`;
   - a chave `cicluz-conplus-v1` deixa de ser usada.
6. **PROJECT_BRAIN:** P-57 e P-59 com as respostas da ConPlus; 02 e 04.

## Pendente de decisão
- O número da migration, por causa do bloco 03a do DP.
- A base da branch: a pilha do DP (#203, ainda não mergeada) ou a main, depois que a pilha entrar.
- A pessoa do cadastro para a admissão: o Cadastro completo ainda está só no aparelho. Até o bloco 01 do DP levar o
  cadastro para o servidor, a tela nova **lê** `cicluz-pessoas-v1` (só leitura, como hoje).
- O RECEBEADTO de TNP, Lisboa e Burpiz (DP).
